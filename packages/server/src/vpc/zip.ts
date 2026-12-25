import { createCipheriv, createHmac, pbkdf2Sync } from 'node:crypto'
import { inflateRawSync } from 'node:zlib'

const SIG_LOCAL = 0x04034b50
const SIG_CENTRAL = 0x02014b50
const SIG_EOCD = 0x06054b50
const AES_EXTRA_ID = 0x9901
const AES_METHOD = 99

interface ZipEntry {
  name: string
  method: number
  compressedSize: number
  uncompressedSize: number
  localOffset: number
  extra: Buffer
}

interface AesInfo {
  strength: number
  method: number
}

/** Lit le répertoire central d'une archive ZIP simple (pas de ZIP64). */
function readEntries(buf: Buffer): ZipEntry[] {
  const min = Math.max(0, buf.length - 65_557)
  let eocd = -1
  for (let i = buf.length - 22; i >= min; i -= 1) {
    if (buf.readUInt32LE(i) === SIG_EOCD) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error('Archive .vpc invalide (fin de ZIP introuvable).')
  const count = buf.readUInt16LE(eocd + 10)
  const offset = buf.readUInt32LE(eocd + 16)
  if (count === 0xffff || offset === 0xffffffff) throw new Error('Archive ZIP64 non prise en charge.')

  const entries: ZipEntry[] = []
  let ptr = offset
  for (let index = 0; index < count; index += 1) {
    if (ptr + 46 > buf.length || buf.readUInt32LE(ptr) !== SIG_CENTRAL) {
      throw new Error('Archive .vpc invalide (répertoire central illisible).')
    }
    const flags = buf.readUInt16LE(ptr + 8)
    const method = buf.readUInt16LE(ptr + 10)
    const compressedSize = buf.readUInt32LE(ptr + 20)
    const uncompressedSize = buf.readUInt32LE(ptr + 24)
    const nameLength = buf.readUInt16LE(ptr + 28)
    const extraLength = buf.readUInt16LE(ptr + 30)
    const commentLength = buf.readUInt16LE(ptr + 32)
    const localOffset = buf.readUInt32LE(ptr + 42)
    const nameBytes = buf.subarray(ptr + 46, ptr + 46 + nameLength)
    const name = flags & 0x0800 ? nameBytes.toString('utf8') : nameBytes.toString('latin1')
    const extra = buf.subarray(ptr + 46 + nameLength, ptr + 46 + nameLength + extraLength)
    if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) {
      throw new Error('Archive ZIP64 non prise en charge.')
    }
    entries.push({ name, method, compressedSize, uncompressedSize, localOffset, extra })
    ptr += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

function readAesExtra(extra: Buffer): AesInfo | null {
  let ptr = 0
  while (ptr + 4 <= extra.length) {
    const id = extra.readUInt16LE(ptr)
    const size = extra.readUInt16LE(ptr + 2)
    if (id === AES_EXTRA_ID && size >= 7 && ptr + 4 + size <= extra.length) {
      const strength = extra[ptr + 8]!
      const method = extra.readUInt16LE(ptr + 9)
      return { strength, method }
    }
    ptr += 4 + size
  }
  return null
}

/** AES-CTR de WinZip : compteur 128 bits en little-endian, qui démarre à 1. */
function decryptAesCtr(data: Buffer, key: Buffer): Buffer {
  const algorithm = key.length === 16 ? 'aes-128-ecb' : key.length === 24 ? 'aes-192-ecb' : 'aes-256-ecb'
  const blocks = Math.ceil(data.length / 16)
  const counters = Buffer.alloc(blocks * 16)
  const counter = Buffer.alloc(16)
  for (let block = 0; block < blocks; block += 1) {
    let carry = 1
    for (let byte = 0; byte < 16 && carry; byte += 1) {
      const value = counter[byte]! + carry
      counter[byte] = value & 0xff
      carry = value >> 8
    }
    counter.copy(counters, block * 16)
  }
  const cipher = createCipheriv(algorithm, key, null)
  cipher.setAutoPadding(false)
  const keystream = Buffer.concat([cipher.update(counters), cipher.final()])
  const output = Buffer.allocUnsafe(data.length)
  for (let index = 0; index < data.length; index += 1) output[index] = data[index]! ^ keystream[index]!
  return output
}

function decryptWinZipAes(data: Buffer, password: string, strength: number): Buffer {
  const keyLength = strength === 1 ? 16 : strength === 2 ? 24 : strength === 3 ? 32 : 0
  const saltLength = strength === 1 ? 8 : strength === 2 ? 12 : strength === 3 ? 16 : 0
  if (!keyLength) throw new Error('Chiffrement .vpc inconnu.')
  if (data.length < saltLength + 2 + 10) throw new Error('Archive .vpc chiffrée tronquée.')
  const salt = data.subarray(0, saltLength)
  const verifier = data.subarray(saltLength, saltLength + 2)
  const ciphertext = data.subarray(saltLength + 2, data.length - 10)
  const authCode = data.subarray(data.length - 10)
  const material = pbkdf2Sync(Buffer.from(password, 'utf8'), salt, 1000, keyLength * 2 + 2, 'sha1')
  if (!material.subarray(keyLength * 2).equals(verifier)) {
    throw new Error('Clé d’archive .vpc refusée.')
  }
  const expected = createHmac('sha1', material.subarray(keyLength, keyLength * 2)).update(ciphertext).digest().subarray(0, 10)
  if (!expected.equals(authCode)) throw new Error('Archive .vpc altérée (contrôle d’intégrité).')
  return decryptAesCtr(ciphertext, material.subarray(0, keyLength))
}

function decompress(data: Buffer, method: number): Buffer {
  if (method === 0) return data
  if (method === 8) return inflateRawSync(data)
  throw new Error(`Compression ZIP non prise en charge (méthode ${method}).`)
}

/** Extrait l'entrée choisie d'une archive .vpc (déchiffrée avec la clé interne des .vpc si besoin). */
export function extractZipEntry(
  archive: Buffer,
  options: { password?: string; pick?: (name: string) => boolean } = {},
): { name: string; data: Buffer } {
  if (archive.length < 4 || archive.readUInt32LE(0) !== SIG_LOCAL) {
    throw new Error('Ce fichier n’est pas une archive ZIP.')
  }
  const entries = readEntries(archive)
  const entry = entries.find((item) => options.pick?.(item.name)) ?? entries[0]
  if (!entry) throw new Error('Archive ZIP vide.')
  if (archive.readUInt32LE(entry.localOffset) !== SIG_LOCAL) {
    throw new Error('Archive .vpc invalide (en-tête local illisible).')
  }
  const nameLength = archive.readUInt16LE(entry.localOffset + 26)
  const extraLength = archive.readUInt16LE(entry.localOffset + 28)
  const extraStart = entry.localOffset + 30 + nameLength
  const localExtra = archive.subarray(extraStart, extraStart + extraLength)
  const dataStart = extraStart + extraLength
  const data = archive.subarray(dataStart, dataStart + entry.compressedSize)

  if (entry.method === AES_METHOD) {
    const aes = readAesExtra(entry.extra) ?? readAesExtra(localExtra)
    if (!aes) throw new Error('Paramètres de chiffrement .vpc introuvables.')
    if (!options.password) throw new Error('Cette archive .vpc est protégée par mot de passe.')
    return { name: entry.name, data: decompress(decryptWinZipAes(data, options.password, aes.strength), aes.method) }
  }
  return { name: entry.name, data: decompress(data, entry.method) }
}

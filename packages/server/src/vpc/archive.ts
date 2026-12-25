import { extractZipEntry } from './zip.js'

/**
 * Clé interne des archives .vpc protégées (WinZip AES-256).
 * Elle est dérivée par l'application d'origine au démarrage ; les fichiers non chiffrés n'en ont pas besoin.
 */
export const VPC_ARCHIVE_PASSWORD = Buffer.from(
  '35246C2876615C374E5F3021272C2F3A353F4D302E28645F3C382B3521556D32237E4D407B3523322843335D2427667C233A592F7D77472B2D294E743A785E3821592E3545712429273773746B2479295C2E7E54673D263C6C',
  'hex',
).toString('ascii')

const decodeUtf8 = (data: Buffer): string => new TextDecoder('utf-8').decode(data)

/** Texte JSON d'un fichier .vpc (chiffré ou non) ou d'un export .json. */
export function readVpcArchive(buffer: Buffer): string {
  if (buffer.length >= 4 && buffer.readUInt32LE(0) === 0x04034b50) {
    const entry = extractZipEntry(buffer, {
      password: VPC_ARCHIVE_PASSWORD,
      pick: (name) => name.toLowerCase().endsWith('.json'),
    })
    return decodeUtf8(entry.data)
  }
  return decodeUtf8(buffer)
}

import { parseSongCollection, type SongCollection } from '@verse-cast/shared'
import { parseVpcJson } from '../vpc/json.js'

const isZip = (bytes: Buffer) => bytes.length >= 4 && bytes.readUInt32LE(0) === 0x04034b50

/** Une réponse d'IA entoure souvent le JSON d'un bloc de code et de quelques phrases. */
function isolateJson(source: string): string {
  const fenced = /```(?:json)?\s*(\{[\s\S]*?)```/i.exec(source)?.[1]
  if (fenced) return fenced
  const start = source.indexOf('{')
  const end = source.lastIndexOf('}')
  return start >= 0 && end > start ? source.slice(start, end + 1) : source
}

/** Lit le format « versecast-chants » ; `null` : le fichier suit un autre format. */
export function readSongCollection(filename: string, bytes: Buffer): SongCollection | null {
  if (isZip(bytes)) return null
  let root
  try {
    root = parseVpcJson(isolateJson(new TextDecoder('utf-8').decode(bytes)))
  } catch {
    if (!/\.json$/i.test(filename)) return null
    throw new Error('JSON incomplet ou mal formé. Si le texte vient d’une IA, sa réponse a pu être coupée : demandez moins de chants à la fois.')
  }
  return parseSongCollection(root)
}

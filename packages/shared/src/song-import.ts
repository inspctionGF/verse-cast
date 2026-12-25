import { parseArrangement, parseSectionHeading } from './song-lyrics.js'
import { readLrc, readRtf, tidyLyrics } from './song-tidy.js'
import { DEFAULT_LINES_PER_SLIDE, type SongInput } from './song-types.js'

const SIGNATURE = /^#LDSONG\s+(\d+)\s*$/i
const SUPPORTED_VERSION = 1
const HEADER = /^#\s*([^:]+):\s*(.*)$/

const titleFromFilename = (filename: string) =>
  filename
    .replace(/\.[^.]+$/, '')
    .replace(/_+/g, ' ')
    .trim() || 'Sans titre'

/** Dans un .ldsong, seuls les crochets ouvrent une section : une ligne « Refrain » y est une parole. */
function protectPlainHeading(line: string): string {
  const trimmed = line.trim()
  return !trimmed.startsWith('[') && parseSectionHeading(trimmed) ? `\\${trimmed}` : line
}

/** Lit un fichier .txt, .rtf, .lrc ou .ldsong (format texte ouvert à structure explicite). */
export function parseSongFile(filename: string, content: string): SongInput {
  const lines = content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n')
  const start = Math.max(
    lines.findIndex((line) => line.trim()),
    0,
  )
  const signature = SIGNATURE.exec(lines[start]!.trim())

  if (!signature && !/\.ldsong$/i.test(filename)) {
    const timed = /\.lrc$/i.test(filename) ? readLrc(content) : null
    const tidy = tidyLyrics(timed?.text ?? (/\.rtf$/i.test(filename) ? readRtf(content) : lines.join('\n')))
    return {
      title: titleFromFilename(filename),
      ...tidy.details,
      ...timed?.details,
      lyrics: tidy.lyrics,
      arrangement: [],
      linesPerSlide: DEFAULT_LINES_PER_SLIDE,
      ...(timed && timed.timings.length > 0 ? { timings: timed.timings } : {}),
    }
  }
  if (signature && Number(signature[1]) > SUPPORTED_VERSION) {
    throw new Error('Ce fichier .ldsong utilise une version plus récente, non prise en charge.')
  }

  const headers = new Map<string, string>()
  let cursor = signature ? start + 1 : start
  for (; cursor < lines.length; cursor += 1) {
    const header = HEADER.exec(lines[cursor]!.trim())
    if (!header) break
    headers.set(header[1]!.trim().toLowerCase(), header[2]!.trim())
  }
  const pick = (...keys: string[]) => keys.map((key) => headers.get(key)).find(Boolean)

  return {
    title: pick('title') ?? titleFromFilename(filename),
    author: pick('author', 'writer', 'writers', 'artist', 'songwriter'),
    copyright: pick('copyright'),
    ccli: pick('ccli song number'),
    lyrics: lines.slice(cursor).map(protectPlainHeading).join('\n').trim(),
    arrangement: parseArrangement(pick('arrangement') ?? ''),
    linesPerSlide: 0,
  }
}

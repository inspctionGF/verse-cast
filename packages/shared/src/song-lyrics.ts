import type { SongInput, SongSlide } from './song-types.js'

interface LyricLine {
  text: string
  translation: string[]
}

interface SongSection {
  name: string
  blocks: LyricLine[][]
}

const HEADING_WORDS = [
  'couplets?',
  'versets?',
  'strophes?',
  'refrains?',
  'pr[ée][- ]?refrain',
  'ch(?:œ|oe)ur',
  'pont',
  'intro(?:duction)?',
  'interlude',
  'outro',
  'final(?:e)?',
  'coda',
  'verses?',
  'chorus',
  'pre[- ]?chorus',
  'bridge',
  'tag',
  'ending',
  'koupl[èe]',
  'refren',
  'k[èe]',
  'pon',
].join('|')

const PLAIN_HEADING = new RegExp(
  `^(?:(?:${HEADING_WORDS})(?:\\s*\\d+)?|\\d+\\s*(?:${HEADING_WORDS}))\\s*[:.]?$`,
  'iu',
)

const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

/** « [Refrain] », « Refrain : » ou « Couplet 2 » seuls sur leur ligne. */
export function parseSectionHeading(line: string): string | null {
  const trimmed = line.trim()
  const bracketed = /^\[([^\]]+)\]$/.exec(trimmed)
  if (bracketed) return bracketed[1]!.trim() || null
  return PLAIN_HEADING.test(trimmed) ? trimmed.replace(/\s*[:.]$/, '') : null
}

function parseSections(lyrics: string): SongSection[] {
  const sections: SongSection[] = []
  let current: SongSection = { name: '', blocks: [] }
  let block: LyricLine[] = []

  const endBlock = () => {
    if (block.length > 0) current.blocks.push(block)
    block = []
  }

  for (const raw of lyrics.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim()
    if (!line) {
      endBlock()
      continue
    }
    const heading = parseSectionHeading(line)
    if (heading) {
      endBlock()
      if (current.name || current.blocks.length > 0) sections.push(current)
      current = { name: heading, blocks: [] }
      continue
    }
    if (line.startsWith('//')) continue
    if (line.startsWith('>') && block.length > 0) {
      const translation = line.slice(1).trim()
      if (translation) block[block.length - 1]!.translation.push(translation)
      continue
    }
    block.push({ text: line.startsWith('\\') ? line.slice(1) : line, translation: [] })
  }
  endBlock()
  if (current.name || current.blocks.length > 0) sections.push(current)
  return sections
}

/** Répartit les lignes en parts proches : 6 lignes pour 4 donnent 3 + 3, pas 4 + 2. */
function splitBlock(block: LyricLine[], limit: number): LyricLine[][] {
  if (limit <= 0 || block.length <= limit) return [block]
  const count = Math.ceil(block.length / limit)
  return Array.from({ length: count }, (_, index) =>
    block.slice(Math.round((index * block.length) / count), Math.round(((index + 1) * block.length) / count)),
  )
}

/** Un titre sans paroles reprend la première section du même nom qui en contient. */
function playOrder(sections: SongSection[], arrangement: string[]): SongSection[] {
  const filled = sections.filter((section) => section.blocks.length > 0)
  const find = (name: string) => filled.find((section) => fold(section.name) === fold(name))

  if (arrangement.length === 0) {
    return sections.flatMap((section) => (section.blocks.length > 0 ? section : (find(section.name) ?? [])))
  }
  return [...filled.filter((section) => !section.name), ...arrangement.flatMap((name) => find(name) ?? [])]
}

export function buildSongSlides(song: Pick<SongInput, 'lyrics' | 'arrangement' | 'linesPerSlide'>): SongSlide[] {
  return playOrder(parseSections(song.lyrics), song.arrangement).flatMap((section) => {
    const parts = section.blocks.flatMap((block) => splitBlock(block, song.linesPerSlide))
    return parts.map((lines, index) => {
      const translation = lines.flatMap((line) => line.translation).join('\n')
      return {
        label: `${section.name || 'Paroles'}${parts.length > 1 ? ` (${index + 1}/${parts.length})` : ''}`,
        text: lines.map((line) => line.text).join('\n'),
        ...(translation ? { translation } : {}),
      }
    })
  })
}

/** Sections citées dans l'ordre de passage mais absentes des paroles. */
export function findUnknownSections(song: Pick<SongInput, 'lyrics' | 'arrangement'>): string[] {
  const known = new Set(
    parseSections(song.lyrics)
      .filter((section) => section.blocks.length > 0)
      .map((section) => fold(section.name)),
  )
  return song.arrangement.filter((name) => !known.has(fold(name)))
}

export function parseArrangement(value: string): string[] {
  return value
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
}

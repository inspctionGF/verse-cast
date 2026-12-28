import type { SongInput, SongPassage, SongSlide, SongStep } from './song-types.js'
import type { StageRegistry } from './stage-types.js'

interface LyricLine {
  text: string
  translation: string[]
  notes: string[]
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

export function parseSections(lyrics: string): SongSection[] {
  const sections: SongSection[] = []
  let current: SongSection = { name: '', blocks: [] }
  let block: LyricLine[] = []
  let pendingNotes: string[] = []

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
    if (line.startsWith('//')) {
      const notes = block[block.length - 1]?.notes ?? pendingNotes
      notes.push(line.slice(2).trim())
      continue
    }
    if (line.startsWith('>') && block.length > 0) {
      const translation = line.slice(1).trim()
      if (translation) block[block.length - 1]!.translation.push(translation)
      continue
    }
    block.push({ text: line.startsWith('\\') ? line.slice(1) : line, translation: [], notes: pendingNotes })
    pendingNotes = []
  }
  endBlock()
  if (current.name || current.blocks.length > 0) sections.push(current)
  return sections
}

/** Répartit les lignes en parts proches : 6 lignes pour 4 donnent 3 + 3, pas 4 + 2. */
export function splitBlock<T>(block: T[], limit: number): T[][] {
  if (limit <= 0 || block.length <= limit) return [block]
  const count = Math.ceil(block.length / limit)
  return Array.from({ length: count }, (_, index) =>
    block.slice(Math.round((index * block.length) / count), Math.round(((index + 1) * block.length) / count)),
  )
}

/** Une sortie qui impose son nombre de lignes le remplit dans l'ordre : 10 lignes à 6 donnent 6 + 4. Sans nombre, le chant décide. */
function splitForStage<T>(block: T[], limit: number | null | undefined, songLimit: number): T[][] {
  if (limit == null) return splitBlock(block, songLimit)
  if (limit <= 0 || block.length <= limit) return [block]
  return Array.from({ length: Math.ceil(block.length / limit) }, (_, index) => block.slice(index * limit, (index + 1) * limit))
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

type SongBody = Pick<SongInput, 'lyrics' | 'arrangement' | 'linesPerSlide'>
/** Découpages demandés par les sorties ; `null` : celui du chant. */
export type SongLimits = ReadonlyArray<number | null>

const OWN_LIMIT: SongLimits = [null]

const joinLines = (lines: SongPassage['lines']): Pick<SongSlide, 'text' | 'translation'> => {
  const translation = lines.flatMap((line) => line.translation).join('\n')
  return { text: lines.map((line) => line.text).join('\n'), ...(translation ? { translation } : {}) }
}

/** Une diapositive commence partout où l'une des sorties change d'écran. */
function cutBlock<T>(block: T[], limits: SongLimits, songLimit: number): Array<{ from: number; lines: T[] }> {
  const starts = new Set<number>()
  for (const limit of limits) {
    let from = 0
    for (const part of splitForStage(block, limit, songLimit)) {
      starts.add(from)
      from += part.length
    }
  }
  const sorted = [...starts].sort((a, b) => a - b)
  return sorted.map((from, index) => ({ from, lines: block.slice(from, sorted[index + 1]) }))
}

/** Diapositives avec le bloc dont elles viennent, pour le découpage de chaque sortie. */
export function cutSong(song: SongBody, limits: SongLimits = OWN_LIMIT): Array<SongSlide & { section: string; passage: SongPassage }> {
  const sizes = limits.length > 0 ? limits : OWN_LIMIT
  const sections = playOrder(parseSections(song.lyrics), song.arrangement).map(({ name, blocks }) => ({
    name: name || 'Paroles',
    blocks: blocks.map((block) => block.map(({ text, translation }) => ({ text, translation }))),
  }))
  const all = sections.flatMap((section) => section.blocks)
  let block = -1
  return sections.flatMap(({ name, blocks }) => {
    const parts = blocks.flatMap((lines) => {
      block += 1
      const place = { lines, block, lastBlock: block === all.length - 1, limit: song.linesPerSlide, nextLines: all[block + 1] }
      return cutBlock(lines, sizes, song.linesPerSlide).map((part) => ({ lines: part.lines, passage: { ...place, from: part.from } }))
    })
    return parts.map(({ lines, passage }, index) => ({
      label: `${name}${parts.length > 1 ? ` (${index + 1}/${parts.length})` : ''}`,
      section: name,
      ...joinLines(lines),
      passage,
    }))
  })
}

export function buildSongSlides(song: SongBody, limits?: SongLimits): SongSlide[] {
  return cutSong(song, limits).map(({ section: _section, passage: _passage, ...slide }) => slide)
}

/** Ce qu'une sortie montre du bloc, et ce qui suit sur cette même sortie. */
export function songScreen(passage: SongPassage, limit?: number | null) {
  const parts = splitForStage(passage.lines, limit, passage.limit)
  let end = 0
  const index = parts.findIndex((part) => passage.from < (end += part.length))
  const following = parts[index + 1] ?? (passage.nextLines && splitForStage(passage.nextLines, limit, passage.limit)[0])
  const { text, translation } = joinLines(parts[index] ?? passage.lines)
  return {
    text,
    translation,
    screen: `${passage.block}:${index}`,
    /** Première ligne de cet écran dans le bloc. */
    start: end - (parts[index]?.length ?? end),
    first: passage.block === 0 && index === 0,
    last: passage.lastBlock && index === parts.length - 1,
    next: following && joinLines(following).text,
  }
}

/** `null` : l'étape occupe tout l'écran, il n'y a rien à repérer. */
export function songStep(from: number, start: number, step: string, screen: string): SongStep | null {
  const [count, total] = [step, screen].map((text) => text.split('\n').length)
  return count! < total! ? { line: from - start, count: count! } : null
}

/** Sorties en service qui montrent les chants. */
export const songStages = ({ stages, liveStageIds }: Pick<StageRegistry, 'stages' | 'liveStageIds'>) =>
  stages.filter((stage) => stage.enabled && liveStageIds.includes(stage.id) && stage.role !== 'horloge' && stage.contentOverride?.songs !== 'hide')

/** Découpages à prévoir pour les sorties en service. */
export function songLimitsOf(registry: Pick<StageRegistry, 'stages' | 'liveStageIds'>): SongLimits {
  const limits = songStages(registry).map((stage) => stage.contentOverride?.songLines ?? null)
  return limits.length > 0 ? [...new Set(limits)].sort((a, b) => (a ?? -1) - (b ?? -1)) : OWN_LIMIT
}

/** Retrouve les mêmes paroles quand le nombre de lignes d'une sortie change. */
export function moveSongSlide(song: SongBody, slide: number, before: SongLimits, after: SongLimits): number {
  const passage = cutSong(song, before)[slide]?.passage
  if (!passage) return slide
  const upTo = cutSong(song, after).filter(({ passage: { block, from } }) => block < passage.block || (block === passage.block && from <= passage.from))
  return upTo.length - 1
}

export function parseArrangement(value: string): string[] {
  return value
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
}

import { parseSectionHeading } from './song-lyrics.js'
import type { LineTiming } from './song-timing.js'
import type { SongInput } from './song-types.js'

type Details = Partial<Pick<SongInput, 'title' | 'author' | 'copyright' | 'ccli'>>

export interface TidyResult {
  lyrics: string
  details: Details
  /** Ce qui a été reconnu, en clair, pour prévenir l'opérateur. */
  notes: string[]
}

// Accords anglo-saxons (Am7, C/G) et latins (Rém, Sol7, Fa#).
const CHORD = /^(?:[A-G]|Do|R[ée]|Mi|Fa|Sol|La|Si)[#b♯♭]?(?:m|min|maj|sus|dim|aug|add)?\d*(?:sus\d)?(?:\/(?:[A-G]|Do|R[ée]|Mi|Fa|Sol|La|Si)[#b♯♭]?)?$/
const BAR = /^(?:[|/%-]+|x\d)$/

const DETAIL_LINES: Array<{ key: keyof Details | null; pattern: RegExp }> = [
  { key: null, pattern: /^(?:ccli\s+licen[cs]e|licence\s+ccli|for use solely with)\b.*$/i },
  { key: 'ccli', pattern: /^(?:ccli\b|n°\s*ccli)\D*(\d{3,})\D*$/i },
  { key: 'copyright', pattern: /^(?:©|\(c\)|copyright\b)\s*(.+)$/i },
  { key: 'copyright', pattern: /^(domaine public|public domain)\.?$/i },
  { key: 'author', pattern: /^(?:auteurs?|paroles(?:\s+et\s+musique)?|texte|words(?:\s+and\s+music)?|pawòl)\s*(?:de|by)?\s*:\s*(.+)$/i },
  { key: 'title', pattern: /^(?:titre|title|tit)\s*:\s*(.+)$/i },
]

const NUMBERED = /^(\d{1,2})\s*[.)°-]\s*(.*)$|^(\d{1,2})(?:\s+(\p{Lu}.*))?$/u
/** Rappel du refrain en fin de strophe : « (Refrain) », « [au refrain] », « R/ ». */
const RECALL = /\s*(?:[([]\s*(?:au\s+)?(refrain|ref\.?|r\/?|chorus|refren|chœur)\s*[)\]]|\b(R\/))$/i

const isChordLine = (line: string) => {
  const words = line.split(/\s+/)
  return words.some((word) => CHORD.test(word)) && words.every((word) => CHORD.test(word) || BAR.test(word))
}

function withoutChords(lines: string[]): { lines: string[]; found: boolean } {
  const played = new Set<string>()
  const sung: string[] = []
  for (const line of lines) {
    if (!isChordLine(line)) sung.push(line)
    else line.split(/\s+/).forEach((word) => CHORD.test(word) && played.add(word))
  }
  // « La La La » ou « Si » peut se chanter : il faut des accords variés pour parler de grille.
  return played.size < 3 ? { lines, found: false } : { lines: sung, found: true }
}

function takeDetails(lines: string[]): { lines: string[]; details: Details } {
  const details: Details = {}
  const kept = lines.filter((line) => {
    const rule = DETAIL_LINES.find(({ pattern }) => pattern.test(line))
    if (!rule) return true
    if (rule.key) details[rule.key] ??= rule.pattern.exec(line)![1]!.trim()
    return false
  })
  return { lines: kept, details }
}

function toBlocks(lines: string[]): string[][] {
  return lines
    .reduce<string[][]>((blocks, line) => {
      if (line && parseSectionHeading(line)) blocks.push([line])
      else if (line) blocks[blocks.length - 1]!.push(line)
      else blocks.push([])
      return blocks
    }, [[]])
    .filter((block) => block.length > 0)
}

const stanzaNumber = (block: string[]) => {
  const match = NUMBERED.exec(block[0]!)
  return match ? { number: Number(match[1] ?? match[3]), rest: match[2] ?? match[4] ?? '' } : null
}

/**
 * Met en ordre des paroles venues d'un recueil, d'un site ou d'une grille d'accords : strophes
 * numérotées, rappels du refrain, accords et crédits. Un texte simple ressort inchangé.
 */
export function tidyLyrics(source: string): TidyResult {
  const clean = source
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
  const chords = withoutChords(clean)
  const { lines, details } = takeDetails(chords.lines)
  const blocks = toBlocks(lines)

  const numbers = blocks.flatMap((block) => stanzaNumber(block)?.number ?? [])
  const isHymnal = numbers.length > 1 && numbers.every((number, index) => number === index + 1)
  const hasRecall = blocks.some((block) => RECALL.test(block[block.length - 1]!))
  const named = isHymnal || hasRecall

  let verses = 0
  let previousNamed = false
  const out = blocks.flatMap((original) => {
    const block = [...original]
    const heading = parseSectionHeading(block[0]!)
    const stanza = isHymnal ? stanzaNumber(block) : null
    const result: string[] = []

    if (heading) {
      if (/^(?:couplet|verset|strophe|verse|koupl)/i.test(heading)) verses += 1
    } else if (stanza) {
      verses = stanza.number
      result.push(`[Couplet ${verses}]`)
      if (stanza.rest) block[0] = stanza.rest
      else block.shift()
    } else if (named && !previousNamed) {
      verses += 1
      result.push(`[Couplet ${verses}]`)
    }

    const recall = RECALL.exec(block[block.length - 1] ?? '')
    if (recall) block.push(block.pop()!.slice(0, recall.index))
    result.push(...block.filter(Boolean))
    // Un bloc sans titre prolonge la section précédente, sauf si un rappel vient de la fermer.
    previousNamed = !recall
    return recall ? [result.join('\n'), '[Refrain]'] : [result.join('\n')]
  })

  return {
    lyrics: out.filter(Boolean).join('\n\n'),
    details,
    notes: [
      isHymnal ? 'strophes numérotées' : '',
      hasRecall ? 'rappels du refrain' : '',
      chords.found ? 'accords retirés' : '',
      Object.keys(details).length > 0 ? 'crédits repris' : '',
    ].filter(Boolean),
  }
}

/** Paroles d'un .lrc (karaoké) dans l'ordre chanté, et leur minutage à part. */
export function readLrc(source: string): { text: string; details: Details; timings: LineTiming[] } {
  const details: Details = {}
  const cues = source.split(/\r?\n/).flatMap((line) => {
    const info = /^\[(ti|ar|au):(.*)\]$/i.exec(line.trim())
    if (info?.[2]?.trim()) details[info[1]!.toLowerCase() === 'ti' ? 'title' : 'author'] ??= info[2].trim()
    const stamps = [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)]
    const text = line.replace(/\[[^\]]*\]|<[\d:.]+>/g, '').trim()
    return stamps.map(([, minutes, seconds]) => ({ at: Number(minutes) * 60 + Number(seconds), text }))
  })
  cues.sort((a, b) => a.at - b.at)
  return { text: cues.map((cue) => cue.text).join('\n'), details, timings: cues }
}

const RTF_TOKEN = /\\'([\da-f]{2})|\\([a-z]+)(-?\d+)? ?|\\([^a-z])|([{}])|([^\\{}\r\n]+)|[\r\n]+/gi
const RTF_HIDDEN = /^(?:fonttbl|colortbl|stylesheet|info|pict|object|header|footer|footnote|themedata|datastore)$/

/** Texte seul d'un document RTF, accents compris. */
export function readRtf(source: string): string {
  const ansi = new TextDecoder('windows-1252')
  const groups: Array<{ hidden: boolean; substitutes: number }> = [{ hidden: false, substitutes: 1 }]
  let text = ''
  let toSkip = 0

  for (const [, hex, word, value, symbol, brace, plain] of source.matchAll(RTF_TOKEN)) {
    const group = groups[groups.length - 1]!
    if (brace === '{') groups.push({ ...group })
    else if (brace === '}') groups.length = Math.max(1, groups.length - 1)
    else if (symbol === '*' || (word && RTF_HIDDEN.test(word))) group.hidden = true
    else if (group.hidden) continue
    else if (word === 'par' || word === 'line') text += '\n'
    else if (word === 'uc') group.substitutes = Number(value ?? 1)
    else if (word === 'u') {
      // Un caractère Unicode est suivi de remplaçants destinés aux anciens lecteurs.
      text += String.fromCharCode(Number(value) & 0xffff)
      toSkip = group.substitutes
    } else {
      const written = hex
        ? ansi.decode(Uint8Array.of(Number.parseInt(hex, 16)))
        : (plain ?? (symbol === '~' ? ' ' : symbol && /[\\{}]/.test(symbol) ? symbol : ''))
      text += written.slice(toSkip)
      toSkip = Math.max(0, toSkip - written.length)
    }
  }
  return text.trim()
}

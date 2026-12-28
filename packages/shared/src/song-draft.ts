import { parseSections, parseSectionHeading, splitBlock } from './song-lyrics.js'
import { screenCount, type SongOutput } from './song-outputs.js'
import type { SongInput } from './song-types.js'

/**
 * Un chant en cours d'édition est une suite de rangées, comme dans un traitement de texte.
 * Une ligne vide sépare deux diapositives ; une traduction ou une note suit la ligne qu'elle accompagne.
 */
export type DraftKind = 'section' | 'line' | 'translation' | 'note'

export interface DraftRow {
  kind: DraftKind
  text: string
}

/** Rangées `from` à `to`, `to` exclu. */
export interface DraftRange {
  from: number
  to: number
}

/** Une section sans diapositive rejoue la section du même nom. */
export interface DraftSection extends DraftRange {
  /** `null` : paroles écrites avant le premier titre. */
  name: string | null
  slides: DraftRange[]
}

type SongBody = Pick<SongInput, 'lyrics' | 'arrangement' | 'linesPerSlide'>

const row = (kind: DraftKind, text = ''): DraftRow => ({ kind, text })
const BLANK = () => row('line')
export const isBlankRow = ({ kind, text }: DraftRow) => kind === 'line' && !text.trim()
export const sameSection = (a: string, b: string) => a.trim().localeCompare(b.trim(), 'fr', { sensitivity: 'base' }) === 0

// --- Lecture et écriture ------------------------------------------------------------------------

export function readRows({ lyrics, linesPerSlide }: Pick<SongBody, 'lyrics' | 'linesPerSlide'>): DraftRow[] {
  return fromTree(
    parseSections(lyrics).map(({ name, blocks }) => ({
      title: name ? row('section', name) : null,
      slides: blocks
        .flatMap((block) => splitBlock(block, linesPerSlide))
        .map((lines) =>
          lines.flatMap((line) => [
            row('line', line.text),
            ...line.translation.map((text) => row('translation', text)),
            ...line.notes.map((text) => row('note', text)),
          ]),
        ),
    })),
  )
}

const protect = (line: string) => (/^(?:[[>\\]|\/\/)/.test(line) || parseSectionHeading(line) ? `\\${line}` : line)

function writeSlide(rows: DraftRow[]): string {
  let sung = false
  return rows
    .flatMap(({ kind, text: raw }) => {
      const text = raw.trim()
      if (!text) return []
      if (kind === 'note') return `// ${text}`
      if (kind === 'translation' && sung) return `> ${text}`
      // Sans paroles au-dessus, la traduction est le seul texte à montrer.
      sung = true
      return protect(text)
    })
    .join('\n')
}

export function writeRows(rows: DraftRow[]): string {
  const tree = toTree(rows)
  if (tree.every(({ slides }) => slides.length === 0)) return ''
  return tree
    .map(({ title, slides }, index) => {
      const name = title ? title.text.replace(/[[\]]/g, '').trim() || `Section ${index + 1}` : ''
      return [name && `[${name}]`, slides.map(writeSlide).join('\n\n')].filter(Boolean).join('\n')
    })
    .filter(Boolean)
    .join('\n\n')
}

// --- Plan du chant ------------------------------------------------------------------------------

export function outlineRows(rows: DraftRow[]): DraftSection[] {
  const sections: DraftSection[] = []
  let slide: DraftRange | null = null
  const endSlide = () => {
    if (slide && rows.slice(slide.from, slide.to).some(({ text }) => text.trim())) sections[sections.length - 1]!.slides.push(slide)
    slide = null
  }
  rows.forEach((item, index) => {
    if (item.kind === 'section' || index === 0) {
      endSlide()
      sections.push({ name: item.kind === 'section' ? item.text : null, from: index, to: index, slides: [] })
    }
    if (item.kind !== 'section') {
      if (isBlankRow(item)) endSlide()
      else {
        slide ??= { from: index, to: index }
        slide.to = index + 1
      }
    }
    sections[sections.length - 1]!.to = index + 1
  })
  endSlide()
  return sections
}

interface Branch {
  title: DraftRow | null
  slides: DraftRow[][]
}

const toTree = (rows: DraftRow[]): Branch[] =>
  outlineRows(rows).map(({ name, from, slides }) => ({
    title: name === null ? null : rows[from]!,
    slides: slides.map((slide) => rows.slice(slide.from, slide.to)),
  }))

function fromTree(tree: Branch[]): DraftRow[] {
  const rows = tree.flatMap(({ title, slides }, index) => [
    ...(index > 0 ? [BLANK()] : []),
    ...(title ? [title] : []),
    ...slides.flatMap((slide, at) => (at > 0 ? [BLANK(), ...slide] : slide)),
  ])
  return rows.length > 0 ? rows : [BLANK()]
}

export const sectionNames = (rows: DraftRow[]): string[] => [
  ...new Set(rows.flatMap(({ kind, text }) => (kind === 'section' && text.trim() ? text.trim() : []))),
]

/** Sections qui ont leurs propres paroles : elles seules peuvent être répétées. */
export const writtenSections = (rows: DraftRow[]): string[] => [
  ...new Set(outlineRows(rows).flatMap(({ name, slides }) => (name?.trim() && slides.length > 0 ? name.trim() : []))),
]

// --- Modifications ------------------------------------------------------------------------------

export interface DraftChange {
  rows: DraftRow[]
  /** Rangée où placer le curseur. */
  focus: number
}

const change = (tree: Branch[], target: DraftRow | undefined): DraftChange => {
  const rows = fromTree(tree)
  return { rows, focus: Math.max(0, target ? rows.indexOf(target) : 0) }
}

/** Place d'arrivée : avant la diapositive `at` de la section, comptée avant le déplacement. */
export interface SlidePlace {
  section: number
  at: number
}

export function moveSlide(rows: DraftRow[], from: SlidePlace, to: SlidePlace): DraftChange | null {
  const tree = toTree(rows)
  const [source, target] = [tree[from.section], tree[to.section]]
  if (!source?.slides[from.at] || !target) return null
  if (source === target && (to.at === from.at || to.at === from.at + 1)) return null
  const [slide] = source.slides.splice(from.at, 1)
  target.slides.splice(source === target && to.at > from.at ? to.at - 1 : to.at, 0, slide!)
  // Vidée, la section deviendrait une simple répétition : on la retire.
  return change(tree.filter((branch) => branch !== source || branch.slides.length > 0), slide![0])
}

/** Déplace d'un cran ; au bord d'une section, la diapositive passe dans la voisine. */
export function shiftSlide(rows: DraftRow[], from: SlidePlace, step: 1 | -1): DraftChange | null {
  const sections = outlineRows(rows)
  const count = sections[from.section]?.slides.length ?? 0
  const inside = step < 0 ? from.at > 0 : from.at < count - 1
  if (inside) return moveSlide(rows, from, { section: from.section, at: step < 0 ? from.at - 1 : from.at + 2 })
  const neighbour = sections[from.section + step]
  return neighbour ? moveSlide(rows, from, { section: from.section + step, at: step < 0 ? neighbour.slides.length : 0 }) : null
}

/** `to` : avant cette section, comptée avant le déplacement. */
export function moveSection(rows: DraftRow[], from: number, to: number): DraftChange | null {
  const tree = toTree(rows)
  if (!tree[from]?.title || to < 0 || to > tree.length || to === from || to === from + 1) return null
  // Des paroles sans titre restent en tête, sinon elles rejoindraient la section du dessus.
  if (to === 0 && !tree[0]!.title) return null
  const [branch] = tree.splice(from, 1)
  tree.splice(to > from ? to - 1 : to, 0, branch!)
  return change(tree, branch!.title!)
}

export function removeSlide(rows: DraftRow[], { section, at }: SlidePlace): DraftChange {
  const tree = toTree(rows)
  const branch = tree[section]!
  branch.slides.splice(at, 1)
  const kept = branch.slides[Math.min(at, branch.slides.length - 1)]?.[0]
  return change(tree.filter((item) => item !== branch || item.slides.length > 0), kept)
}

export function removeSection(rows: DraftRow[], section: number): DraftChange {
  const tree = toTree(rows)
  tree.splice(section, 1)
  const next = tree[Math.min(section, tree.length - 1)]
  return change(tree, next?.title ?? next?.slides[0]?.[0])
}

/** La diapositive et les suivantes de sa section forment une nouvelle section. */
export function startSection(rows: DraftRow[], { section, at }: SlidePlace, name: string): DraftChange {
  const tree = toTree(rows)
  const branch = tree[section]!
  const title = row('section', name)
  if (at === 0) branch.title = title
  else tree.splice(section + 1, 0, { title, slides: branch.slides.splice(at) })
  return change(tree, title)
}

/** Rejoue une section à la fin du chant, sans recopier ses paroles. */
export function repeatSection(rows: DraftRow[], name: string): DraftChange {
  const title = row('section', name.trim())
  return change([...toTree(rows), { title, slides: [] }], title)
}

export function insertRows(rows: DraftRow[], at: number, incoming: DraftRow[]): DraftChange {
  const last = incoming[incoming.length - 1]
  const done = (next: DraftRow[]) => ({ rows: next, focus: last ? next.indexOf(last) : at })
  if (rows.every(({ kind, text }) => kind === 'section' || !text.trim())) {
    return done(incoming[0]?.kind === 'section' ? incoming : [row('section', sectionNames(rows)[0] ?? 'Couplet 1'), ...incoming])
  }
  if (incoming.some(({ kind }) => kind === 'section')) {
    // Des sections entières se rangent après celle du curseur, sans la couper en deux.
    const sections = outlineRows(rows)
    const index = sections.findIndex(({ from, to }) => at >= from && at < to)
    const { from, to, name, slides } = sections[index]!
    const unused = slides.length === 0 && !writtenSections(rows).some((written) => sameSection(written, name ?? ''))
    const [before, after] = [rows.slice(0, unused ? from : to), rows.slice(to)]
    return done([
      ...before,
      ...(before.length > 0 && !isBlankRow(before[before.length - 1]!) ? [BLANK()] : []),
      ...incoming,
      ...(after.length > 0 ? [BLANK(), ...after] : []),
    ])
  }
  const start = isBlankRow(rows[at]!) ? at : afterAttached(rows, at)
  return done([...rows.slice(0, start), ...incoming, ...rows.slice(start === at ? at + 1 : start)])
}

/** Première rangée après celle-ci, sa traduction et ses notes. */
export function afterAttached(rows: DraftRow[], at: number): number {
  let next = at + 1
  while (rows[at]!.kind !== 'section' && (rows[next]?.kind === 'translation' || rows[next]?.kind === 'note')) next += 1
  return next
}

/** Traductions collées : chaque ligne va sous une ligne de paroles, à partir de celle du curseur. */
export function fillTranslations(rows: DraftRow[], at: number, texts: string[]): DraftChange {
  let start = at
  while (start > 0 && rows[start]!.kind !== 'line') start -= 1
  const rest = texts.map((text) => text.trim()).filter(Boolean)
  const lines = rows.flatMap((item, index) => (index >= start && item.kind === 'line' && !isBlankRow(item) ? index : []))
  let last: DraftRow | undefined
  const filled = new Set<number>()
  const next = rows.flatMap((item, index) => {
    if (item.kind === 'translation' && filled.has(lines.filter((line) => line < index).pop() ?? -1)) return []
    if (!lines.includes(index) || rest.length === 0) return item
    filled.add(index)
    const own = rest.splice(0, index === lines[lines.length - 1] ? rest.length : 1).map((text) => row('translation', text))
    last = own[own.length - 1]
    return [item, ...own]
  })
  return { rows: next, focus: last ? next.indexOf(last) : at }
}

/** Répétitions et ordre de passage qui suivent le nouveau nom d'une section ; `null` s'il n'y a rien à suivre. */
export function followRename(before: DraftRow[], after: DraftRow[], order: string[]) {
  if (before.length !== after.length) return null
  const changed = after.flatMap((item, index) => (item.text !== before[index]!.text || item.kind !== before[index]!.kind ? index : []))
  const [at] = changed
  if (changed.length !== 1 || before[at!]!.kind !== 'section' || after[at!]!.kind !== 'section') return null
  const [old, name] = [before[at!]!.text, after[at!]!.text]
  const sections = outlineRows(before)
  const owner = sections.find(({ from }) => from === at)!
  const twin = sections.some((section) => section !== owner && section.slides.length > 0 && sameSection(section.name ?? '', old))
  if (owner.slides.length === 0 || twin) return null
  return {
    repeats: sections.flatMap((section) => (section !== owner && section.name !== null && sameSection(section.name, old) ? section.from : [])),
    order: order.map((entry) => (sameSection(entry, old) ? name : entry)),
    name,
  }
}

// --- Noms de section ----------------------------------------------------------------------------

/** Premier nom libre : « Couplet 1 », « Couplet 2 »… ; « Refrain » n'est numéroté qu'à partir du deuxième. */
export function freeSectionName(names: string[], base: string): string {
  const counted = /^(couplet|kouplè)$/i.test(base)
  const candidates = Array.from({ length: names.length + 1 }, (_, index) => (index === 0 && !counted ? base : `${base} ${index + 1}`))
  return candidates.find((name) => !names.some((item) => sameSection(item, name)))!
}

const SHORT_NAMES: Record<string, string> = { r: 'Refrain', p: 'Pont', pr: 'Pré-refrain', i: 'Intro', f: 'Final' }

/** Titre écrit au clavier. Les raccourcis entre crochets ne valent que dans l'éditeur : « [2] », « [#] », « [R] ». */
export function typedHeading(line: string, names: string[]): string | null {
  const heading = parseSectionHeading(line)
  if (!heading || !line.trim().startsWith('[')) return heading
  if (/^\d{1,2}$/.test(heading)) return `Couplet ${Number(heading)}`
  if (/^[#c]$/i.test(heading)) return freeSectionName(names, 'Couplet')
  return SHORT_NAMES[heading.toLowerCase()] ?? heading
}

// --- Vérification -------------------------------------------------------------------------------

const MAX_LINES = 4
const MAX_LENGTH = 46

const countLines = (rows: DraftRow[]) => rows.filter(({ kind, text }) => kind === 'line' && text.trim()).length

/** Sans sortie connue, la diapositive est jugée entière. */
export function reviewSlide(rows: DraftRow[], outputs: SongOutput[] = []): string | null {
  const written = rows.filter(({ kind, text }) => kind !== 'note' && text.trim())
  const lines = countLines(rows)
  const seen = outputs.filter(({ isPublic }) => isPublic)
  const crowded = seen.filter((output) => Math.min(lines, output.lines ?? lines) > MAX_LINES)
  if (lines > MAX_LINES && crowded.length === seen.length) return `${lines} lignes : le texte sera petit à l’écran.`
  if (crowded.length > 0) return `${Math.min(lines, crowded[0]!.lines ?? lines)} lignes d’un coup sur ${crowded.map(({ name }) => name).join(' et ')} : le texte sera petit.`
  if (written.some(({ text }) => text.trim().length > MAX_LENGTH)) return 'Une ligne est longue et risque d’être coupée en deux.'
  const missing = written.filter(({ kind }, index) => kind === 'line' && written[index + 1]?.kind !== 'translation').length
  if (missing > 0 && written.length > lines) return missing > 1 ? `${missing} lignes n’ont pas de traduction.` : 'Une ligne n’a pas de traduction.'
  return null
}

/** Ce qu'une sortie de `lines` lignes montre de la diapositive, à l'endroit de la rangée `at`. */
export function screenRows(rows: DraftRow[], lines: number | null, at: number): DraftRow[] {
  if (!lines) return rows
  let line = -1
  const screens = rows.map(({ kind, text }) => {
    if (kind === 'line' && text.trim()) line += 1
    return Math.floor(Math.max(0, line) / lines)
  })
  const shown = screens[Math.min(Math.max(0, at), rows.length - 1)]
  return rows.filter((_, index) => screens[index] === shown)
}

/** « Grand écran en 2 fois, OBS en 4 fois. » ; `null` si aucune sortie ne découpe la diapositive. */
export function summarizeCuts(rows: DraftRow[], outputs: SongOutput[]): string | null {
  const lines = countLines(rows)
  const cuts = outputs.map((output) => ({ name: output.name, count: screenCount(lines, output) }))
  const split = cuts.filter(({ count }) => count > 1)
  if (split.length === 0) return null
  if (cuts.length > 1 && cuts.every(({ count }) => count === cuts[0]!.count)) return `Toutes les sorties en ${cuts[0]!.count} fois.`
  return `${split.map(({ name, count }) => `${name} en ${count} fois`).join(', ')}.`
}

/** Problèmes qui changent ce que la salle verra : répétitions sans modèle et ordre qui cite une section absente. */
export function reviewDraft(rows: DraftRow[], order: string[]): string[] {
  const written = writtenSections(rows)
  const known = (name: string) => written.some((item) => sameSection(item, name))
  const sections = outlineRows(rows)
  if (sections.every(({ slides }) => slides.length === 0)) return []
  return [
    ...sections.filter(({ name, slides }) => name !== null && slides.length === 0 && !known(name)).map(({ name }) => `« ${name!.trim() || 'Section sans nom'} » n’a aucune parole.`),
    ...[...new Set(order)].filter((name) => !known(name)).map((name) => `« ${name} » est dans l’ordre de passage, mais pas dans le chant.`),
  ]
}

import { parseSections, parseSectionHeading, splitBlock } from './song-lyrics.js'
import type { SongInput } from './song-types.js'

/** Une diapositive en cours d'édition : la ligne n de la traduction répond à la ligne n des paroles. */
export interface DraftSlide {
  id: string
  lyrics: string
  translation: string
  /** Notes `//` du fichier source : conservées, jamais affichées. */
  notes: string
}

/** Une section sans diapositive rejoue la section du même nom. */
export interface DraftSection {
  id: string
  name: string
  slides: DraftSlide[]
}

type SongBody = Pick<SongInput, 'lyrics' | 'arrangement' | 'linesPerSlide'>

const newId = () => Math.random().toString(36).slice(2, 11)
const linesOf = (text: string) => (text ? text.split('\n') : [])
const sameName = (a: string, b: string) =>
  a.trim().localeCompare(b.trim(), 'fr', { sensitivity: 'base' }) === 0

export const blankSlide = (patch: Partial<Omit<DraftSlide, 'id'>> = {}): DraftSlide => ({
  id: newId(),
  lyrics: '',
  translation: '',
  notes: '',
  ...patch,
})

export const blankSection = (name: string, slides = [blankSlide()]): DraftSection => ({ id: newId(), name, slides })

export function readDraft(song: Pick<SongBody, 'lyrics' | 'linesPerSlide'>): DraftSection[] {
  return parseSections(song.lyrics).map((section) =>
    blankSection(
      section.name,
      section.blocks
        .flatMap((block) => splitBlock(block, song.linesPerSlide))
        .map((lines) =>
          blankSlide({
            lyrics: lines.map((line) => line.text).join('\n'),
            translation: lines
              .map((line) => line.translation.join(' / '))
              .join('\n')
              .trimEnd(),
            notes: lines.flatMap((line) => line.notes).join('\n'),
          }),
        ),
    ),
  )
}

const protect = (line: string) => (/^(?:[[>\\]|\/\/)/.test(line) || parseSectionHeading(line) ? `\\${line}` : line)

function writeSlide(slide: DraftSlide): string {
  const lyrics = linesOf(slide.lyrics).map((line) => line.trim())
  const translation = linesOf(slide.translation).map((line) => line.trim())
  // Sans paroles, la traduction est le seul texte à montrer.
  const main = lyrics.some(Boolean) ? lyrics : translation
  const second = main === lyrics ? translation : []
  const last = main.reduce((found, line, index) => (line ? index : found), -1)
  return main
    .flatMap((line, index) => {
      const extra = index === last ? second.slice(index) : second.slice(index, index + 1)
      return line ? [protect(line), ...extra.filter(Boolean).map((text) => `> ${text}`)] : []
    })
    .concat(
      linesOf(slide.notes)
        .filter((note) => note.trim())
        .map((note) => `// ${note.trim()}`),
    )
    .join('\n')
}

export function writeDraft(sections: DraftSection[]): string {
  return sections
    .map((section, index) => {
      const name = section.name.replace(/[[\]]/g, '').trim() || (index > 0 ? `Section ${index + 1}` : '')
      const slides = section.slides.map(writeSlide).filter(Boolean)
      if (section.slides.length > 0 && slides.length === 0) return ''
      return `${name ? `[${name}]\n` : ''}${slides.join('\n\n')}`.trim()
    })
    .filter(Boolean)
    .join('\n\n')
}

// --- Modifications ----------------------------------------------------------------------------
// Tout passe par deux opérations : remplacer une diapositive, ou remplacer une section, par une liste.

export function replaceSlide(
  sections: DraftSection[],
  slideId: string,
  replacement: (slide: DraftSlide) => DraftSlide[],
): DraftSection[] {
  return sections.map((section) =>
    section.slides.some((slide) => slide.id === slideId)
      ? { ...section, slides: section.slides.flatMap((slide) => (slide.id === slideId ? replacement(slide) : slide)) }
      : section,
  )
}

export function replaceSection(
  sections: DraftSection[],
  sectionId: string,
  replacement: (section: DraftSection) => DraftSection[],
): DraftSection[] {
  return sections.flatMap((section) => (section.id === sectionId ? replacement(section) : section))
}

/**
 * Coupe une diapositive à chaque ligne vide de ses paroles, en répartissant la traduction.
 * Deux fois Entrée suffisent donc à ouvrir une nouvelle diapositive.
 */
export function cutAtBlankLines(slide: DraftSlide): DraftSlide[] {
  const parts = slide.lyrics.split(/\n[ \t]*\n+/)
  if (parts.length < 2) return [slide]
  const translation = linesOf(slide.translation)
  return parts.map((lyrics, index) => {
    const count = index === parts.length - 1 ? translation.length : linesOf(lyrics).length
    const own = { lyrics, translation: translation.splice(0, count).join('\n').trimEnd() }
    return index === 0 ? { ...slide, ...own } : blankSlide(own)
  })
}

/** Coupe au curseur : ce qui suit passe sur une nouvelle diapositive. */
export function cutAtCaret(slide: DraftSlide, caret: number): DraftSlide[] {
  const before = slide.lyrics.slice(0, caret).replace(/\n$/, '')
  const after = slide.lyrics.slice(caret).replace(/^\n/, '')
  const [first, ...rest] = cutAtBlankLines({ ...slide, lyrics: `${before}\n\n${after}` })
  return [first!, ...rest]
}

/** Réunit une diapositive avec la précédente de sa section. `caret` : l'endroit de la soudure. */
export function joinWithPrevious(sections: DraftSection[], slideId: string) {
  for (const section of sections) {
    const index = section.slides.findIndex((slide) => slide.id === slideId)
    if (index < 1) continue
    const [above, below] = [section.slides[index - 1]!, section.slides[index]!]
    const stack = (a: string, b: string) => [a, b].filter(Boolean).join('\n')
    // La traduction du dessus est complétée pour que celle du dessous reste en face de ses paroles.
    const gap = Math.max(0, linesOf(above.lyrics).length - linesOf(above.translation).length)
    const merged: DraftSlide = {
      ...above,
      lyrics: stack(above.lyrics, below.lyrics),
      translation: below.translation
        ? [...linesOf(above.translation), ...Array<string>(gap).fill(''), below.translation].join('\n')
        : above.translation,
      notes: stack(above.notes, below.notes),
    }
    return {
      sections: replaceSection(sections, section.id, () => [
        { ...section, slides: section.slides.flatMap((slide, at) => (at === index ? [] : at === index - 1 ? merged : slide)) },
      ]),
      slideId: above.id,
      caret: above.lyrics.length + (above.lyrics && below.lyrics ? 1 : 0),
    }
  }
  return null
}

/** Déplace une diapositive d'un cran ; au bord d'une section, elle passe dans la voisine. */
export function shiftSlide(sections: DraftSection[], slideId: string, step: 1 | -1): DraftSection[] {
  const from = sections.findIndex((section) => section.slides.some((slide) => slide.id === slideId))
  if (from < 0) return sections
  const slides = [...sections[from]!.slides]
  const at = slides.findIndex((slide) => slide.id === slideId)
  const [slide] = slides.splice(at, 1)
  const target = at + step
  if (target >= 0 && target <= slides.length) {
    slides.splice(target, 0, slide!)
    return sections.map((section, index) => (index === from ? { ...section, slides } : section))
  }
  const neighbour = sections[from + step]
  if (!neighbour) return sections
  return sections.flatMap((section) => {
    if (section === neighbour) {
      return { ...section, slides: step > 0 ? [slide!, ...section.slides] : [...section.slides, slide!] }
    }
    // Vidée, la section deviendrait un simple rappel : on la retire.
    return section === sections[from] ? (slides.length > 0 ? { ...section, slides } : []) : section
  })
}

export function shiftSection(sections: DraftSection[], sectionId: string, step: 1 | -1): DraftSection[] {
  const from = sections.findIndex((section) => section.id === sectionId)
  if (from < 0 || !sections[from + step]) return sections
  const next = [...sections]
  next.splice(from + step, 0, ...next.splice(from, 1))
  return next
}

/** La diapositive et les suivantes de sa section forment une nouvelle section. */
export function sectionFrom(sections: DraftSection[], slideId: string, name: string): DraftSection[] {
  const owner = sections.find((section) => section.slides.some((slide) => slide.id === slideId))
  if (!owner) return sections
  const at = owner.slides.findIndex((slide) => slide.id === slideId)
  if (at === 0) return replaceSection(sections, owner.id, (section) => [{ ...section, name }])
  return replaceSection(sections, owner.id, (section) => [
    { ...section, slides: section.slides.slice(0, at) },
    blankSection(name, section.slides.slice(at)),
  ])
}

/** Renomme une section et ses rappels, ainsi que son nom dans l'ordre de passage. */
export function renameSection(sections: DraftSection[], order: string[], sectionId: string, name: string) {
  const old = sections.find((section) => section.id === sectionId)
  const twin = sections.some((section) => section !== old && section.slides.length > 0 && sameName(section.name, old?.name ?? ''))
  const follows = Boolean(old?.name.trim()) && Boolean(old?.slides.length) && !twin
  return {
    sections: sections.map((section) =>
      section.id === sectionId || (follows && section.slides.length === 0 && sameName(section.name, old!.name))
        ? { ...section, name }
        : section,
    ),
    order: follows ? order.map((entry) => (sameName(entry, old!.name) ? name : entry)) : order,
  }
}

/** Premier nom libre : « Couplet 1 », « Couplet 2 »… ; « Refrain » n'est numéroté qu'à partir du deuxième. */
export function freeSectionName(sections: DraftSection[], base: string): string {
  const candidates = [...(/^(couplet|kouplè)$/i.test(base) ? [] : [base]), ...sections.map((_, index) => `${base} ${index + 1}`)]
  return (
    candidates.find((name) => !sections.some((section) => sameName(section.name, name))) ?? `${base} ${sections.length + 1}`
  )
}

// --- Vérification -----------------------------------------------------------------------------

const MAX_LINES = 4
const MAX_LENGTH = 46

export function reviewSlide(slide: DraftSlide): string | null {
  const lyrics = linesOf(slide.lyrics).filter((line) => line.trim())
  const translation = linesOf(slide.translation).filter((line) => line.trim())
  if (lyrics.length > MAX_LINES) return `${lyrics.length} lignes : le texte sera petit à l’écran.`
  if ([...lyrics, ...translation].some((line) => line.trim().length > MAX_LENGTH)) {
    return 'Une ligne est longue et risque d’être coupée en deux.'
  }
  if (translation.length > 0 && translation.length !== lyrics.length) {
    return `${lyrics.length} ligne(s) de paroles pour ${translation.length} de traduction.`
  }
  return null
}

/** Problèmes qui changent ce que la salle verra : rappels sans modèle et ordre qui cite une section absente. */
export function reviewDraft(sections: DraftSection[], order: string[]): string[] {
  const written = (name: string) => sections.some((section) => section.slides.length > 0 && sameName(section.name, name))
  const empty = sections.filter((section) => section.slides.length === 0 && !written(section.name))
  return [
    ...empty.map((section) => `« ${section.name || 'Section sans nom'} » n’a aucune parole.`),
    ...[...new Set(order)].filter((name) => !written(name)).map((name) => `« ${name} » est dans l’ordre de passage, mais pas dans le chant.`),
  ]
}

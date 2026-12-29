import type { NextSongSlide, SlideCard, SongCue, SongProgram, SongStep, VersePayload } from '@verse-cast/shared'
import { cardLabel, cardVerses, cutSong, displayVerseText, formatReference, formatSongCredits, getBookByOrder, parseReference, songCueReference, songScreen, songStep } from '@verse-cast/shared'
import { getVersesByReference, listTranslations, toVersePayload } from '../db.js'
import { getSong, songbookEntries } from '../songs/store.js'
import { mediaExists } from '../assets.js'
import { getAppPreferences } from '../settings/preferences.js'
import { getSongLimits } from '../settings/stages.js'

/** Élément à afficher : un verset (`reference`), une diapositive de chant (`song`), une annonce ou un média (`card`). */
export interface DisplayTarget {
  reference: string
  translation: string
  dual: boolean
  secondaryTranslation?: string
  song?: SongCue
  card?: SlideCard
}

interface ResolvedVerses {
  verses: VersePayload[]
  layout: 'single' | 'dual'
}

export interface ResolvedTarget extends ResolvedVerses {
  reference: string
  song?: SongProgram
  card?: SlideCard
}

const BOOK_NAME: Record<string, 'nameEn' | 'nameHt'> = { en: 'nameEn', ht: 'nameHt' }

/** Nom de la traduction, et référence dans sa langue. */
function withTranslationNames(verses: VersePayload[], bookOrder: number): VersePayload[] {
  const translations = new Map(listTranslations().map((translation) => [translation.code, translation]))
  const book = getBookByOrder(bookOrder)
  return verses.map((verse) => {
    const { name, language = '' } = translations.get(verse.translationCode) ?? {}
    const localName = book && BOOK_NAME[language] ? book[BOOK_NAME[language]] : undefined
    const local = localName && verse.reference.startsWith(book!.nameFr) ? localName + verse.reference.slice(book!.nameFr.length) : undefined
    return { ...verse, translationName: name, ...(local ? { localReference: local } : {}) }
  })
}

function labelRange(verses: VersePayload[], bookOrder: number): VersePayload[] {
  const first = verses[0]
  const last = verses[verses.length - 1]
  const book = getBookByOrder(bookOrder)
  if (!first || !last || !book || verses.length < 2) return verses
  const reference = formatReference(book, first.chapter, first.verse, last.verse)
  return [{ ...first, reference }, ...verses.slice(1)]
}

/** À partir de ce nombre, les versets forment un seul paragraphe numéroté pour tenir à l'écran. */
const LONG_PASSAGE = 5

function mergeRange(verses: VersePayload[]): VersePayload | null {
  const first = verses[0]
  const numbered = verses.length >= LONG_PASSAGE
  return first
    ? { ...first, text: verses.map((verse) => (numbered ? `${verse.verse} ${verse.text.trim()}` : verse.text)).join(' ') }
    : null
}

export function resolveDisplayVerses(
  reference: string,
  translation: string,
  dual: boolean,
  secondaryTranslation?: string,
): { verses: VersePayload[]; layout: 'single' | 'dual' } | null {
  const parsed = parseReference(reference)
  if (!parsed) return null

  const primary = getVersesByReference(translation, parsed)
  if (primary.length === 0) return null

  if (!dual || !secondaryTranslation) {
    const verses = labelRange(primary.map(toVersePayload), parsed.bookOrder)
    const passage = verses.length >= LONG_PASSAGE ? mergeRange(verses) : null
    return { verses: withTranslationNames(passage ? [passage] : verses, parsed.bookOrder), layout: 'single' }
  }

  const secondary = getVersesByReference(secondaryTranslation, parsed)
  const primaryPayload = mergeRange(labelRange(primary.map(toVersePayload), parsed.bookOrder))
  const secondaryPayload = mergeRange(labelRange(secondary.map(toVersePayload), parsed.bookOrder))

  if (!primaryPayload) return null

  return {
    verses: withTranslationNames(secondaryPayload ? [primaryPayload, secondaryPayload] : [primaryPayload], parsed.bookOrder),
    layout: 'dual',
  }
}

type StageSong = SongProgram & { screen?: string; step?: SongStep }

/** Le chant tel qu'une sortie le montre, avec son propre nombre de lignes. */
export function songForStage(song: SongProgram, songLines?: number | null): StageSong {
  if (!song.passage) return song
  const { first, last, start, ...shown } = songScreen(song.passage, songLines)
  const step = songStep(song.passage.from, start, song.text, shown.text)
  return { ...song, ...shown, ...(step ? { step } : {}), credits: song.credits && { ...song.credits, first, last } }
}

/** Diapositive de chant sous la forme commune à toutes les sorties. */
export function resolveSongVerses(song: StageSong, label: string, dual: boolean): ResolvedVerses {
  const payload = {
    translationCode: '',
    bookId: 0,
    chapter: 0,
    verse: song.cue.slide + 1,
    song: { ...song.cue, label, ...(song.credits ? { credits: song.credits } : {}), ...(song.next ? { next: song.next } : {}), ...(song.screen ? { screen: song.screen } : {}), ...(song.step ? { step: song.step } : {}) },
  }
  const primary: VersePayload = { ...payload, reference: song.title, text: song.text }
  if (!dual || !song.translation) return { verses: [primary], layout: 'single' }
  return { verses: [primary, { ...payload, reference: '', text: song.translation }], layout: 'dual' }
}

export function resolveCardVerses(card: SlideCard): ResolvedVerses {
  return {
    verses: cardVerses(card),
    layout: 'single',
  }
}

export function resolveTarget(target: DisplayTarget): ResolvedTarget | null {
  if (target.card) {
    if (target.card.media && !mediaExists(target.card.media.url)) return null
    return { ...resolveCardVerses(target.card), reference: cardLabel(target.card), card: target.card }
  }
  if (!target.song) {
    const resolved = resolveDisplayVerses(
      target.reference,
      target.translation,
      target.dual,
      target.secondaryTranslation,
    )
    return resolved && { ...resolved, reference: target.reference }
  }

  const song = getSong(target.song.id)
  const slides = song ? cutSong(song, getSongLimits()) : []
  const slide = slides[target.song.slide]
  if (!song || !slide) return null
  const program: SongProgram = {
    cue: target.song,
    title: song.title,
    text: slide.text,
    translation: slide.translation,
    passage: slide.passage,
    next: slides[target.song.slide + 1]?.text,
    credits: {
      text: formatSongCredits(song),
      first: target.song.slide === 0,
      last: target.song.slide === slides.length - 1,
      author: song.author,
      copyright: song.copyright,
      songbooks: songbookEntries(song.id),
      ccli: song.ccli,
      license: getAppPreferences().ccliLicense || undefined,
      section: slide.section,
      total: slides.length,
    },
  }
  const reference = songCueReference(song.title, slide, target.song.slide)
  return { ...resolveSongVerses(program, reference, target.dual), reference, song: program }
}

/** Ce que « Suivant » enverra ; `null` à la fin du chant. */
export function nextSongSlide(cue: SongCue): NextSongSlide | null {
  const song = getSong(cue.id)
  const slide = cue.slide + 1
  const following = song && cutSong(song, getSongLimits())[slide]
  return following ? { reference: songCueReference(song.title, following, slide), song: { id: cue.id, slide } } : null
}

/** Passage voisin de même longueur, dans le même chapitre ; `null` au bord du chapitre. */
export function neighbourPassage(reference: string, translation: string, direction: 1 | -1): string | null {
  const parsed = parseReference(reference)
  const book = parsed && getBookByOrder(parsed.bookOrder)
  if (!parsed || !book) return null
  const size = (parsed.verseEnd ?? parsed.verseStart) - parsed.verseStart + 1
  const verseStart = Math.max(1, direction > 0 ? parsed.verseStart + size : parsed.verseStart - size)
  const verseEnd = direction > 0 ? verseStart + size - 1 : parsed.verseStart - 1
  const found = verseEnd < verseStart ? [] : getVersesByReference(translation, { ...parsed, verseStart, verseEnd })
  return found.length > 0 ? formatReference(book, parsed.chapter, verseStart, found[found.length - 1]!.verse) : null
}

/** Passage voisin, chaque verset précédé de son numéro. */
export function followingVerses(reference: string, translation: string): string | undefined {
  const following = neighbourPassage(reference, translation, 1)
  const parsed = following ? parseReference(following) : null
  return parsed ? getVersesByReference(translation, parsed).map((verse) => `${verse.verse} ${verse.text.trim()}`).join(' ') : undefined
}

/** Titre d'un élément, puis son texte : l'équipe sur scène voit ce qui arrive. */
export function describeTarget(target: DisplayTarget): string {
  const resolved = target.card ? null : resolveTarget({ ...target, dual: false })
  if (!resolved) return target.reference
  const title = resolved.song?.title ?? target.reference
  return `${title}\n${resolved.verses.map(displayVerseText).join(' ')}`
}

export function missingTargetMessage(target: DisplayTarget): string {
  if (target.card) return `Le fichier de « ${cardLabel(target.card)} » n’est plus dans la médiathèque.`
  return target.song
    ? 'Ce chant ou cette diapositive n’existe plus dans la bibliothèque.'
    : `Référence introuvable : ${target.reference} (${target.translation}).`
}

import type { SongCue, SongProgram, VersePayload } from '@verse-cast/shared'
import { buildSongSlides, formatReference, getBookByOrder, parseReference, songCueReference } from '@verse-cast/shared'
import { getVersesByReference, toVersePayload } from '../db.js'
import { getSong } from '../songs/store.js'

/** Élément à afficher : un verset (`reference`) ou une diapositive de chant (`song`). */
export interface DisplayTarget {
  reference: string
  translation: string
  dual: boolean
  secondaryTranslation?: string
  song?: SongCue
}

interface ResolvedVerses {
  verses: VersePayload[]
  layout: 'single' | 'dual'
}

export interface ResolvedTarget extends ResolvedVerses {
  reference: string
  song?: SongProgram
}

function labelRange(verses: VersePayload[], bookOrder: number): VersePayload[] {
  const first = verses[0]
  const last = verses[verses.length - 1]
  const book = getBookByOrder(bookOrder)
  if (!first || !last || !book || verses.length < 2) return verses
  const reference = formatReference(book, first.chapter, first.verse, last.verse)
  return [{ ...first, reference }, ...verses.slice(1)]
}

function mergeRange(verses: VersePayload[]): VersePayload | null {
  const first = verses[0]
  return first ? { ...first, text: verses.map((verse) => verse.text).join(' ') } : null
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
    return {
      verses: labelRange(primary.map(toVersePayload), parsed.bookOrder),
      layout: 'single',
    }
  }

  const secondary = getVersesByReference(secondaryTranslation, parsed)
  const primaryPayload = mergeRange(labelRange(primary.map(toVersePayload), parsed.bookOrder))
  const secondaryPayload = mergeRange(labelRange(secondary.map(toVersePayload), parsed.bookOrder))

  if (!primaryPayload) return null

  return {
    verses: secondaryPayload ? [primaryPayload, secondaryPayload] : [primaryPayload],
    layout: 'dual',
  }
}

/** Diapositive de chant sous la forme commune à toutes les sorties. */
export function resolveSongVerses(song: SongProgram, label: string, dual: boolean): ResolvedVerses {
  const payload = {
    translationCode: '',
    bookId: 0,
    chapter: 0,
    verse: song.cue.slide + 1,
    song: { ...song.cue, label },
  }
  const primary: VersePayload = { ...payload, reference: song.title, text: song.text }
  if (!dual || !song.translation) return { verses: [primary], layout: 'single' }
  return { verses: [primary, { ...payload, reference: '', text: song.translation }], layout: 'dual' }
}

export function resolveTarget(target: DisplayTarget): ResolvedTarget | null {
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
  const slide = song && buildSongSlides(song)[target.song.slide]
  if (!song || !slide) return null
  const program: SongProgram = {
    cue: target.song,
    title: song.title,
    text: slide.text,
    translation: slide.translation,
  }
  const reference = songCueReference(song.title, slide, target.song.slide)
  return { ...resolveSongVerses(program, reference, target.dual), reference, song: program }
}

export function missingTargetMessage(target: DisplayTarget): string {
  return target.song
    ? 'Ce chant ou cette diapositive n’existe plus dans la bibliothèque.'
    : `Référence introuvable : ${target.reference} (${target.translation}).`
}

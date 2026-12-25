import type { VersePayload } from './types.js'

/** Normalise le texte biblique pour l'affichage (échappement SQLite, marques de paragraphe, espaces). */
export function normalizeVerseText(text: string): string {
  return text.replace(/''/g, "'").replace(/¶/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Texte à afficher : un chant ou une annonce garde ses lignes, un verset est ramené à un seul paragraphe. */
export function displayVerseText(verse: VersePayload): string {
  return verse.song || verse.card ? verse.text : normalizeVerseText(verse.text)
}

/** « LSG · KWK » ; vide pour un chant, qui n'a pas de traduction biblique. */
export function translationBadgeLabel(verses: VersePayload[]): string {
  return [...new Set(verses.map((verse) => verse.translationCode).filter(Boolean))].join(' · ')
}

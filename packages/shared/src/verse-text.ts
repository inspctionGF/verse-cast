import type { VersePayload } from './types.js'

/** Normalise le texte biblique pour l'affichage (échappement SQLite, espaces). */
export function normalizeVerseText(text: string): string {
  return text.replace(/''/g, "'").replace(/\s+/g, ' ').trim()
}

/** Texte à afficher : un chant garde ses lignes, un verset est ramené à un seul paragraphe. */
export function displayVerseText(verse: VersePayload): string {
  return verse.song ? verse.text : normalizeVerseText(verse.text)
}

/** « LSG · KWK » ; vide pour un chant, qui n'a pas de traduction biblique. */
export function translationBadgeLabel(verses: VersePayload[]): string {
  return verses
    .map((verse) => verse.translationCode)
    .filter(Boolean)
    .join(' · ')
}

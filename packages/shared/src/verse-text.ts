/** Normalise le texte biblique pour l'affichage (échappement SQLite, espaces). */
export function normalizeVerseText(text: string): string {
  return text.replace(/''/g, "'").replace(/\s+/g, ' ').trim()
}

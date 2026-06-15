export interface CanonicalBook {
  order: number
  nameFr: string
  nameEn: string
  nameHt: string
  abbrFr: string
  abbrEn: string
  abbrHt: string
  chapterCount: number
}

export const CANONICAL_BOOKS: CanonicalBook[] = [
  { order: 1, nameFr: 'Genèse', nameEn: 'Genesis', nameHt: 'Jenèz', abbrFr: 'Gn', abbrEn: 'Ge', abbrHt: 'Jen', chapterCount: 50 },
  { order: 2, nameFr: 'Exode', nameEn: 'Exodus', nameHt: 'Eksòd', abbrFr: 'Ex', abbrEn: 'Ex', abbrHt: 'Eks', chapterCount: 40 },
  { order: 3, nameFr: 'Lévitique', nameEn: 'Leviticus', nameHt: 'Levitik', abbrFr: 'Lv', abbrEn: 'Le', abbrHt: 'Lev', chapterCount: 27 },
  { order: 4, nameFr: 'Nombres', nameEn: 'Numbers', nameHt: 'Nonb', abbrFr: 'Nb', abbrEn: 'Nu', abbrHt: 'Non', chapterCount: 36 },
  { order: 5, nameFr: 'Deutéronome', nameEn: 'Deuteronomy', nameHt: 'Detewonòm', abbrFr: 'Dt', abbrEn: 'De', abbrHt: 'Det', chapterCount: 34 },
  { order: 6, nameFr: 'Josué', nameEn: 'Joshua', nameHt: 'Jozye', abbrFr: 'Jos', abbrEn: 'Jos', abbrHt: 'Joz', chapterCount: 24 },
  { order: 7, nameFr: 'Juges', nameEn: 'Judges', nameHt: 'Jij', abbrFr: 'Jg', abbrEn: 'Jud', abbrHt: 'Jij', chapterCount: 21 },
  { order: 8, nameFr: 'Ruth', nameEn: 'Ruth', nameHt: 'Rit', abbrFr: 'Rt', abbrEn: 'Ru', abbrHt: 'Rit', chapterCount: 4 },
  { order: 9, nameFr: '1 Samuel', nameEn: '1 Samuel', nameHt: '1 Samyèl', abbrFr: '1 S', abbrEn: '1 Sa', abbrHt: '1 Sam', chapterCount: 31 },
  { order: 10, nameFr: '2 Samuel', nameEn: '2 Samuel', nameHt: '2 Samyèl', abbrFr: '2 S', abbrEn: '2 Sa', abbrHt: '2 Sam', chapterCount: 24 },
  { order: 11, nameFr: '1 Rois', nameEn: '1 Kings', nameHt: '1 Wa', abbrFr: '1 R', abbrEn: '1 Ki', abbrHt: '1 Wa', chapterCount: 22 },
  { order: 12, nameFr: '2 Rois', nameEn: '2 Kings', nameHt: '2 Wa', abbrFr: '2 R', abbrEn: '2 Ki', abbrHt: '2 Wa', chapterCount: 25 },
  { order: 13, nameFr: '1 Chroniques', nameEn: '1 Chronicles', nameHt: '1 Kwònik', abbrFr: '1 Ch', abbrEn: '1 Ch', abbrHt: '1 Kw', chapterCount: 29 },
  { order: 14, nameFr: '2 Chroniques', nameEn: '2 Chronicles', nameHt: '2 Kwònik', abbrFr: '2 Ch', abbrEn: '2 Ch', abbrHt: '2 Kw', chapterCount: 36 },
  { order: 15, nameFr: 'Esdras', nameEn: 'Ezra', nameHt: 'Esdras', abbrFr: 'Esd', abbrEn: 'Ezr', abbrHt: 'Esd', chapterCount: 10 },
  { order: 16, nameFr: 'Néhémie', nameEn: 'Nehemiah', nameHt: 'Nehemi', abbrFr: 'Ne', abbrEn: 'Ne', abbrHt: 'Neh', chapterCount: 13 },
  { order: 17, nameFr: 'Esther', nameEn: 'Esther', nameHt: 'Estè', abbrFr: 'Est', abbrEn: 'Es', abbrHt: 'Est', chapterCount: 10 },
  { order: 18, nameFr: 'Job', nameEn: 'Job', nameHt: 'Jòb', abbrFr: 'Job', abbrEn: 'Job', abbrHt: 'Jòb', chapterCount: 42 },
  { order: 19, nameFr: 'Psaumes', nameEn: 'Psalms', nameHt: 'Sòm', abbrFr: 'Ps', abbrEn: 'Ps', abbrHt: 'Sòm', chapterCount: 150 },
  { order: 20, nameFr: 'Proverbes', nameEn: 'Proverbs', nameHt: 'Pwovèb', abbrFr: 'Pr', abbrEn: 'Pr', abbrHt: 'Pw', chapterCount: 31 },
  { order: 21, nameFr: 'Ecclésiaste', nameEn: 'Ecclesiastes', nameHt: 'Eklezyas', abbrFr: 'Ec', abbrEn: 'Ec', abbrHt: 'Ekl', chapterCount: 12 },
  { order: 22, nameFr: 'Cantique des Cantiques', nameEn: 'Song of Solomon', nameHt: 'Kantik', abbrFr: 'Ct', abbrEn: 'So', abbrHt: 'Kan', chapterCount: 8 },
  { order: 23, nameFr: 'Ésaïe', nameEn: 'Isaiah', nameHt: 'Ezayi', abbrFr: 'Es', abbrEn: 'Is', abbrHt: 'Eza', chapterCount: 66 },
  { order: 24, nameFr: 'Jérémie', nameEn: 'Jeremiah', nameHt: 'Jeremi', abbrFr: 'Jr', abbrEn: 'Je', abbrHt: 'Jer', chapterCount: 52 },
  { order: 25, nameFr: 'Lamentations', nameEn: 'Lamentations', nameHt: 'Lamentasyon', abbrFr: 'Lm', abbrEn: 'La', abbrHt: 'Lam', chapterCount: 5 },
  { order: 26, nameFr: 'Ézéchiel', nameEn: 'Ezekiel', nameHt: 'Ezekyèl', abbrFr: 'Ez', abbrEn: 'Eze', abbrHt: 'Eze', chapterCount: 48 },
  { order: 27, nameFr: 'Daniel', nameEn: 'Daniel', nameHt: 'Danyèl', abbrFr: 'Dn', abbrEn: 'Da', abbrHt: 'Dan', chapterCount: 12 },
  { order: 28, nameFr: 'Osée', nameEn: 'Hosea', nameHt: 'Oze', abbrFr: 'Os', abbrEn: 'Ho', abbrHt: 'Oze', chapterCount: 14 },
  { order: 29, nameFr: 'Joël', nameEn: 'Joel', nameHt: 'Jowèl', abbrFr: 'Jl', abbrEn: 'Joe', abbrHt: 'Jow', chapterCount: 3 },
  { order: 30, nameFr: 'Amos', nameEn: 'Amos', nameHt: 'Amòs', abbrFr: 'Am', abbrEn: 'Am', abbrHt: 'Amò', chapterCount: 9 },
  { order: 31, nameFr: 'Abdias', nameEn: 'Obadiah', nameHt: 'Abdias', abbrFr: 'Ab', abbrEn: 'Ob', abbrHt: 'Abd', chapterCount: 1 },
  { order: 32, nameFr: 'Jonas', nameEn: 'Jonah', nameHt: 'Jonas', abbrFr: 'Jon', abbrEn: 'Jon', abbrHt: 'Jon', chapterCount: 4 },
  { order: 33, nameFr: 'Michée', nameEn: 'Micah', nameHt: 'Miche', abbrFr: 'Mi', abbrEn: 'Mic', abbrHt: 'Mic', chapterCount: 7 },
  { order: 34, nameFr: 'Nahum', nameEn: 'Nahum', nameHt: 'Nawoum', abbrFr: 'Na', abbrEn: 'Na', abbrHt: 'Naw', chapterCount: 3 },
  { order: 35, nameFr: 'Habacuc', nameEn: 'Habakkuk', nameHt: 'Abakouk', abbrFr: 'Ha', abbrEn: 'Hab', abbrHt: 'Aba', chapterCount: 3 },
  { order: 36, nameFr: 'Sophonie', nameEn: 'Zephaniah', nameHt: 'Sofoni', abbrFr: 'So', abbrEn: 'Zep', abbrHt: 'Sof', chapterCount: 3 },
  { order: 37, nameFr: 'Aggée', nameEn: 'Haggai', nameHt: 'Aje', abbrFr: 'Ag', abbrEn: 'Hag', abbrHt: 'Aje', chapterCount: 2 },
  { order: 38, nameFr: 'Zacharie', nameEn: 'Zechariah', nameHt: 'Zakari', abbrFr: 'Za', abbrEn: 'Zec', abbrHt: 'Zak', chapterCount: 14 },
  { order: 39, nameFr: 'Malachie', nameEn: 'Malachi', nameHt: 'Malachi', abbrFr: 'Ml', abbrEn: 'Mal', abbrHt: 'Mal', chapterCount: 4 },
  { order: 40, nameFr: 'Matthieu', nameEn: 'Matthew', nameHt: 'Matye', abbrFr: 'Mt', abbrEn: 'Mt', abbrHt: 'Mat', chapterCount: 28 },
  { order: 41, nameFr: 'Marc', nameEn: 'Mark', nameHt: 'Mak', abbrFr: 'Mc', abbrEn: 'Mr', abbrHt: 'Mak', chapterCount: 16 },
  { order: 42, nameFr: 'Luc', nameEn: 'Luke', nameHt: 'Lik', abbrFr: 'Lc', abbrEn: 'Lu', abbrHt: 'Lik', chapterCount: 24 },
  { order: 43, nameFr: 'Jean', nameEn: 'John', nameHt: 'Jan', abbrFr: 'Jn', abbrEn: 'Joh', abbrHt: 'Jan', chapterCount: 21 },
  { order: 44, nameFr: 'Actes', nameEn: 'Acts', nameHt: 'Travay', abbrFr: 'Ac', abbrEn: 'Ac', abbrHt: 'Trav', chapterCount: 28 },
  { order: 45, nameFr: 'Romains', nameEn: 'Romans', nameHt: 'Women', abbrFr: 'Rm', abbrEn: 'Ro', abbrHt: 'Wom', chapterCount: 16 },
  { order: 46, nameFr: '1 Corinthiens', nameEn: '1 Corinthians', nameHt: '1 Korent', abbrFr: '1 Co', abbrEn: '1 Co', abbrHt: '1 Kor', chapterCount: 16 },
  { order: 47, nameFr: '2 Corinthiens', nameEn: '2 Corinthians', nameHt: '2 Korent', abbrFr: '2 Co', abbrEn: '2 Co', abbrHt: '2 Kor', chapterCount: 13 },
  { order: 48, nameFr: 'Galates', nameEn: 'Galatians', nameHt: 'Galat', abbrFr: 'Ga', abbrEn: 'Ga', abbrHt: 'Gal', chapterCount: 6 },
  { order: 49, nameFr: 'Éphésiens', nameEn: 'Ephesians', nameHt: 'Efezyen', abbrFr: 'Ep', abbrEn: 'Eph', abbrHt: 'Efe', chapterCount: 6 },
  { order: 50, nameFr: 'Philippiens', nameEn: 'Philippians', nameHt: 'Filipyen', abbrFr: 'Ph', abbrEn: 'Php', abbrHt: 'Fil', chapterCount: 4 },
  { order: 51, nameFr: 'Colossiens', nameEn: 'Colossians', nameHt: 'Kolosyen', abbrFr: 'Col', abbrEn: 'Col', abbrHt: 'Kol', chapterCount: 4 },
  { order: 52, nameFr: '1 Thessaloniciens', nameEn: '1 Thessalonians', nameHt: '1 Tesalonik', abbrFr: '1 Th', abbrEn: '1 Th', abbrHt: '1 Tes', chapterCount: 5 },
  { order: 53, nameFr: '2 Thessaloniciens', nameEn: '2 Thessalonians', nameHt: '2 Tesalonik', abbrFr: '2 Th', abbrEn: '2 Th', abbrHt: '2 Tes', chapterCount: 3 },
  { order: 54, nameFr: '1 Timothée', nameEn: '1 Timothy', nameHt: '1 Timote', abbrFr: '1 Ti', abbrEn: '1 Ti', abbrHt: '1 Tim', chapterCount: 6 },
  { order: 55, nameFr: '2 Timothée', nameEn: '2 Timothy', nameHt: '2 Timote', abbrFr: '2 Ti', abbrEn: '2 Ti', abbrHt: '2 Tim', chapterCount: 4 },
  { order: 56, nameFr: 'Tite', nameEn: 'Titus', nameHt: 'Tit', abbrFr: 'Tit', abbrEn: 'Tit', abbrHt: 'Tit', chapterCount: 3 },
  { order: 57, nameFr: 'Philémon', nameEn: 'Philemon', nameHt: 'Filemon', abbrFr: 'Phm', abbrEn: 'Phm', abbrHt: 'Flm', chapterCount: 1 },
  { order: 58, nameFr: 'Hébreux', nameEn: 'Hebrews', nameHt: 'Ebre', abbrFr: 'He', abbrEn: 'Heb', abbrHt: 'Ebr', chapterCount: 13 },
  { order: 59, nameFr: 'Jacques', nameEn: 'James', nameHt: 'Jak', abbrFr: 'Jc', abbrEn: 'Jas', abbrHt: 'Jak', chapterCount: 5 },
  { order: 60, nameFr: '1 Pierre', nameEn: '1 Peter', nameHt: '1 Pyè', abbrFr: '1 P', abbrEn: '1 Pe', abbrHt: '1 Pyè', chapterCount: 5 },
  { order: 61, nameFr: '2 Pierre', nameEn: '2 Peter', nameHt: '2 Pyè', abbrFr: '2 P', abbrEn: '2 Pe', abbrHt: '2 Pyè', chapterCount: 3 },
  { order: 62, nameFr: '1 Jean', nameEn: '1 John', nameHt: '1 Jan', abbrFr: '1 Jn', abbrEn: '1 Jn', abbrHt: '1 Jan', chapterCount: 5 },
  { order: 63, nameFr: '2 Jean', nameEn: '2 John', nameHt: '2 Jan', abbrFr: '2 Jn', abbrEn: '2 Jn', abbrHt: '2 Jan', chapterCount: 1 },
  { order: 64, nameFr: '3 Jean', nameEn: '3 John', nameHt: '3 Jan', abbrFr: '3 Jn', abbrEn: '3 Jn', abbrHt: '3 Jan', chapterCount: 1 },
  { order: 65, nameFr: 'Jude', nameEn: 'Jude', nameHt: 'Jid', abbrFr: 'Jd', abbrEn: 'Jud', abbrHt: 'Jid', chapterCount: 1 },
  { order: 66, nameFr: 'Apocalypse', nameEn: 'Revelation', nameHt: 'Revelasyon', abbrFr: 'Ap', abbrEn: 'Re', abbrHt: 'Rev', chapterCount: 22 },
]

export function getBookByOrder(order: number): CanonicalBook | undefined {
  return CANONICAL_BOOKS.find((book) => book.order === order)
}

export function formatReference(
  book: Pick<CanonicalBook, 'nameFr' | 'abbrFr'>,
  chapter: number,
  verseStart: number,
  verseEnd?: number,
): string {
  const range =
    verseEnd && verseEnd !== verseStart ? `${verseStart}-${verseEnd}` : `${verseStart}`
  return `${book.nameFr} ${chapter}:${range}`
}

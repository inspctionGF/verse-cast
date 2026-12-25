import { basename } from 'node:path'
import { CANONICAL_BOOKS } from '@verse-cast/shared'
import { asArray, asNumber, asRecord, asString, parseVpcJson, type VpcValue } from './json.js'
import { readVpcArchive } from './archive.js'

export interface VpcBibleVerse {
  number: number
  text: string
}

export interface VpcBibleChapter {
  number: number
  verses: VpcBibleVerse[]
}

export interface VpcBibleBook {
  order: number
  chapterCount: number
  chapters: VpcBibleChapter[]
}

export interface VpcBible {
  code: string
  name: string
  language: string
  copyright?: string
  sourceGuid?: string
  books: VpcBibleBook[]
  verseCount: number
}

const clean = (value: string | undefined): string | undefined => value?.replace(/\s+/g, ' ').trim() || undefined
const cleanText = (value: string | undefined): string =>
  (value ?? '').replace(/\r\n?/g, '\n').replace(/[\u200b-\u200d\ufeff]/g, '').trim()

const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const BOOK_ALIASES = new Map<string, number>()
for (const book of CANONICAL_BOOKS) {
  for (const alias of [book.nameFr, book.nameEn, book.nameHt, book.abbrFr, book.abbrEn, book.abbrHt]) {
    BOOK_ALIASES.set(fold(alias), book.order)
  }
}
for (const [alias, order] of [
  ['gen', 1],
  ['ex', 2],
  ['lev', 3],
  ['lv', 3],
  ['nb', 4],
  ['nonb', 4],
  ['deut', 5],
  ['dt', 5],
  ['jos', 6],
  ['jug', 7],
  ['jij', 7],
  ['rt', 8],
  ['rit', 8],
  ['1 sam', 9],
  ['1 samuel', 9],
  ['2 sam', 10],
  ['2 samuel', 10],
  ['1 r', 11],
  ['2 r', 12],
  ['1 ch', 13],
  ['2 ch', 14],
  ['esd', 15],
  ['ne', 16],
  ['est', 17],
  ['job', 18],
  ['psaume', 19],
  ['psaumes', 19],
  ['ps', 19],
  ['pr', 20],
  ['ec', 21],
  ['cantique', 22],
  ['cantiques', 22],
  ['ct', 22],
  ['es', 23],
  ['esaie', 23],
  ['isaie', 23],
  ['jr', 24],
  ['lm', 25],
  ['ez', 26],
  ['ezechiel', 26],
  ['ezekiel', 26],
  ['dn', 27],
  ['os', 28],
  ['jl', 29],
  ['am', 30],
  ['ab', 31],
  ['jon', 32],
  ['mi', 33],
  ['na', 34],
  ['ha', 35],
  ['so', 36],
  ['ag', 37],
  ['za', 38],
  ['ml', 39],
  ['mt', 40],
  ['matthieu', 40],
  ['saint matthieu', 40],
  ['mc', 41],
  ['mr', 41],
  ['lc', 42],
  ['jn', 43],
  ['ac', 44],
  ['rm', 45],
  ['1 co', 46],
  ['2 co', 47],
  ['ga', 48],
  ['ep', 49],
  ['ph', 50],
  ['col', 51],
  ['1 th', 52],
  ['2 th', 53],
  ['1 ti', 54],
  ['1 tm', 54],
  ['2 ti', 55],
  ['2 tm', 55],
  ['tt', 56],
  ['phm', 57],
  ['he', 58],
  ['jc', 59],
  ['1 p', 60],
  ['2 p', 61],
  ['1 jn', 62],
  ['2 jn', 63],
  ['3 jn', 64],
  ['jd', 65],
  ['ap', 66],
  ['apoc', 66],
  ['revelation', 66],
  ['revelasyon', 66],
] as const) {
  BOOK_ALIASES.set(fold(alias), order)
}

function resolveBookOrder(book: Record<string, VpcValue>, fallback: number, used: Set<number>): number | null {
  const id = asNumber(book.ID)
  if (id !== undefined) {
    const order = Math.trunc(id) + 1
    if (order >= 1 && order <= 66 && !used.has(order)) return order
  }
  for (const value of [book.Text, book.Abbreviation]) {
    const name = asString(value)
    if (!name) continue
    const order = BOOK_ALIASES.get(fold(name))
    if (order && !used.has(order)) return order
  }
  if (fallback >= 1 && fallback <= 66 && !used.has(fallback)) return fallback
  return null
}

export function sanitizeTranslationCode(raw: string | undefined, filename: string): string {
  const source = clean(raw) ?? basename(filename).replace(/\.[^.]+$/, '').replace(/\([^)]*\)/g, ' ')
  const compact = source.replace(/[^\p{L}\p{N}]+/gu, '').slice(0, 12)
  return compact || 'BIBLE'
}

function inferLanguage(root: Record<string, VpcValue>, filename: string, name: string): string {
  const declared = clean(asString(root.Language))
  if (declared) return declared
  const haystack = [
    asString(root.LanguageName),
    asString(root.LanguageLocalName),
    asString(root.Text),
    asString(root.InternationalTitle),
    name,
    filename,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  if (/creole|créole|kreyòl|kreyol|haitian|haïtien|ayisyen/.test(haystack)) return 'ht'
  if (/english|anglais/.test(haystack)) return 'en'
  if (/spanish|español|espagnol/.test(haystack)) return 'es'
  if (/portugu/.test(haystack)) return 'pt'
  return 'fr'
}

function translationName(root: Record<string, VpcValue>, code: string, filename: string): string {
  const title = clean(asString(root.Text))
  const abbreviation = clean(asString(root.Abbreviation))
  const fallback = clean(asString(root.Description)) ?? clean(asString(root.InternationalTitle)) ?? clean(asString(root.Text))
  const chosen = title && (!abbreviation || fold(title) !== fold(abbreviation) || title.length > abbreviation.length + 2) ? title : fallback
  return chosen ?? title ?? basename(filename).replace(/\.[^.]+$/, '')
}

export function parseVpcBible(filename: string, buffer: Buffer): VpcBible {
  const root = asRecord(parseVpcJson(readVpcArchive(buffer)))
  if (!root) throw new Error('Ce fichier ne contient pas une Bible lisible.')
  const testaments = asArray(root.Testaments)
  const rawBooks = testaments.flatMap((rawTestament) => asArray(asRecord(rawTestament)?.Books))
  if (rawBooks.length === 0) throw new Error('Cette Bible ne contient aucun livre.')

  const code = sanitizeTranslationCode(asString(root.Abbreviation), filename)
  const name = translationName(root, code, filename)
  const language = inferLanguage(root, filename, name)
  const books: VpcBibleBook[] = []
  const usedOrders = new Set<number>()
  let verseCount = 0
  let fallbackOrder = 0

  for (const rawBook of rawBooks) {
    const book = asRecord(rawBook)
    if (!book) continue
    fallbackOrder += 1
    const order = resolveBookOrder(book, fallbackOrder, usedOrders)
    if (!order) continue
    usedOrders.add(order)

    const chapters: VpcBibleChapter[] = []
    let previousChapter = 0
    for (const rawChapter of asArray(book.Chapters)) {
      const chapter = asRecord(rawChapter)
      if (!chapter) continue
      const id = asNumber(chapter.ID)
      const number = id !== undefined ? Math.trunc(id) : previousChapter + 1
      previousChapter = number
      if (number < 1) continue
      // Quelques Bibles rangent les versets dans le désordre, voire en double
      // (Zacharie 4 en Français courant) : on regroupe par numéro et on remet dans l'ordre.
      const byNumber = new Map<number, string[]>()
      let previousVerse = 0
      for (const rawVerse of asArray(chapter.Verses)) {
        const verse = asRecord(rawVerse)
        if (!verse) continue
        const verseId = asNumber(verse.ID)
        const verseNumber = verseId !== undefined ? Math.trunc(verseId) : previousVerse + 1
        previousVerse = verseNumber
        if (verseNumber < 1) continue
        const text = cleanText(asString(verse.Text))
        if (!text) continue
        const parts = byNumber.get(verseNumber)
        if (parts) parts.push(text)
        else byNumber.set(verseNumber, [text])
      }
      const verses: VpcBibleVerse[] = [...byNumber.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([number, parts]) => ({ number, text: parts.join('\n') }))
      if (verses.length > 0) {
        chapters.push({ number, verses })
        verseCount += verses.length
      }
    }
    if (chapters.length === 0) continue
    chapters.sort((a, b) => a.number - b.number)
    const chapterCount = Math.max(chapters[chapters.length - 1]!.number, chapters.length)
    books.push({ order, chapterCount, chapters })
  }

  if (books.length === 0 || verseCount === 0) throw new Error('Cette Bible ne contient aucun verset lisible.')
  books.sort((a, b) => a.order - b.order)
  return {
    code,
    name,
    language,
    copyright: asString(root.Copyright)?.trim() || asString(root.Publisher)?.trim() || undefined,
    sourceGuid: clean(asString(root.Guid)),
    books,
    verseCount,
  }
}

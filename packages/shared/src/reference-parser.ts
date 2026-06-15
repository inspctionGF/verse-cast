import { CANONICAL_BOOKS } from './books.js'
import type { ParsedReference } from './types.js'

const REFERENCE_PATTERN =
  /^((?:\d\s*)?[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ.\s'-]{0,30}?)\s+(\d+)\s*:\s*(\d+)(?:\s*-\s*(\d+))?$/i

interface BookAlias {
  order: number
  aliases: string[]
}

function normalizeAlias(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const BOOK_ALIASES: BookAlias[] = CANONICAL_BOOKS.map((book) => ({
  order: book.order,
  aliases: [
    book.abbrFr,
    book.abbrEn,
    book.abbrHt,
    book.nameFr,
    book.nameEn,
    book.nameHt,
  ].map(normalizeAlias),
}))

function findBookOrder(normalizedBook: string): number | null {
  let bestOrder: number | null = null
  let bestLength = 0

  for (const entry of BOOK_ALIASES) {
    for (const alias of entry.aliases) {
      if (!alias) continue
      const isMatch =
        normalizedBook === alias || normalizedBook.startsWith(`${alias} `)
      if (isMatch && alias.length > bestLength) {
        bestOrder = entry.order
        bestLength = alias.length
      }
    }
  }

  return bestOrder
}

export function parseReference(input: string): ParsedReference | null {
  const trimmed = input.trim()
  if (!trimmed) return null

  const match = trimmed.match(REFERENCE_PATTERN)
  if (!match) return null

  const [, bookPart, chapterRaw, verseStartRaw, verseEndRaw] = match
  const chapter = Number(chapterRaw)
  const verseStart = Number(verseStartRaw)
  const verseEnd = verseEndRaw ? Number(verseEndRaw) : verseStart

  if (
    !Number.isFinite(chapter) ||
    !Number.isFinite(verseStart) ||
    !Number.isFinite(verseEnd) ||
    chapter < 1 ||
    verseStart < 1 ||
    verseEnd < verseStart
  ) {
    return null
  }

  const normalizedBook = normalizeAlias(bookPart)
  const bookOrder = findBookOrder(normalizedBook)
  if (!bookOrder) return null

  const book = CANONICAL_BOOKS.find((item) => item.order === bookOrder)
  if (!book) return null

  if (chapter > book.chapterCount) return null

  return {
    bookOrder,
    chapter,
    verseStart,
    verseEnd,
  }
}

export function suggestBooks(query: string, limit = 8): typeof CANONICAL_BOOKS {
  const normalized = normalizeAlias(query)
  if (!normalized) return CANONICAL_BOOKS.slice(0, limit)

  return CANONICAL_BOOKS.filter((book) => {
    const candidates = [book.abbrFr, book.abbrEn, book.abbrHt, book.nameFr, book.nameEn, book.nameHt]
    return candidates.some((candidate) => normalizeAlias(candidate).startsWith(normalized))
  }).slice(0, limit)
}

export function looksLikeReference(input: string): boolean {
  return REFERENCE_PATTERN.test(input.trim())
}

import { basename } from 'node:path'
import type { BibleImportResult } from '@verse-cast/shared'
import { parseVpcBible } from '../vpc/bible.js'
import { listTranslations } from '../db.js'
import {
  findExtraTranslationByCode,
  findExtraTranslationBySource,
  removeExtraTranslation,
  saveImportedBible,
} from './extra.js'

function baseCodes(): Set<string> {
  return new Set(listTranslations().filter((translation) => !translation.imported).map((translation) => translation.code))
}

function uniqueExtraCode(code: string, base: Set<string>): string {
  if (!base.has(code) && !findExtraTranslationByCode(code)) return code
  for (let suffix = 2; suffix < 100; suffix += 1) {
    const candidate = `${code}${suffix}`.slice(0, 12)
    if (!base.has(candidate) && !findExtraTranslationByCode(candidate)) return candidate
  }
  return `${code.slice(0, 10)}X`
}

export function importBibleFile(filename: string, bytes: Buffer): BibleImportResult {
  let bible
  try {
    bible = parseVpcBible(filename, bytes)
  } catch (error) {
    return { filename, status: 'error', message: error instanceof Error ? error.message : 'Fichier illisible.' }
  }
  try {
    const base = baseCodes()
    const previous = findExtraTranslationBySource(filename, bible.sourceGuid)
    let code = bible.code
    if (!previous) {
      if (base.has(code)) {
        return {
          filename,
          code,
          name: bible.name,
          language: bible.language,
          status: 'exists',
          books: bible.books.length,
          verses: bible.verseCount,
          message: 'Cette traduction est déjà présente dans VerseCast.',
        }
      }
      code = uniqueExtraCode(code, base)
    }
    const saved = saveImportedBible(bible, code, filename)
    return {
      filename,
      code: saved.code,
      name: saved.name,
      language: saved.language,
      status: saved.status,
      books: saved.books,
      verses: saved.verses,
    }
  } catch (error) {
    return { filename, status: 'error', message: error instanceof Error ? error.message : 'Import impossible.' }
  }
}

export function importBibleUpload(filename: string, bytes: Buffer): BibleImportResult {
  return importBibleFile(basename(filename), bytes)
}

export function removeImportedBible(code: string): boolean {
  return removeExtraTranslation(code)
}

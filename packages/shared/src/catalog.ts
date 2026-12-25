import type { BibleImportResult } from './bible-import.js'
import type { SongbookImportResult } from './songbooks.js'

/** Entrée du manifeste `index.json` du catalogue en ligne. */
export interface CatalogSongbook {
  id: string
  name: string
  abbreviation?: string
  language?: string
  songs: number
  size: number
  /** Chemin relatif du fichier depuis le dossier du catalogue. */
  file: string
  /** Nom d'origine du fichier, gardé pour l'affichage et les doublons. */
  filename: string
}

export interface CatalogBible {
  id: string
  code: string
  name: string
  language: string
  books: number
  verses: number
  size: number
  file: string
  filename: string
}

export interface CatalogManifest {
  version: 1
  updatedAt?: string
  songbooks: CatalogSongbook[]
  bibles: CatalogBible[]
}

export interface CatalogSongbookItem extends CatalogSongbook {
  installed: boolean
}

export interface CatalogBibleItem extends CatalogBible {
  installed: boolean
}

export interface CatalogResponse {
  configured: boolean
  url: string | null
  updatedAt?: string
  songbooks: CatalogSongbookItem[]
  bibles: CatalogBibleItem[]
  error?: string
}

export interface CatalogImportRequest {
  songbooks?: string[]
  bibles?: string[]
}

export interface CatalogImportResponse {
  songbooks: SongbookImportResult[]
  bibles: BibleImportResult[]
}

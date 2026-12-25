import type { SongSummary } from './song-types.js'

export type SongbookSource = 'local' | 'catalog'

/** Recueil de chants : bibliothèque personnelle ou recueil repris du catalogue en ligne. */
export interface Songbook {
  id: string
  name: string
  abbreviation?: string
  description?: string
  language?: string
  source: SongbookSource
  sourceGuid?: string
  sourceFile?: string
  songCount: number
  createdAt: string
  updatedAt: string
}

export interface SongbookInput {
  name: string
  abbreviation?: string
  description?: string
  language?: string
}

export interface SongbookDetail {
  songbook: Songbook
  songs: SongSummary[]
}

export interface SongbookImportResult {
  filename: string
  songbookId?: string
  songbookName?: string
  songbookCreated?: boolean
  /** Chants nouveaux ajoutés à la bibliothèque. */
  imported: number
  /** Chants déjà présents dans la bibliothèque, rattachés au recueil. */
  linked: number
  /** Chants déjà rattachés à ce recueil. */
  alreadyPresent: number
  error?: string
}

export interface SongbookImportResponse {
  results: SongbookImportResult[]
}

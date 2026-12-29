/** Dossier de sauvegarde VerseCast : un manifeste et un sous-dossier par catégorie. */
export const BACKUP_FORMAT = 'versecast-sauvegarde'
export const BACKUP_VERSION = 1

export const BACKUP_CATEGORIES = ['songs', 'bibles', 'media', 'services', 'settings'] as const
export type BackupCategory = (typeof BACKUP_CATEGORIES)[number]

/** `keep` garde les fichiers déjà dans le dossier ; `clean` vide le dossier de la catégorie avant de copier. */
export type BackupCopyMode = 'keep' | 'clean'

export interface BackupCategorySummary {
  id: BackupCategory
  /** Chants, traductions, médias, services ou thèmes personnalisés. */
  count: number
  files: number
  bytes: number
}

export interface BackupSourceCategory extends BackupCategorySummary {
  /** Faux quand il n'y a rien à sauvegarder pour cette catégorie. */
  exists: boolean
}

export interface BackupManifest {
  format: typeof BACKUP_FORMAT
  version: number
  createdAt: string
  categories: BackupCategorySummary[]
}

export interface BackupFolderInfo {
  path: string
  exists: boolean
  manifest: BackupManifest | null
  /** Ce qui empêche d'écrire ou de restaurer dans ce dossier. */
  problem: string | null
}

export interface BackupStatusResponse {
  source: BackupSourceCategory[]
  suggestedFolder: string
  folder: BackupFolderInfo | null
}

export interface BackupRequest {
  folder: string
  categories: Partial<Record<BackupCategory, BackupCopyMode>>
}

export interface BackupResponse {
  ok: true
  folder: string
  manifest: BackupManifest
}

export interface RestoreRequest {
  folder: string
  categories: BackupCategory[]
}

export interface RestoreResponse {
  ok: true
  restored: BackupCategory[]
  /** Copie des données remplacées, dans le dossier de sauvegarde. */
  safetyFolder: string
}

import type { ServiceAgenda } from './agenda-types.js'
import type { Song } from './song-types.js'
import type { ThemePreset } from './themes.js'
import type { MediaCredit } from './types.js'

/** Fichier de service : une archive avec l'agenda, ses chants, et les thèmes et médias des sorties. */
export const SERVICE_FILE_FORMAT = 'versecast-service' as const
export const SERVICE_FILE_VERSION = 1
export const SERVICE_FILE_EXTENSION = 'vsct'

export interface ServiceFileMedia {
  /** Nom de l'entrée dans l'archive. */
  file: string
  /** Adresse sur le poste d'origine, remplacée à l'ouverture. */
  url: string
  name: string
  credit?: MediaCredit
}

export interface ServiceFileManifest {
  format: typeof SERVICE_FILE_FORMAT
  version: number
  agenda: ServiceAgenda
  songs: Song[]
  themes: ThemePreset[]
  media: ServiceFileMedia[]
}

/** Ce qu'un fichier va ajouter, montré avant d'écrire quoi que ce soit. */
export interface ServiceFilePreview {
  /** Désigne le fichier en attente sur le serveur. */
  token: string
  name: string
  description?: string
  itemCount: number
  newSongs: number
  /** Chants déjà ici avec d'autres paroles : la version locale est gardée. */
  differentSongs: string[]
  /** Chants cités, absents du fichier et de ce poste. */
  missingSongs: string[]
  newThemes: string[]
  mediaCount: number
  mediaBytes: number
  /** Traductions citées qui ne sont pas installées ici. */
  missingTranslations: string[]
  /** Agenda local que « Remplacer » écraserait. */
  existing: { id: string; name: string; itemCount: number; updatedAt: string } | null
}

export type ServiceOpenMode = 'copy' | 'replace'

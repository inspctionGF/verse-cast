import type { LineTiming } from './song-timing.js'

/** Désigne une diapositive d'un chant de la bibliothèque. */
export interface SongCue {
  id: string
  slide: number
}

export interface SongInput {
  title: string
  author?: string
  copyright?: string
  ccli?: string
  /** Paroles source : sections entre crochets, diapositives séparées par une ligne vide. */
  lyrics: string
  /** Ordre de passage des sections ; vide = ordre d'écriture. */
  arrangement: string[]
  /** Découpe les blocs trop longs ; 0 = jamais. */
  linesPerSlide: number
  /** Minutage venu d'un fichier LRC, pour le défilement automatique. */
  timings?: LineTiming[]
}

export interface Song extends SongInput {
  id: string
  createdAt: string
  updatedAt: string
  /** Recueils auxquels le chant appartient ; renseigné à la lecture d'un chant. */
  songbookIds?: string[]
}

/** Place d'un chant dans un recueil. */
export interface SongbookEntry {
  name: string
  abbreviation?: string
  number?: number
}

export interface SongSummary {
  id: string
  title: string
  author?: string
  excerpt: string
  /** Numéro dans le recueil consulté ; absent pour la bibliothèque entière. */
  number?: number
  /** Recueils où se trouve le chant, avec son numéro ; présent dans une recherche. */
  books?: string
  /** Nombre de cultes où le chant a été projeté. */
  uses: number
  lastUsedAt?: number
}

export interface SongUsage {
  id: string
  title: string
  author?: string
  copyright?: string
  ccli?: string
  uses: number
  lastUsedAt: number
}

export interface SongSlide {
  /** Nom affiché à l'opérateur, unique dans une section : « Couplet 1 (2/3) ». */
  label: string
  text: string
  translation?: string
}

/** Contenu figé au moment de l'envoi : modifier ou supprimer le chant ne touche pas l'antenne. */
/** Crédits prêts à afficher, avec la place de la diapositive dans le chant. */
export interface SongCredits {
  /** Recueils du chant, du premier rangement au dernier. */
  songbooks?: SongbookEntry[]
  copyright?: string
  text: string
  first: boolean
  last: boolean
  author?: string
  ccli?: string
  /** Licence CCLI de l'église. */
  license?: string
  /** Partie du chant : « Refrain ». */
  section?: string
  total?: number
}

/** Bloc complet d'où vient la diapositive : chaque sortie le découpe selon son nombre de lignes. */
export interface SongPassage {
  lines: Array<{ text: string; translation: string[] }>
  /** Première ligne de la diapositive dans le bloc. */
  from: number
  /** Place du bloc dans le chant, reprises comprises. */
  block: number
  lastBlock: boolean
  /** Découpage propre au chant. */
  limit: number
  nextLines?: SongPassage['lines']
}

/** Lignes de l'étape en cours dans un écran plus long qu'elle : une autre sortie avance plus vite. */
export interface SongStep {
  /** Première ligne active, depuis 0. */
  line: number
  count: number
}

export interface SongProgram {
  passage?: SongPassage
  /** Paroles de la diapositive suivante, pour les musiciens et l'orateur. */
  next?: string
  credits?: SongCredits
  cue: SongCue
  title: string
  text: string
  translation?: string
}

export const DEFAULT_LINES_PER_SLIDE = 4
export const MAX_LINES_PER_SLIDE = 12

export function songCuesMatch(a: SongCue | undefined, b: SongCue | undefined): boolean {
  return Boolean(a && b && a.id === b.id && a.slide === b.slide)
}

export function songCueReference(title: string, slide: SongSlide, index: number): string {
  return index === 0 ? title : `${title} · ${slide.label}`
}

import type { DisplayTransition } from './types.js'

/** Commandes acceptées par le serveur : clicker, MIDI, OSC et défilement passent tous par là. */
export type ControlCommand =
  | { type: 'next'; transition?: DisplayTransition }
  | { type: 'previous' | 'black' | 'clear' | 'rundown' | 'autoplay' | 'timer-toggle' | 'timer-stop' | 'timer-step' }
  /** Diapositive du chant à l'antenne, à partir de 1. */
  | { type: 'slide'; value: number }
  | { type: 'section'; value: SongSectionId }
  | { type: 'timer-add'; value: number }

export type SongSectionId = 'refrain' | 'couplet' | 'pont' | 'prerefrain' | 'intro' | 'final'

/** `key` : lettre à presser avec Maj. */
export const SONG_SECTIONS: ReadonlyArray<{ id: SongSectionId; label: string; key: string; pattern: RegExp }> = [
  { id: 'refrain', label: 'Refrain', key: 'r', pattern: /^(\d+ ?)?(refrain|chorus|choeur|refren|ke\b)/ },
  { id: 'couplet', label: 'Couplet', key: 'c', pattern: /^(\d+ ?)?(couplet|verset|strophe|verse|koupl)/ },
  { id: 'pont', label: 'Pont', key: 'p', pattern: /^(\d+ ?)?(pont?\b|bridge)/ },
  { id: 'prerefrain', label: 'Pré-refrain', key: 'a', pattern: /^pre[- ]?(refrain|chorus)/ },
  { id: 'intro', label: 'Intro', key: 'i', pattern: /^intro/ },
  { id: 'final', label: 'Final', key: 'f', pattern: /^(final|outro|coda|ending|tag)/ },
]

const PART = / \((\d+)\/\d+\)$/

/** Prochain début de cette partie après `from`, en reprenant au début du chant ; -1 si elle n'existe pas. */
export function findSectionSlide(labels: string[], section: SongSectionId, from: number): number {
  const { pattern } = SONG_SECTIONS.find((item) => item.id === section)!
  const isStart = (label: string) => {
    const part = PART.exec(label)
    const name = label
      .replace(PART, '')
      .replace(/œ/gi, 'oe')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
    return (!part || part[1] === '1') && pattern.test(name)
  }
  for (let step = 1; step <= labels.length; step += 1) {
    const index = (from + step + labels.length) % labels.length
    if (isStart(labels[index]!)) return index
  }
  return -1
}

export interface AutoplayState {
  songId: string
  title: string
  /** `timed` : temps du fichier LRC ; `interval` : durée fixe. */
  mode: 'timed' | 'interval'
  seconds: number
  loop: boolean
  /** Prochain changement ; `null` pendant l'écran noir. */
  nextAt: number | null
  serverNow: number
}

/** Chant proposé depuis un téléphone, en attente de la régie. */
export interface SongProposal {
  id: string
  title: string
  lyrics: string
  from: string
  createdAt: number
}

export interface ObsConnection {
  host: string
  port: number
  password: string
}

export interface ObsScenes {
  scenes: string[]
  current: string
  width: number
  height: number
}

/** Placement de la source dans l'image d'OBS. */
export type ObsFit = 'contain' | 'stretch' | 'none'

export interface OscSettings {
  enabled: boolean
  port: number
  /** Faux : seulement les logiciels de cet ordinateur. */
  lan: boolean
  /** Messages acceptés par seconde et par appareil ; le reste est ignoré. */
  perSecond: number
  /** Renvoie l'état de l'antenne aux appareils qui ont envoyé une commande. */
  feedback: boolean
  feedbackPort: number
}

export interface OscStatus extends OscSettings {
  error: string | null
  /** Dernière adresse reçue, pour vérifier le branchement. */
  lastAddress: string | null
}

export const DEFAULT_OSC: OscSettings = { enabled: false, port: 8765, lan: true, perSecond: 60, feedback: false, feedbackPort: 8766 }

/** Messages envoyés aux consoles quand le retour d'état est activé. */
export const OSC_FEEDBACK: ReadonlyArray<{ address: string; label: string }> = [
  { address: '/versecast/etat/reference', label: 'Référence ou diapositive à l’antenne (texte)' },
  { address: '/versecast/etat/noir', label: 'Écran noir (1 ou 0)' },
]

export const OSC_ADDRESSES: ReadonlyArray<{ address: string; label: string }> = [
  { address: '/versecast/suivant', label: 'Diapositive ou élément suivant' },
  { address: '/versecast/precedent', label: 'Diapositive précédente' },
  { address: '/versecast/deroule', label: 'Élément suivant du déroulé' },
  { address: '/versecast/diapositive', label: 'Aller à une diapositive (nombre)' },
  { address: '/versecast/partie', label: 'Aller à une partie (texte) : refrain, couplet, pont, prerefrain, intro, final' },
  { address: '/versecast/noir', label: 'Écran noir, puis retour' },
  { address: '/versecast/vider', label: 'Vider les écrans' },
  { address: '/versecast/defilement', label: 'Démarrer ou arrêter le défilement' },
  { address: '/versecast/minuteur/pause', label: 'Pause du minuteur, puis reprise' },
  { address: '/versecast/minuteur/arret', label: 'Arrêter le minuteur' },
  { address: '/versecast/minuteur/etape', label: 'Étape suivante du programme' },
  { address: '/versecast/minuteur/ajouter', label: 'Ajouter des minutes (nombre, négatif possible)' },
]

/** Contrôle du contenu avant le culte ; le reste se vérifie depuis la régie. */
export interface ReadinessReport {
  missingItems: string[]
  missingMedia: string[]
  freeMegabytes: number | null
  port: number
}

export type JournalSource = 'regie' | 'telephone' | 'osc'

export interface JournalEntry {
  at: number
  source: JournalSource
  action: string
  detail?: string
}

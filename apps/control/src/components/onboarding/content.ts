import type { StudioView } from '../../contexts/StudioLayoutContext'
import type { NavigatorTab } from '../regie/Navigator'
import type { Side } from './placement'
import announcements from './announcements.json' with { type: 'json' }
import tour from './tour.json' with { type: 'json' }

export interface TourStep {
  /** Sélecteur CSS de l'élément mis en lumière. */
  target: string
  /** Panneau à afficher d'abord, quand il peut être replié ou dans un onglet. */
  view?: StudioView
  /** Onglet du navigateur à montrer. */
  tab?: NavigatorTab
  placement: Side
  title: string
  description: string
  desktopOnly?: boolean
}

export interface TourChapter {
  /** Celui de l'espace qu'il présente : le bouton Aide y ouvre la visite. */
  id: string
  label: string
  path: string
  steps: TourStep[]
}

export interface Announcement {
  id: string
  badge: string
  title: string
  description: string
  image?: { src: string; alt: string }
  /** `command` : identifiant d'une commande de la palette (`commands` dans `ControlPage`). */
  action: { label: string; command: string }
  desktopOnly?: boolean
}

/** Changer `id` représente la visite à tout le monde. */
export const TOUR = tour as { id: string; chapters: TourChapter[] }
export const ANNOUNCEMENTS = announcements as Announcement[]

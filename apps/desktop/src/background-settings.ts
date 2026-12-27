import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

export interface BackgroundSettings {
  /** La croix garde VerseCast en arrière-plan au lieu de proposer de quitter. */
  closeToTray: boolean
  /** Ouvert par le système : pas de fenêtre, seulement l'icône. */
  startHidden: boolean
  /** Dessin par le processeur, pour une carte graphique qui pose problème. Pris en compte au lancement. */
  softwareRendering: boolean
}

/** Ajouté à la commande de lancement automatique, pour la distinguer d'un double-clic. */
export const AUTO_START_FLAG = '--demarrage-auto'

const DEFAULTS: BackgroundSettings = { closeToTray: false, startHidden: true, softwareRendering: false }

export function readBackgroundSettings(path: string): BackgroundSettings {
  try {
    const raw = JSON.parse(readFileSync(path, 'utf8')) as Partial<Record<keyof BackgroundSettings, unknown>> | null
    return {
      closeToTray: typeof raw?.closeToTray === 'boolean' ? raw.closeToTray : DEFAULTS.closeToTray,
      startHidden: typeof raw?.startHidden === 'boolean' ? raw.startHidden : DEFAULTS.startHidden,
      softwareRendering: typeof raw?.softwareRendering === 'boolean' ? raw.softwareRendering : DEFAULTS.softwareRendering,
    }
  } catch {
    return { ...DEFAULTS }
  }
}

export function writeBackgroundSettings(path: string, settings: BackgroundSettings): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, JSON.stringify(settings, null, 2), 'utf8')
}

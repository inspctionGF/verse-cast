import { stageRole, type StageConfig } from './stage-types.js'

/** Écran d'accueil d'une sortie : ce que le serveur en décide, sans son dessin. */
export interface WelcomeScreen {
  /** Nom de la sortie, pour la reconnaître pendant l'installation. */
  name: string
  /** Heure affichée : l'équipe sur scène en a besoin avant le culte. */
  clock?: boolean
}

export const WELCOME_FADE_MS = 400

/** `always` : dès que la sortie est vide ; `start` : seulement avant le premier contenu. */
export type WelcomeMode = 'start' | 'always' | 'never'

/**
 * Sans choix de l'opérateur, une sortie vide montre l'accueil. Une sortie transparente ne le montre qu'au
 * démarrage : ensuite, il couvrirait la caméra après chaque verset. L'horloge, elle, n'est jamais vide.
 */
export const welcomeMode = (stage: StageConfig, transparent = stage.output.transparent): WelcomeMode =>
  stage.screen?.welcome ?? (transparent || stageRole(stage).id === 'horloge' ? 'start' : 'always')

/** Configuration publique du module compagnon téléphone. */
export interface CompanionStatus {
  enabled: boolean
  /** Nombre de sessions actives côté serveur. */
  activeSessions: number
}

/** Réponse après activation ou régénération du code PIN. */
export interface CompanionSetupResult {
  ok: boolean
  enabled: boolean
  /** Code à 6 chiffres — affiché une seule fois à l'opérateur. */
  pin?: string
}

/** Réponse après authentification compagnon. */
export interface CompanionLoginResult {
  ok: boolean
  token: string
  expiresAt: string
}

/** Verset préparé côté compagnon (sans diffusion). */
export interface CompanionPreviewResult {
  reference: string
  verses: import('./types.js').VersePayload[]
  layout: 'single' | 'dual'
}

/** Item armé en prévisualisation avant envoi (TAKE). */
export interface CompanionPreviewItem {
  reference: string
  translation: string
  dual: boolean
  secondaryTranslation?: string
  song?: import('./song-types.js').SongCue
  card?: import('./slide-card.js').SlideCard
}

export const COMPANION_TOKEN_HEADER = 'x-companion-token'
export const COMPANION_SESSION_STORAGE_KEY = 'verse-cast-companion-token'

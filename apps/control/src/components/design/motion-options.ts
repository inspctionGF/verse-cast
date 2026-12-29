import { MOTION_PROFILES, type TrackProperty } from '@verse-cast/shared'

/** Choix proposés quand on anime un objet : une position ou une taille va par deux. */
export const ANIMATED: ReadonlyArray<{ label: string; properties: TrackProperty[] }> = [
  { label: 'Position', properties: ['x', 'y'] },
  { label: 'Taille', properties: ['width', 'height'] },
  { label: 'Échelle', properties: ['scale'] },
  { label: 'Rotation', properties: ['rotation'] },
  { label: 'Opacité', properties: ['opacity'] },
  { label: 'Couleur', properties: ['color'] },
  { label: 'Arrondi', properties: ['radius'] },
  { label: 'Volet', properties: ['reveal'] },
  { label: 'Flou', properties: ['blur'] },
]

export const PROFILE_OPTIONS = MOTION_PROFILES.map(({ id, label }) => ({ value: id, label }))
export const DIRECTION_OPTIONS = [
  { value: 'in', label: 'Entrée' },
  { value: 'change', label: 'Verset suivant' },
  { value: 'out', label: 'Sortie' },
] as const

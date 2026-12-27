/** Bords d'un objet qui s'effacent dans ce qui se trouve dessous. Toutes les valeurs vont de 0 à 1. */
export type EdgeFade =
  /** Longueur du fondu depuis chaque bord, en part de la largeur ou de la hauteur. */
  | { type: 'sides'; top: number; right: number; bottom: number; left: number }
  /** `clear` : part du centre qui reste entière. */
  | { type: 'oval'; clear: number }

export type EdgeFadeType = EdgeFade['type']
export const EDGE_SIDES = ['top', 'right', 'bottom', 'left'] as const

export const createEdgeFade = (type: EdgeFadeType): EdgeFade =>
  type === 'oval' ? { type, clear: 0.4 } : { type, top: 0.2, right: 0.2, bottom: 0.2, left: 0.2 }

/** Progression douce : un dégradé droit laisse voir une ligne là où il commence et finit. */
const EASED = [0, 0.25, 0.5, 0.75, 1].map((at) => ({ at, alpha: at * at * (3 - 2 * at) }))
const percent = (value: number) => `${Number((value * 100).toFixed(2))}%`

/** Couches CSS `mask-image`, à croiser entre elles ; `undefined` quand rien ne s'efface. */
export function edgeFadeCss(fade: EdgeFade | null | undefined): string | undefined {
  if (!fade) return undefined
  if (fade.type === 'oval') {
    const stops = [...EASED].reverse().map(({ at, alpha }) => `rgb(0 0 0 / ${alpha}) ${percent(1 - at * (1 - fade.clear))}`)
    return `radial-gradient(50% 50% at center, ${stops.join(', ')})`
  }
  // Une couche par bord : deux longs fondus opposés se croisent sans se gêner.
  const layers = EDGE_SIDES.filter((side) => fade[side] > 0).map((side) => {
    const opposite = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' }[side]
    return `linear-gradient(to ${opposite}, ${EASED.map(({ at, alpha }) => `rgb(0 0 0 / ${alpha}) ${percent(at * fade[side])}`).join(', ')})`
  })
  return layers.length > 0 ? layers.join(', ') : undefined
}

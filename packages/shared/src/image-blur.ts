/** Flous d'une image ou d'une vidéo de fond. Les longueurs sont en pixels de la page 1920 × 1080, les positions de 0 à 1. */

export interface BlurPin {
  x: number
  y: number
  amount: number
}

export type ImageBlur =
  /** Même flou partout. */
  | { type: 'gaussian'; amount: number }
  /** Traînée droite, comme un mouvement de caméra. */
  | { type: 'motion'; amount: number; angle: number }
  /** Chaque point fixe son flou ; entre les points, il varie sans rupture. */
  | { type: 'field'; pins: BlurPin[] }
  /** Bande nette, puis un flou qui augmente de chaque côté. */
  | { type: 'tilt'; amount: number; x: number; y: number; angle: number; band: number; feather: number }

export type ImageBlurType = ImageBlur['type']

export const MAX_BLUR_PINS = 6
export const MAX_BLUR = 120
export const MAX_MOTION_BLUR = 400

export function createImageBlur(type: ImageBlurType): ImageBlur {
  if (type === 'gaussian') return { type, amount: 16 }
  if (type === 'motion') return { type, amount: 80, angle: 0 }
  if (type === 'field') return { type, pins: [{ x: 0.25, y: 0.5, amount: 0 }, { x: 0.8, y: 0.5, amount: 32 }] }
  return { type, amount: 28, x: 0.5, y: 0.5, angle: 0, band: 240, feather: 260 }
}

/** Faux quand le réglage ne change rien à l'image : elle est alors dessinée telle quelle. */
export const hasImageBlur = (blur: ImageBlur | null | undefined): blur is ImageBlur =>
  Boolean(blur && (blur.type === 'field' ? blur.pins.some((pin) => pin.amount > 0) : blur.amount > 0))

/** Réglages d'une image ou d'une vidéo, sans toucher au fichier. 1 garde l'original ; de 0 à 2. */
export interface ImageAdjust {
  brightness: number
  contrast: number
  saturation: number
}

export const NEUTRAL_ADJUST: ImageAdjust = { brightness: 1, contrast: 1, saturation: 1 }

/** Valeur CSS `filter`, ou `undefined` quand rien ne change. */
export function imageAdjustCss(adjust: ImageAdjust | null | undefined): string | undefined {
  if (!adjust) return undefined
  const { brightness, contrast, saturation } = adjust
  if (brightness === 1 && contrast === 1 && saturation === 1) return undefined
  return `brightness(${brightness}) contrast(${contrast}) saturate(${saturation})`
}

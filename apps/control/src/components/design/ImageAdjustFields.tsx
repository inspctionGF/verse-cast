import { RotateCcw } from 'lucide-react'
import { imageAdjustCss, NEUTRAL_ADJUST, type ImageAdjust } from '@verse-cast/shared'
import { SliderField } from './fields'

const ADJUSTMENTS: Array<{ field: keyof ImageAdjust; label: string }> = [
  { field: 'brightness', label: 'Luminosité' },
  { field: 'contrast', label: 'Contraste' },
  { field: 'saturation', label: 'Saturation' },
]

/** Luminosité, contraste et saturation d'une image ou d'une vidéo ; le fichier ne change pas. */
export function ImageAdjustFields({ adjust, onChange }: { adjust: ImageAdjust | null | undefined; onChange: (adjust: ImageAdjust | null, burst?: string) => void }) {
  const current = adjust ?? NEUTRAL_ADJUST
  return (
    <>
      {ADJUSTMENTS.map(({ field, label }) => (
        <SliderField key={field} label={label} value={current[field]} min={0} max={2} step={0.05} unit="%" onChange={(value) => onChange({ ...current, [field]: value }, field)} />
      ))}
      {imageAdjustCss(adjust) ? (
        <button type="button" className="rg-btn rg-btn-quiet" onClick={() => onChange(null)}>
          <RotateCcw className="rg-icon-sm" aria-hidden="true" />
          Image d’origine
        </button>
      ) : null}
    </>
  )
}

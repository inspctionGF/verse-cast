import { createEdgeFade, EDGE_SIDES, type EdgeFade } from '@verse-cast/shared'
import { SegmentField, SliderField } from './fields'

const TYPES = [
  { value: 'none', label: 'Aucun' },
  { value: 'sides', label: 'Côtés' },
  { value: 'oval', label: 'Ovale' },
] as const

const SIDES = { top: 'En haut', right: 'À droite', bottom: 'En bas', left: 'À gauche' }

interface EdgeFadeFieldsProps {
  fade: EdgeFade | null | undefined
  onChange: (fade: EdgeFade | null, burst?: string) => void
}

export function EdgeFadeFields({ fade, onChange }: EdgeFadeFieldsProps) {
  return (
    <>
      <SegmentField
        label="Fondu des bords"
        value={fade?.type ?? 'none'}
        options={TYPES}
        onChange={(type) => type !== (fade?.type ?? 'none') && onChange(type === 'none' ? null : createEdgeFade(type))}
      />
      {fade?.type === 'sides'
        ? EDGE_SIDES.map((side) => (
            <SliderField key={side} label={SIDES[side]} value={fade[side]} min={0} max={1} step={0.05} unit="%" onChange={(value) => onChange({ ...fade, [side]: value }, 'fondu')} />
          ))
        : null}
      {fade?.type === 'oval' ? (
        <SliderField label="Centre entier" value={fade.clear} min={0} max={0.95} step={0.05} unit="%" onChange={(clear) => onChange({ ...fade, clear }, 'fondu')} />
      ) : null}
      {fade ? <p className="rg-hint">Le fond de l’objet s’efface vers ses bords. Son texte et son contour restent entiers.</p> : null}
    </>
  )
}

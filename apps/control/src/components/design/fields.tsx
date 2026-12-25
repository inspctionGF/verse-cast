import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import type { ContentPaneLayout, VerseContentBoxStyle } from '@verse-cast/shared'
import { buildRgbaColor, normalizeHexColor, parseColorAlpha } from '../designer-badge-utils'
import { Switch } from '../regie/Switch'

export function Section({ title, open = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="rg-section" open={open}>
      <summary>
        <ChevronRight className="rg-icon-sm rg-section-chevron" aria-hidden="true" />
        <span className="rg-label">{title}</span>
      </summary>
      <div className="rg-section-body">{children}</div>
    </details>
  )
}

interface SliderFieldProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (value: number) => void
}

export function SliderField({ label, value, min, max, step = 1, unit = '', onChange }: SliderFieldProps) {
  const percent = unit === '%' && max <= 2
  const shown = percent ? Math.round(value * 100) : Number(value.toFixed(2))
  return (
    <label className="rg-slider-row">
      <span>{label}</span>
      <input
        type="range"
        className="rg-range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <output className="rg-mono">
        {shown.toLocaleString('fr-FR')}
        {unit ? ` ${unit}` : ''}
      </output>
    </label>
  )
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const hex = normalizeHexColor(value)
  return (
    <label className="rg-form-row">
      <span>{label}</span>
      <span className="rg-color">
        <span className="rg-mono">{hex.toUpperCase()}</span>
        <input type="color" value={hex} onChange={(event) => onChange(event.target.value)} />
      </span>
    </label>
  )
}

export function SwitchField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <div className="rg-form-row">
      <span>{label}</span>
      <Switch checked={checked} label={label} onChange={onChange} />
    </div>
  )
}

interface SegmentFieldProps<T extends string> {
  label: string
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
}

export function SegmentField<T extends string>({ label, value, options, onChange }: SegmentFieldProps<T>) {
  return (
    <div className="rg-segment rg-segment-sm" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  )
}

interface BoxFieldsProps {
  box: VerseContentBoxStyle
  onChange: (patch: Partial<VerseContentBoxStyle>) => void
}

/** Fond, bordure et marges d'un cadre de texte. */
export function BoxFields({ box, onChange }: BoxFieldsProps) {
  const fill = parseColorAlpha(box.backgroundColor ?? '#000000', '#000000', box.backgroundOpacity ?? 0.55)
  const border = parseColorAlpha(box.borderColor ?? 'rgba(255,255,255,0.12)', '#ffffff', 0.12)
  return (
    <>
      <ColorField label="Fond" value={fill.hex} onChange={(backgroundColor) => onChange({ backgroundColor, backgroundOpacity: fill.alpha })} />
      <SliderField label="Opacité" value={fill.alpha} min={0} max={1} step={0.05} unit="%" onChange={(backgroundOpacity) => onChange({ backgroundColor: fill.hex, backgroundOpacity })} />
      <SliderField label="Arrondi" value={box.borderRadius ?? 12} min={0} max={60} unit="px" onChange={(borderRadius) => onChange({ borderRadius })} />
      <SliderField label="Marge horizontale" value={box.paddingX ?? 24} min={0} max={80} unit="px" onChange={(paddingX) => onChange({ paddingX })} />
      <SliderField label="Marge verticale" value={box.paddingY ?? 16} min={0} max={60} unit="px" onChange={(paddingY) => onChange({ paddingY })} />
      <SliderField label="Bordure" value={box.borderWidth ?? 0} min={0} max={12} unit="px" onChange={(borderWidth) => onChange({ borderWidth })} />
      {(box.borderWidth ?? 0) > 0 ? (
        <>
          <ColorField label="Couleur de bordure" value={border.hex} onChange={(hex) => onChange({ borderColor: buildRgbaColor(hex, border.alpha) })} />
          <SliderField label="Opacité de bordure" value={border.alpha} min={0} max={1} step={0.05} unit="%" onChange={(alpha) => onChange({ borderColor: buildRgbaColor(border.hex, alpha) })} />
        </>
      ) : null}
      <SliderField label="Flou derrière" value={box.backdropBlur ?? 0} min={0} max={30} unit="px" onChange={(backdropBlur) => onChange({ backdropBlur })} />
    </>
  )
}

export function LayoutFields({ layout, onChange }: { layout: ContentPaneLayout; onChange: (layout: ContentPaneLayout) => void }) {
  return (
    <>
      <SliderField label="Depuis le haut" value={layout.top} min={0} max={95} unit="%" onChange={(top) => onChange({ ...layout, top })} />
      <SliderField label="Depuis la gauche" value={layout.left} min={0} max={95} unit="%" onChange={(left) => onChange({ ...layout, left })} />
      <SliderField label="Largeur maximale" value={layout.width} min={5} max={100} unit="%" onChange={(width) => onChange({ ...layout, width })} />
    </>
  )
}

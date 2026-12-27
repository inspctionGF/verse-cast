import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { ContentPaneLayout, VerseContentBoxStyle } from '@verse-cast/shared'
import { buildRgbaColor, normalizeHexColor, parseColorAlpha } from '../designer-badge-utils'
import { Switch } from '../regie/Switch'
import { FieldPopover } from './FieldPopover'
import { hexToHsv, hsvToHex, parseHexInput, type HsvColor } from './color'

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

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

const roundToStep = (value: number, min: number, max: number, step: number) => {
  const clamped = Math.min(max, Math.max(min, value))
  return Number((min + Math.round((clamped - min) / step) * step).toFixed(6))
}

interface TrackSliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  valueText: string
  onChange: (value: number) => void
  variant?: 'default' | 'hue'
  thumbColor?: string
  autofocus?: boolean
}

/** Curseur du volet : glisser, cliquer ou flèches du clavier. */
function TrackSlider({
  label,
  value,
  min,
  max,
  step,
  valueText,
  onChange,
  variant = 'default',
  thumbColor,
  autofocus = false,
}: TrackSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const ratio = max > min ? clamp01((value - min) / (max - min)) : 0

  const setFromPointer = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return
    const pointer = clamp01((clientX - rect.left) / rect.width)
    onChange(roundToStep(min + pointer * (max - min), min, max, step))
  }

  const keyDelta = (key: string) => {
    if (key === 'ArrowRight' || key === 'ArrowUp') return step
    if (key === 'ArrowLeft' || key === 'ArrowDown') return -step
    if (key === 'PageUp') return step * 10
    if (key === 'PageDown') return -step * 10
    return null
  }

  return (
    <div
      ref={trackRef}
      className={`rg-pop-track${variant === 'hue' ? ' rg-pop-track-hue' : ''}`}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText}
      data-popover-autofocus={autofocus ? 'true' : undefined}
      onPointerDown={(event) => {
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        event.currentTarget.focus()
        setFromPointer(event.clientX)
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) setFromPointer(event.clientX)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Home' || event.key === 'End') {
          event.preventDefault()
          onChange(event.key === 'Home' ? min : max)
          return
        }
        const delta = keyDelta(event.key)
        if (delta === null) return
        event.preventDefault()
        onChange(roundToStep(value + delta, min, max, step))
      }}
    >
      <div className="rg-pop-track-rail" />
      {variant === 'default' ? <div className="rg-pop-track-fill" style={{ width: `${ratio * 100}%` }} /> : null}
      <span
        className="rg-pop-track-thumb"
        style={{ left: `${ratio * 100}%`, ...(thumbColor ? { backgroundColor: thumbColor } : {}) }}
      />
    </div>
  )
}

interface SliderNumberProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit: string
  percent: boolean
  onChange: (value: number) => void
}

/** Saisie exacte de la valeur, dans l'unité affichée. */
function SliderNumber({ label, value, min, max, step, unit, percent, onChange }: SliderNumberProps) {
  const [typed, setTyped] = useState<string | null>(null)
  const scale = percent ? 100 : 1
  const shown = Number((value * scale).toFixed(2))
  return (
    <label className="rg-pop-number">
      <input
        type="number"
        inputMode="decimal"
        min={min * scale}
        max={max * scale}
        step={step * scale}
        value={typed ?? shown}
        aria-label={`Valeur de ${label}`}
        onChange={(event) => {
          setTyped(event.target.value)
          const next = event.target.valueAsNumber
          if (!Number.isFinite(next)) return
          const raw = next / scale
          if (raw < min || raw > max) return
          onChange(roundToStep(raw, min, max, step))
        }}
        onBlur={() => setTyped(null)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
      />
      {unit ? <span>{unit}</span> : null}
    </label>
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
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const percent = unit === '%' && max <= 2
  const shown = percent ? Math.round(value * 100) : Number(value.toFixed(2))
  const text = `${shown.toLocaleString('fr-FR')}${unit ? ` ${unit}` : ''}`
  const format = (raw: number) => {
    const display = percent ? raw * 100 : raw
    return `${Number(display.toFixed(2)).toLocaleString('fr-FR')}${unit ? ` ${unit}` : ''}`
  }
  return (
    <>
      <div className="rg-slider-row">
        <span>{label}</span>
        <button
          ref={triggerRef}
          type="button"
          className="rg-field-trigger"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`${label} : ${text}`}
          onClick={() => setOpen((current) => !current)}
        >
          <span className="rg-mono">{text}</span>
          <ChevronDown className="rg-icon-sm rg-field-trigger-chevron" aria-hidden="true" />
        </button>
      </div>
      <FieldPopover
        open={open}
        anchor={triggerRef.current}
        label={label}
        onClose={() => setOpen(false)}
        className="rg-slider-popover"
      >
        <div className="rg-pop-head">
          <span className="rg-pop-title">{label}</span>
          <SliderNumber
            label={label}
            value={value}
            min={min}
            max={max}
            step={step}
            unit={unit}
            percent={percent}
            onChange={onChange}
          />
        </div>
        <TrackSlider
          label={label}
          value={value}
          min={min}
          max={max}
          step={step}
          valueText={text}
          onChange={onChange}
          autofocus
        />
        <div className="rg-pop-scale" aria-hidden="true">
          <span>{format(min)}</span>
          <span>{format(max)}</span>
        </div>
      </FieldPopover>
    </>
  )
}

interface HexInputProps {
  hex: string
  onChange: (value: string) => void
}

function HexInput({ hex, onChange }: HexInputProps) {
  const [typed, setTyped] = useState<string | null>(null)
  return (
    <label className="rg-pop-hex">
      <span aria-hidden="true">#</span>
      <input
        value={typed ?? hex.replace('#', '').toUpperCase()}
        maxLength={7}
        spellCheck={false}
        autoComplete="off"
        aria-label="Code couleur hexadécimal"
        onChange={(event) => {
          setTyped(event.target.value)
          const next = parseHexInput(event.target.value)
          if (next) onChange(next)
        }}
        onBlur={() => setTyped(null)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
      />
    </label>
  )
}

interface ColorPickerProps {
  label: string
  hex: string
  onChange: (value: string) => void
}

/** Sélecteur dans le volet : teinte, saturation, luminosité et code hexadécimal. */
function ColorPicker({ label, hex, onChange }: ColorPickerProps) {
  const [hsv, setHsv] = useState<HsvColor>(() => hexToHsv(hex))
  const svRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setHsv((current) => (hsvToHex(current) === hex.toLowerCase() ? current : hexToHsv(hex)))
  }, [hex])

  const commit = (next: HsvColor) => {
    setHsv(next)
    onChange(hsvToHex(next))
  }

  const pickSaturation = (clientX: number, clientY: number) => {
    const rect = svRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) return
    commit({
      ...hsv,
      s: clamp01((clientX - rect.left) / rect.width),
      v: 1 - clamp01((clientY - rect.top) / rect.height),
    })
  }

  const nudge = (key: string, amount: number) => {
    if (key === 'ArrowLeft') commit({ ...hsv, s: clamp01(hsv.s - amount) })
    else if (key === 'ArrowRight') commit({ ...hsv, s: clamp01(hsv.s + amount) })
    else if (key === 'ArrowUp') commit({ ...hsv, v: clamp01(hsv.v + amount) })
    else if (key === 'ArrowDown') commit({ ...hsv, v: clamp01(hsv.v - amount) })
  }

  const saturation = Math.round(hsv.s * 100)
  const brightness = Math.round(hsv.v * 100)

  return (
    <>
      <div
        ref={svRef}
        className="rg-color-sv"
        style={{
          background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${hsv.h} 100% 50%)`,
        }}
        role="slider"
        tabIndex={0}
        aria-label={`Saturation et luminosité — ${label}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={saturation}
        aria-valuetext={`Saturation ${saturation} %, luminosité ${brightness} %`}
        data-popover-autofocus="true"
        onPointerDown={(event) => {
          event.preventDefault()
          event.currentTarget.setPointerCapture(event.pointerId)
          event.currentTarget.focus()
          pickSaturation(event.clientX, event.clientY)
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) pickSaturation(event.clientX, event.clientY)
        }}
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
          event.preventDefault()
          nudge(event.key, event.shiftKey ? 0.1 : 0.02)
        }}
      >
        <span
          className="rg-color-sv-thumb"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, backgroundColor: hex }}
        />
      </div>
      <TrackSlider
        label={`Teinte — ${label}`}
        value={hsv.h}
        min={0}
        max={360}
        step={1}
        valueText={`${Math.round(hsv.h)}°`}
        variant="hue"
        thumbColor={`hsl(${hsv.h} 100% 50%)`}
        onChange={(h) => commit({ ...hsv, h })}
      />
      <div className="rg-color-pop-foot">
        <span className="rg-color-preview" style={{ backgroundColor: hex }} aria-hidden="true" />
        <HexInput hex={hex} onChange={onChange} />
      </div>
    </>
  )
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const hex = normalizeHexColor(value).toLowerCase()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <div className="rg-form-row">
        <span>{label}</span>
        <button
          ref={triggerRef}
          type="button"
          className="rg-field-trigger rg-color-trigger"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`${label} : ${hex.toUpperCase()}`}
          onClick={() => setOpen((current) => !current)}
        >
          <span className="rg-color-swatch" style={{ backgroundColor: hex }} aria-hidden="true" />
          <span className="rg-mono">{hex.toUpperCase()}</span>
          <ChevronDown className="rg-icon-sm rg-field-trigger-chevron" aria-hidden="true" />
        </button>
      </div>
      <FieldPopover
        open={open}
        anchor={triggerRef.current}
        label={label}
        onClose={() => setOpen(false)}
        className="rg-color-popover"
      >
        <ColorPicker label={label} hex={hex} onChange={onChange} />
      </FieldPopover>
    </>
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

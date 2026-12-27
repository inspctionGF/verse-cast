import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { createImageBlur, MAX_BLUR, MAX_BLUR_PINS, MAX_MOTION_BLUR, type ImageBlur, type ImageBlurType } from '@verse-cast/shared'
import { Combobox } from '../Combobox'
import { MediaThumb } from '../MediaThumb'
import { SliderField } from './fields'
import { clamp01 } from './TrackSlider'

const TYPES: Array<{ value: ImageBlurType | 'none'; label: string; description: string }> = [
  { value: 'none', label: 'Aucun', description: 'Image d’origine' },
  { value: 'gaussian', label: 'Gaussien', description: 'Même flou partout' },
  { value: 'motion', label: 'Mouvement', description: 'Traînée dans une direction' },
  { value: 'field', label: 'Par points (Field)', description: 'Un flou différent selon l’endroit' },
  { value: 'tilt', label: 'Tilt-shift', description: 'Bande nette, flou autour' },
]

const KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

const position = (value: number) => Number(clamp01(value).toFixed(3))

interface Point {
  x: number
  y: number
}

interface ImageBlurFieldsProps {
  url: string
  blur: ImageBlur | null | undefined
  onChange: (blur: ImageBlur | null, burst?: string) => void
}

/** Flou d'une image ou d'une vidéo de fond. L'original n'est jamais modifié. */
export function ImageBlurFields({ url, blur, onChange }: ImageBlurFieldsProps) {
  const [selected, setSelected] = useState(0)
  const pins = blur?.type === 'field' ? blur.pins : []
  const index = Math.min(selected, pins.length - 1)
  const pin = pins[index]

  const setPin = (at: number, patch: Partial<(typeof pins)[number]>) =>
    onChange({ type: 'field', pins: pins.map((item, position) => (position === at ? { ...item, ...patch } : item)) }, `flou-${at}`)
  const addPin = () => {
    onChange({ type: 'field', pins: [...pins, { x: 0.5, y: 0.5, amount: 16 }] })
    setSelected(pins.length)
  }

  return (
    <>
      <div className="rg-form-row">
        <span>Flou de l’image</span>
        <Combobox
          fullWidth
          ariaLabel="Flou de l’image"
          value={blur?.type ?? 'none'}
          options={TYPES}
          onChange={(type) => onChange(type === 'none' ? null : createImageBlur(type as ImageBlurType))}
        />
      </div>

      {blur && blur.type !== 'field' ? (
        <SliderField
          label={blur.type === 'motion' ? 'Longueur' : 'Force'}
          value={blur.amount}
          min={0}
          max={blur.type === 'motion' ? MAX_MOTION_BLUR : MAX_BLUR}
          unit="px"
          onChange={(amount) => onChange({ ...blur, amount }, 'flou')}
        />
      ) : null}

      {blur?.type === 'motion' ? (
        <SliderField label="Direction" value={blur.angle} min={0} max={180} unit="°" onChange={(angle) => onChange({ ...blur, angle }, 'flou')} />
      ) : null}

      {blur?.type === 'field' ? (
        <>
          <BlurPad url={url} points={pins} selected={index} label={(at) => `Point ${at + 1}, flou ${pins[at]!.amount} px`} onSelect={setSelected} onMove={setPin} />
          {pin ? (
            <SliderField label={`Force du point ${index + 1}`} value={pin.amount} min={0} max={MAX_BLUR} unit="px" onChange={(amount) => setPin(index, { amount })} />
          ) : null}
          <div className="rg-design-row">
            <button type="button" className="rg-btn" disabled={pins.length >= MAX_BLUR_PINS} onClick={addPin}>
              <Plus className="rg-icon-sm" aria-hidden="true" />
              Ajouter un point
            </button>
            <button
              type="button"
              className="rg-btn rg-btn-quiet"
              disabled={pins.length < 2}
              onClick={() => {
                onChange({ type: 'field', pins: pins.filter((_, position) => position !== index) })
                setSelected(Math.max(0, index - 1))
              }}
            >
              <Trash2 className="rg-icon-sm" aria-hidden="true" />
              Retirer
            </button>
          </div>
        </>
      ) : null}

      {blur?.type === 'tilt' ? (
        <>
          <BlurPad url={url} points={[blur]} selected={0} tilt={blur} label={() => 'Centre de la bande nette'} onMove={(_, point) => onChange({ ...blur, ...point }, 'flou')} />
          <SliderField label="Bande nette" value={blur.band} min={0} max={1080} step={10} unit="px" onChange={(band) => onChange({ ...blur, band }, 'flou')} />
          <SliderField label="Transition" value={blur.feather} min={0} max={1080} step={10} unit="px" onChange={(feather) => onChange({ ...blur, feather }, 'flou')} />
          <SliderField label="Inclinaison" value={blur.angle} min={-90} max={90} unit="°" onChange={(angle) => onChange({ ...blur, angle }, 'flou')} />
        </>
      ) : null}
    </>
  )
}

interface BlurPadProps {
  url: string
  points: Point[]
  selected: number
  tilt?: Extract<ImageBlur, { type: 'tilt' }>
  label: (index: number) => string
  onSelect?: (index: number) => void
  onMove: (index: number, point: Point) => void
}

/** Vignette où l'on place les points du flou, à la souris ou aux flèches. */
function BlurPad({ url, points, selected, tilt, label, onSelect, onMove }: BlurPadProps) {
  const ref = useRef<HTMLDivElement>(null)

  const drag = (event: PointerEvent, index: number) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const box = ref.current!.getBoundingClientRect()
    onMove(index, { x: position((event.clientX - box.left) / box.width), y: position((event.clientY - box.top) / box.height) })
  }
  const nudge = (event: KeyboardEvent, index: number) => {
    const move = KEYS[event.key]
    if (!move) return
    event.preventDefault()
    event.stopPropagation()
    const step = event.shiftKey ? 0.1 : 0.01
    const { x, y } = points[index]!
    onMove(index, { x: position(x + move[0] * step), y: position(y + move[1] * step) })
  }

  const lines = tilt ? [-tilt.band / 2 - tilt.feather, -tilt.band / 2, tilt.band / 2, tilt.band / 2 + tilt.feather] : []
  return (
    <div ref={ref} className="rg-blur-pad">
      <MediaThumb url={url} />
      {tilt ? (
        <svg viewBox="0 0 1920 1080" aria-hidden="true">
          <g transform={`translate(${tilt.x * 1920} ${tilt.y * 1080}) rotate(${-tilt.angle})`}>
            {lines.map((y, index) => (
              <line key={index} x1={-3000} x2={3000} y1={y} y2={y} data-outer={index === 0 || index === 3 || undefined} />
            ))}
          </g>
        </svg>
      ) : null}
      {points.map((point, index) => (
        <button
          key={index}
          type="button"
          aria-label={label(index)}
          aria-pressed={points.length > 1 ? index === selected : undefined}
          style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId)
            onSelect?.(index)
          }}
          onPointerMove={(event) => drag(event, index)}
          onFocus={() => onSelect?.(index)}
          onKeyDown={(event) => nudge(event, index)}
        >
          {points.length > 1 ? index + 1 : null}
        </button>
      ))}
    </div>
  )
}

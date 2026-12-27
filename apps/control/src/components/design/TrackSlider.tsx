import { useRef } from 'react'

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

export const roundToStep = (value: number, min: number, max: number, step: number) => {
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

/** Curseur dessiné sur mesure : glisser, cliquer ou flèches du clavier. */
export function TrackSlider({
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
      className={`rg-track${variant === 'hue' ? ' rg-track-hue' : ''}`}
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
      <div className="rg-track-rail" />
      {variant === 'default' ? <div className="rg-track-fill" style={{ width: `${ratio * 100}%` }} /> : null}
      <span
        className="rg-track-thumb"
        style={{ left: `${ratio * 100}%`, ...(thumbColor ? { backgroundColor: thumbColor } : {}) }}
      />
    </div>
  )
}

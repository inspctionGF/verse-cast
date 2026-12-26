import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'

interface ResizeHandleProps {
  /** `vertical` sépare deux colonnes (glisser sur l'axe X), `horizontal` sépare deux rangées. */
  orientation: 'vertical' | 'horizontal'
  value: number
  min: number
  max: number
  onChange: (next: number) => void
  onReset?: () => void
  /** -1 quand le panneau redimensionné se trouve après la poignée (à droite ou en bas). */
  direction?: 1 | -1
  label: string
  controls?: string
  className?: string
  style?: CSSProperties
}

const KEYBOARD_STEP = 16
const KEYBOARD_STEP_LARGE = 64

const clamp = (value: number, min: number, max: number) => Math.round(Math.min(Math.max(value, min), max))

export function ResizeHandle({
  orientation,
  value,
  min,
  max,
  onChange,
  onReset,
  direction = 1,
  label,
  controls,
  className = '',
  style,
}: ResizeHandleProps) {
  const [dragging, setDragging] = useState(false)
  const dragRef = useRef<{ origin: number; start: number; frame: number | null; pending: number } | null>(null)
  const axis = orientation === 'vertical' ? 'clientX' : 'clientY'

  const commit = (next: number) => onChange(clamp(next, min, max))

  const stopDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    if (drag.frame !== null) cancelAnimationFrame(drag.frame)
    commit(drag.pending)
    dragRef.current = null
    setDragging(false)
    delete document.documentElement.dataset.vcResizing
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.focus({ preventScroll: true })
    dragRef.current = { origin: event[axis], start: value, frame: null, pending: value }
    setDragging(true)
    document.documentElement.dataset.vcResizing = orientation
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    drag.pending = drag.start + (event[axis] - drag.origin) * direction
    if (drag.frame !== null) return
    drag.frame = requestAnimationFrame(() => {
      drag.frame = null
      commit(drag.pending)
    })
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? KEYBOARD_STEP_LARGE : KEYBOARD_STEP
    const decreaseKey = orientation === 'vertical' ? 'ArrowLeft' : 'ArrowUp'
    const increaseKey = orientation === 'vertical' ? 'ArrowRight' : 'ArrowDown'
    const keyActions: Record<string, () => void> = {
      [decreaseKey]: () => commit(value - step * direction),
      [increaseKey]: () => commit(value + step * direction),
      Home: () => commit(min),
      End: () => commit(max),
      Enter: () => onReset?.(),
    }
    const action = keyActions[event.key]
    if (!action) return
    event.preventDefault()
    action()
  }

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={orientation}
      aria-controls={controls}
      aria-valuemin={Math.round(min)}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(value)}
      data-tip={`${label} — glisser pour redimensionner, double-clic pour réinitialiser`}
      className={`vc-studio-handle vc-studio-handle-${orientation}${dragging ? ' vc-studio-handle-active' : ''}${
        className ? ` ${className}` : ''
      }`}
      style={style}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={stopDrag}
      onPointerCancel={stopDrag}
      onDoubleClick={onReset}
      onKeyDown={handleKeyDown}
    >
      <span className="vc-studio-handle-grip" aria-hidden="true" />
    </div>
  )
}

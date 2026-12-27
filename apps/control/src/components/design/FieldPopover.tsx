import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface FieldPopoverProps {
  open: boolean
  anchor: HTMLElement | null
  label: string
  onClose: () => void
  children: ReactNode
  className?: string
}

/** Volet flottant d'un réglage : posé près de sa valeur, au-dessus des panneaux. */
export function FieldPopover({ open, anchor, label, onClose, children, className = '' }: FieldPopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ top: 0, left: 0 })
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  const place = useCallback(() => {
    const panel = panelRef.current
    if (!anchor || !panel) return
    const rect = anchor.getBoundingClientRect()
    const gap = 6
    const margin = 8
    const width = panel.offsetWidth
    const height = panel.offsetHeight
    const left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin))
    const below = rect.bottom + gap
    const above = rect.top - gap - height
    const top = below + height <= window.innerHeight - margin || above < margin ? below : above
    setPosition({
      top: Math.max(margin, Math.min(top, window.innerHeight - height - margin)),
      left,
    })
  }, [anchor])

  useLayoutEffect(() => {
    if (!open) return
    place()
    const panel = panelRef.current
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    if (panel) observer?.observe(panel)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, place])

  useEffect(() => {
    if (!open) return
    panelRef.current?.querySelector<HTMLElement>('[data-popover-autofocus]')?.focus()
    const onPointerDown = (event: MouseEvent) => {
      const node = event.target as Node
      if (anchor?.contains(node) || panelRef.current?.contains(node)) return
      closeRef.current()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      closeRef.current()
      anchor?.focus()
    }
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open, anchor])

  if (!open) return null
  return createPortal(
    <div
      ref={panelRef}
      className={`rg-field-popover ${className}`.trim()}
      role="dialog"
      aria-label={label}
      style={{ top: position.top, left: position.left }}
    >
      {children}
    </div>,
    document.body,
  )
}

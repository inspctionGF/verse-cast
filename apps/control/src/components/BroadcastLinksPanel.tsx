import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link2, Settings2 } from 'lucide-react'
import { DevicesSection } from './preferences/DevicesSection'
import { Tooltip } from './Tooltip'

interface BroadcastLinksPanelProps {
  onOpenPreferences?: (section: 'ndi' | 'broadcast') => void
}

export const BroadcastLinksPanel = memo(function BroadcastLinksPanel({
  onOpenPreferences,
}: BroadcastLinksPanelProps) {
  const [open, setOpen] = useState(false)
  const [panelStyle, setPanelStyle] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const updatePanelPosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const gap = 6
    const panelWidth = 480
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - panelWidth - 8)
    setPanelStyle({
      top: rect.bottom + gap,
      left,
    })
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    updatePanelPosition()
    window.addEventListener('resize', updatePanelPosition)
    window.addEventListener('scroll', updatePanelPosition, true)
    return () => {
      window.removeEventListener('resize', updatePanelPosition)
      window.removeEventListener('scroll', updatePanelPosition, true)
    }
  }, [open, updatePanelPosition])

  useEffect(() => {
    if (!open) return

    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const panel =
    open ? (
      <div
        ref={panelRef}
        className="pf-popover vc-scroll"
        role="dialog"
        aria-label="Appareils et liens"
        style={{ top: panelStyle.top, left: panelStyle.left }}
      >
        <DevicesSection />
        {onOpenPreferences ? (
          <button
            type="button"
            className="rg-btn"
            onClick={() => {
              setOpen(false)
              onOpenPreferences('ndi')
            }}
          >
            <Settings2 className="rg-icon-sm" aria-hidden="true" />
            Réglages NDI
          </button>
        ) : null}
      </div>
    ) : null

  return (
    <>
      <Tooltip label="Appareils et liens">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(!open)}
          className={`vc-btn vc-btn-ghost vc-broadcast-trigger${open ? ' vc-broadcast-trigger-open' : ''}`}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label="Appareils et liens"
        >
          <Link2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          <span className="vc-broadcast-trigger-label">Liens</span>
        </button>
      </Tooltip>
      {panel ? createPortal(panel, document.body) : null}
    </>
  )
})

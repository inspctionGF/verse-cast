import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useVerseCastDesktop } from '../hooks/useVerseCastDesktop'
import { useAppTheme } from '../hooks/useAppTheme'
import type { DesktopMenuSectionDto } from '../verse-cast-desktop'

function DesktopMenuDropdown({
  section,
  anchorRect,
  onClose,
  onAction,
}: {
  section: DesktopMenuSectionDto
  anchorRect: DOMRect
  onClose: () => void
  onAction: (actionId: string) => void
}) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onPointerDown(event: Event) {
      const target = event.target as Node
      if (menuRef.current?.contains(target)) return
      onClose()
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  useEffect(() => {
    const menu = menuRef.current
    if (!menu) return

    const menuRect = menu.getBoundingClientRect()
    const padding = 8
    let left = anchorRect.left
    let top = anchorRect.bottom + 2

    if (left + menuRect.width > window.innerWidth - padding) {
      left = Math.max(padding, window.innerWidth - menuRect.width - padding)
    }
    if (top + menuRect.height > window.innerHeight - padding) {
      top = Math.max(padding, anchorRect.top - menuRect.height - 2)
    }

    menu.style.left = `${Math.round(left)}px`
    menu.style.top = `${Math.round(top)}px`
  }, [anchorRect, section])

  return createPortal(
    <div
      ref={menuRef}
      className="vc-desktop-menu-dropdown"
      role="menu"
      aria-label={section.label}
      style={{ left: anchorRect.left, top: anchorRect.bottom + 2 }}
    >
      {section.items.map((entry, index) =>
        entry.type === 'separator' ? (
          <div key={`sep-${index}`} className="vc-desktop-menu-separator" role="separator" />
        ) : (
          <button
            key={entry.id}
            type="button"
            role="menuitem"
            className="vc-desktop-menu-item"
            disabled={!entry.enabled}
            onClick={() => onAction(entry.id)}
          >
            <span className="vc-desktop-menu-item-label">{entry.label}</span>
            {entry.accelerator ? (
              <kbd className="vc-desktop-menu-shortcut">{entry.accelerator}</kbd>
            ) : null}
          </button>
        ),
      )}
    </div>,
    document.body,
  )
}

export function DesktopTitleBar({ search, actions }: { search?: ReactNode; actions?: ReactNode } = {}) {
  const desktop = useVerseCastDesktop()
  const { theme } = useAppTheme()
  const [sections, setSections] = useState<DesktopMenuSectionDto[]>([])
  const [openLabel, setOpenLabel] = useState<string | null>(null)
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null)

  useEffect(() => {
    if (!desktop?.showIntegratedTitleBar) return
    void window.verseCastDesktop?.getMenuSections().then(setSections).catch(console.error)
  }, [desktop?.showIntegratedTitleBar])

  if (!desktop?.showIntegratedTitleBar) {
    return null
  }

  const menuLabels = sections.map((section) => section.label)
  const activeSection = sections.find((section) => section.label === openLabel)

  function toggleMenu(label: string, event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    if (openLabel === label) {
      setOpenLabel(null)
      setAnchorRect(null)
      return
    }
    setOpenLabel(label)
    setAnchorRect(rect)
  }

  async function handleAction(actionId: string) {
    setOpenLabel(null)
    setAnchorRect(null)
    await window.verseCastDesktop?.runMenuAction(actionId)
  }

  return (
    <>
      <header
        className="vc-desktop-titlebar"
        role="banner"
        style={{ height: desktop.titleBarHeight }}
      >
        <div className="vc-desktop-titlebar-brand" aria-label="VerseCast">
          <img
            src={theme === 'dark' ? '/logo-yellow.svg' : '/favicon.png'}
            alt=""
            className="vc-desktop-titlebar-logo"
            draggable={false}
          />
        </div>
        <nav className="vc-desktop-titlebar-menus" aria-label="Menu principal">
          {menuLabels.map((label) => (
            <button
              key={label}
              type="button"
              className={`vc-desktop-menu-btn${openLabel === label ? ' vc-desktop-menu-btn-open' : ''}`}
              aria-expanded={openLabel === label}
              aria-haspopup="menu"
              onClick={(event) => toggleMenu(label, event)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="vc-desktop-titlebar-drag" aria-hidden="true" />
        {search ? <div className="vc-desktop-titlebar-search">{search}</div> : null}
        <div className="vc-desktop-titlebar-drag" aria-hidden="true">
          {search ? null : <span className="vc-desktop-titlebar-label">VerseCast - Contrôle</span>}
        </div>
        {actions ? <div className="vc-desktop-titlebar-actions">{actions}</div> : null}
      </header>

      {activeSection && anchorRect ? (
        <DesktopMenuDropdown
          section={activeSection}
          anchorRect={anchorRect}
          onClose={() => {
            setOpenLabel(null)
            setAnchorRect(null)
          }}
          onAction={(actionId) => void handleAction(actionId)}
        />
      ) : null}
    </>
  )
}

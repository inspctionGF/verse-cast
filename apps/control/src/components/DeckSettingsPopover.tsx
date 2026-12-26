import { useEffect, useRef, useState } from 'react'
import { Globe2, Languages, SlidersHorizontal } from 'lucide-react'
import type { ThemePreset } from '@verse-cast/shared'
import { Combobox } from './Combobox'
import { DualModeToggle } from './DualModeToggle'
import { ThemeSelector } from './ThemeSelector'

interface DeckSettingsPopoverProps {
  dualMode: boolean
  secondaryTranslation: string
  translations: Array<{ code: string; name: string }>
  onDualToggle: (enabled: boolean) => void
  onSecondaryChange: (code: string) => void
  themePresets: ThemePreset[]
  activeThemeId: string
  onThemeChange: (themeId: string) => void
  searchAllTranslations: boolean
  onSearchAllChange: (value: boolean) => void
  translation: string
  onTranslationChange: (code: string) => void
}

export function DeckSettingsPopover({
  dualMode,
  secondaryTranslation,
  translations,
  onDualToggle,
  onSecondaryChange,
  themePresets,
  activeThemeId,
  onThemeChange,
  searchAllTranslations,
  onSearchAllChange,
  translation,
  onTranslationChange,
}: DeckSettingsPopoverProps) {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLDivElement>(null)

  const hasActiveOptions = dualMode || searchAllTranslations

  useEffect(() => {
    if (!open) return

    function onPointerDown(event: MouseEvent) {
      if (!anchorRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }

    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div className="vc-popover-anchor" ref={anchorRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={`vc-btn vc-btn-ghost vc-deck-settings-trigger${open ? ' vc-deck-settings-trigger-open' : ''}${hasActiveOptions ? ' vc-deck-settings-trigger-active' : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        data-tip="Réglages d'affichage"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
        <span className="vc-deck-settings-trigger-label">Réglages</span>
        {hasActiveOptions ? <span className="vc-deck-settings-dot" aria-hidden="true" /> : null}
      </button>

      {open ? (
        <div className="vc-dropdown vc-deck-settings-panel right-0" role="dialog" aria-label="Réglages">
          <header className="vc-deck-settings-header">
            <span className="vc-deck-settings-header-icon" aria-hidden="true">
              <SlidersHorizontal className="h-4 w-4" strokeWidth={2} />
            </span>
            <div className="vc-deck-settings-header-copy">
              <p className="vc-deck-settings-panel-title">Réglages opérateur</p>
              <p className="vc-deck-settings-panel-subtitle">Affichage</p>
            </div>
          </header>

          <div className="vc-deck-settings-sections">
            <section className="vc-deck-settings-section">
              <span className="vc-deck-settings-section-label">Mode bilingue</span>
              <DualModeToggle
                enabled={dualMode}
                secondaryTranslation={secondaryTranslation}
                translations={translations}
                onToggle={onDualToggle}
                onSecondaryChange={onSecondaryChange}
              />
            </section>

            <section className="vc-deck-settings-section">
              <span className="vc-deck-settings-section-label">Thème visuel</span>
              <ThemeSelector
                presets={themePresets}
                activeThemeId={activeThemeId}
                onChange={onThemeChange}
              />
            </section>
          </div>

          <footer className="vc-deck-settings-footer">
            <label className="vc-deck-settings-switch-row">
              <span className="vc-deck-settings-switch-copy">
                <Globe2 className="h-3.5 w-3.5 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
                <span>Rechercher dans toutes les traductions</span>
              </span>
              <input
                type="checkbox"
                checked={searchAllTranslations}
                onChange={(event) => onSearchAllChange(event.target.checked)}
                className="vc-switch-input"
              />
              <span className="vc-switch-track" aria-hidden="true" />
            </label>

            <label className="vc-deck-settings-section vc-deck-settings-field-translation">
              <span className="vc-deck-settings-section-label">Traduction principale</span>
              <Combobox
                value={translation}
                onChange={onTranslationChange}
                ariaLabel="Traduction principale"
                fullWidth
                leadingIcon={<Languages className="h-3.5 w-3.5" strokeWidth={2} />}
                options={translations.map((item) => ({
                  value: item.code,
                  label: `${item.code} — ${item.name}`,
                }))}
              />
            </label>
          </footer>
        </div>
      ) : null}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Archive, Cable, Gamepad2, Info, MonitorSmartphone, Music, SlidersHorizontal, X } from 'lucide-react'
import type { ThemePreset } from '@verse-cast/shared'
import { useDeckSettings } from '../../hooks/useDeckSettings'
import { useNdiState } from '../../hooks/useNdiState'
import { useVerseCastDesktop } from '../../hooks/useVerseCastDesktop'
import { fetchThemes, fetchTranslations, setActiveTheme } from '../../lib/api'
import { AboutSection } from './AboutSection'
import { BackupSection } from './BackupSection'
import { ControlSection } from './ControlSection'
import { DevicesSection } from './DevicesSection'
import { GeneralSection } from './GeneralSection'
import { NdiSection } from './NdiSection'
import { SongsSection } from './SongsSection'
import { PREFERENCES_NAV, type PreferencesSection } from './types'

const ICONS: Record<PreferencesSection, typeof Info> = {
  general: SlidersHorizontal,
  songs: Music,
  broadcast: MonitorSmartphone,
  control: Gamepad2,
  backup: Archive,
  ndi: Cable,
  about: Info,
}

interface PreferencesDialogProps {
  section: PreferencesSection
  onSectionChange: (section: PreferencesSection) => void
  onClose: () => void
}

export function PreferencesDialog({ section, onSectionChange, onClose }: PreferencesDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const desktop = useVerseCastDesktop()
  const { ndiState } = useNdiState()
  const deck = useDeckSettings()
  const [translations, setTranslations] = useState<Array<{ code: string; name: string }>>([])
  const [themes, setThemes] = useState<{ presets: ThemePreset[]; activeThemeId: string }>({ presets: [], activeThemeId: '' })
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
    Promise.all([fetchTranslations().then(setTranslations), fetchThemes().then(setThemes)]).catch(() =>
      setError('Le serveur ne répond pas : certains réglages sont incomplets.'),
    )
  }, [])

  async function changeTheme(themeId: string) {
    setError(null)
    try {
      await setActiveTheme(themeId)
      setThemes(await fetchThemes())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de changer le thème.')
    }
  }

  return (
    <dialog
      ref={ref}
      className="rg-dialog pf"
      aria-labelledby="pf-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
      onClose={onClose}
    >
      <header className="pf-head">
        <h2 id="pf-title">Préférences</h2>
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={() => ref.current?.close()}>
          <X className="rg-icon" aria-hidden="true" />
        </button>
      </header>
      <nav className="pf-nav" aria-label="Préférences">
        {PREFERENCES_NAV.map((item) => {
          const Icon = ICONS[item.id]
          return (
            <button key={item.id} type="button" aria-current={section === item.id ? 'page' : undefined} onClick={() => onSectionChange(item.id)}>
              <Icon className="rg-icon" aria-hidden="true" />
              {item.label}
            </button>
          )
        })}
      </nav>
      <div key={section} className="pf-main vc-scroll">
        <div>
          {error ? (
            <p className="pf-error" role="alert">
              {error}
            </p>
          ) : null}
          {section === 'general' ? (
            <GeneralSection deck={deck} translations={translations} themes={themes.presets} activeThemeId={themes.activeThemeId} onThemeChange={(themeId) => void changeTheme(themeId)} />
          ) : section === 'songs' ? (
            <SongsSection />
          ) : section === 'broadcast' ? (
            <DevicesSection />
          ) : section === 'control' ? (
            <ControlSection />
          ) : section === 'backup' ? (
            <BackupSection />
          ) : section === 'ndi' ? (
            <NdiSection />
          ) : (
            <AboutSection appVersion={ndiState?.appVersion} isDesktop={Boolean(desktop)} />
          )}
        </div>
      </div>
    </dialog>
  )
}

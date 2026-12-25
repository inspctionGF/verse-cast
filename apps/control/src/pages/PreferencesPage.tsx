import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Cable, Gamepad2, Info, MonitorSmartphone, SlidersHorizontal } from 'lucide-react'
import type { ThemePreset } from '@verse-cast/shared'
import { DesktopTitleBar } from '../components/DesktopTitleBar'
import { AboutSection } from '../components/preferences/AboutSection'
import { ControlSection } from '../components/preferences/ControlSection'
import { DevicesSection } from '../components/preferences/DevicesSection'
import { GeneralSection } from '../components/preferences/GeneralSection'
import { NdiSection } from '../components/preferences/NdiSection'
import { parseSection, PREFERENCES_NAV, type PreferencesSection } from '../components/preferences/types'
import { useDeckSettings } from '../hooks/useDeckSettings'
import { useNdiState } from '../hooks/useNdiState'
import { useIntegratedTitleBar, useVerseCastDesktop } from '../hooks/useVerseCastDesktop'
import { fetchThemes, fetchTranslations, setActiveTheme } from '../lib/api'

const ICONS: Record<PreferencesSection, typeof Info> = {
  general: SlidersHorizontal,
  broadcast: MonitorSmartphone,
  control: Gamepad2,
  ndi: Cable,
  about: Info,
}

export function PreferencesPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const integratedTitleBar = useIntegratedTitleBar()
  const desktop = useVerseCastDesktop()
  const { ndiState } = useNdiState()
  const deck = useDeckSettings()
  const section = parseSection(searchParams.get('section'))
  const [translations, setTranslations] = useState<Array<{ code: string; name: string }>>([])
  const [themes, setThemes] = useState<{ presets: ThemePreset[]; activeThemeId: string }>({ presets: [], activeThemeId: '' })
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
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
    <div className={`rg-app pf${integratedTitleBar ? ' rg-app-with-titlebar' : ''}`}>
      <DesktopTitleBar />
      <header className="pf-head">
        <button type="button" className="rg-btn rg-btn-quiet" onClick={() => navigate('/')}>
          <ArrowLeft className="rg-icon" aria-hidden="true" />
          Régie
        </button>
        <h1>Préférences</h1>
      </header>
      <nav className="pf-nav" aria-label="Préférences">
        {PREFERENCES_NAV.map((item) => {
          const Icon = ICONS[item.id]
          return (
            <button key={item.id} type="button" aria-current={section === item.id ? 'page' : undefined} onClick={() => setSearchParams({ section: item.id }, { replace: true })}>
              <Icon className="rg-icon" aria-hidden="true" />
              {item.label}
            </button>
          )
        })}
      </nav>
      <main className="pf-main vc-scroll">
        <div>
          {error ? (
            <p className="pf-error" role="alert">
              {error}
            </p>
          ) : null}
          {section === 'general' ? (
            <GeneralSection deck={deck} translations={translations} themes={themes.presets} activeThemeId={themes.activeThemeId} onThemeChange={(themeId) => void changeTheme(themeId)} />
          ) : section === 'broadcast' ? (
            <DevicesSection />
          ) : section === 'control' ? (
            <ControlSection />
          ) : section === 'ndi' ? (
            <NdiSection />
          ) : (
            <AboutSection appVersion={ndiState?.appVersion} isDesktop={Boolean(desktop)} />
          )}
        </div>
      </main>
    </div>
  )
}

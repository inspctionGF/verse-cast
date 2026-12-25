import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ChevronRight, Settings2 } from 'lucide-react'
import type { ThemePreset } from '@verse-cast/shared'
import { DesktopTitleBar } from '../components/DesktopTitleBar'
import { PREFERENCES_TAB_ICONS, PreferencesPanel } from '../components/preferences/PreferencesPanel'
import { PREFERENCES_NAV, type PreferencesSection } from '../components/preferences/types'
import { useDeckSettings } from '../hooks/useDeckSettings'
import { useIntegratedTitleBar } from '../hooks/useVerseCastDesktop'
import { fetchThemes, fetchTranslations, setActiveTheme } from '../lib/api'

const VALID_SECTIONS = new Set<string>(PREFERENCES_NAV.map((item) => item.id))
const SECTION_HINTS: Record<PreferencesSection, string> = {
  general: 'Interface et démarrage',
  appearance: 'Rendu et traductions',
  broadcast: 'Liens LAN et QR',
  ndi: 'Sorties vidéo réseau',
  obs: 'Guide de capture',
  advanced: 'Maintenance locale',
  about: 'Version et notes',
}

function parseSection(value: string | null): PreferencesSection {
  if (value && VALID_SECTIONS.has(value)) {
    return value as PreferencesSection
  }
  return 'general'
}

export function PreferencesPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const integratedTitleBar = useIntegratedTitleBar()
  const section = parseSection(searchParams.get('section'))

  const {
    translation,
    setTranslation,
    dualMode,
    setDualMode,
    secondaryTranslation,
    setSecondaryTranslation,
    searchAllTranslations,
    setSearchAllTranslations,
  } = useDeckSettings()

  const [translations, setTranslations] = useState<Array<{ code: string; name: string }>>([])
  const [themePresets, setThemePresets] = useState<ThemePreset[]>([])
  const [activeThemeId, setActiveThemeId] = useState('default')

  useEffect(() => {
    fetchTranslations().then(setTranslations).catch(console.error)
    fetchThemes()
      .then((data) => {
        setThemePresets(data.presets)
        setActiveThemeId(data.activeThemeId)
      })
      .catch(console.error)
  }, [])

  const handleThemeChange = useCallback(async (themeId: string) => {
    try {
      await setActiveTheme(themeId)
      setActiveThemeId(themeId)
      const data = await fetchThemes()
      setThemePresets(data.presets)
      setActiveThemeId(data.activeThemeId)
    } catch (error) {
      console.error(error)
    }
  }, [])

  function handleSelectSection(nextSection: PreferencesSection) {
    const params = new URLSearchParams(searchParams)
    params.set('section', nextSection)
    setSearchParams(params, { replace: true })
  }

  function handleBackToDeck() {
    navigate('/')
  }

  const activeNav = PREFERENCES_NAV.find((item) => item.id === section)

  return (
    <div className={`vc-prefs-page${integratedTitleBar ? ' vc-prefs-page-with-titlebar' : ''}`}>
      <div className="vc-prefs-page-ambient" aria-hidden="true" />
      <div className="vc-prefs-page-grain" aria-hidden="true" />

      {integratedTitleBar ? <DesktopTitleBar /> : null}

      <header className="vc-prefs-page-nav">
        <div className="vc-prefs-page-nav-shell">
          <button
            type="button"
            className="vc-btn vc-btn-ghost vc-prefs-page-back text-xs"
            onClick={handleBackToDeck}
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            Retour à la régie
          </button>

          <div className="vc-prefs-page-nav-brand">
            <div className="vc-prefs-page-nav-icon" aria-hidden="true">
              <Settings2 className="h-4 w-4" strokeWidth={2} />
            </div>
            <div className="vc-prefs-page-nav-copy">
              <h1 className="vc-prefs-page-nav-title">Préférences</h1>
              <p className="vc-prefs-page-nav-subtitle">
                Interface, diffusion, NDI et mises à jour - regroupés par onglets.
              </p>
            </div>
          </div>

          <div className="vc-prefs-page-nav-meta">
            <span className="vc-prefs-page-section-pill">{activeNav?.label ?? 'Général'}</span>
            <span className="vc-prefs-page-section-pill vc-prefs-page-section-pill-muted">Auto-enregistré</span>
          </div>
        </div>
      </header>

      <main className="vc-prefs-page-body">
        <aside className="vc-prefs-page-rail" aria-label="Onglets des préférences">
          <div className="vc-prefs-page-rail-head">
            <span>Navigation</span>
            <small>{PREFERENCES_NAV.length} sections</small>
          </div>
          <nav className="vc-prefs-page-tabs">
            {PREFERENCES_NAV.map((item) => {
              const Icon = PREFERENCES_TAB_ICONS[item.id]
              const active = section === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`vc-prefs-page-tab${active ? ' vc-prefs-page-tab-active' : ''}`}
                  onClick={() => handleSelectSection(item.id)}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  <span className="vc-prefs-page-tab-copy">
                    <span>{item.label}</span>
                    <small>{SECTION_HINTS[item.id]}</small>
                  </span>
                  {active ? <ChevronRight className="vc-prefs-page-tab-chevron" strokeWidth={2} /> : null}
                </button>
              )
            })}
          </nav>
        </aside>

        <div className="vc-prefs-page-main">
          <PreferencesPanel
            section={section}
            dualMode={dualMode}
            secondaryTranslation={secondaryTranslation}
            translations={translations}
            onDualToggle={setDualMode}
            onSecondaryChange={setSecondaryTranslation}
            themePresets={themePresets}
            activeThemeId={activeThemeId}
            onThemeChange={(themeId) => void handleThemeChange(themeId)}
            searchAllTranslations={searchAllTranslations}
            onSearchAllChange={setSearchAllTranslations}
            translation={translation}
            onTranslationChange={setTranslation}
          />
        </div>
      </main>
    </div>
  )
}

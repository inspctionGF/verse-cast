import { useEffect, useState } from 'react'
import {
  Copy,
  Globe2,
  Languages,
  Link2,
  MonitorPlay,
  Moon,
  Palette,
  QrCode,
  Radio,
  Settings2,
  SlidersHorizontal,
  Sun,
  Wifi,
  Wrench,
  Info,
  Layers,
} from 'lucide-react'
import type { NetworkInfo, ThemePreset } from '@verse-cast/shared'
import { fetchNetworkInfo } from '../../lib/api'
import { useAppTheme } from '../../hooks/useAppTheme'
import { useVerseCastDesktop } from '../../hooks/useVerseCastDesktop'
import { useNdiState } from '../../hooks/useNdiState'
import { Combobox } from '../Combobox'
import { DualModeToggle } from '../DualModeToggle'
import { ThemeSelector } from '../ThemeSelector'
import { NdiSection } from './NdiSection'
import { AboutSection } from './AboutSection'
import { UpdatesSection } from './UpdatesSection'
import { AdvancedSection } from './AdvancedSection'
import type { PreferencesSection } from './types'

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

export interface PreferencesPanelProps {
  section: PreferencesSection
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

export function PreferencesPanel({
  section,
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
}: PreferencesPanelProps) {
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [showQr, setShowQr] = useState(false)
  const { theme, setTheme } = useAppTheme()
  const desktop = useVerseCastDesktop()
  const { ndiState } = useNdiState()

  useEffect(() => {
    if (section !== 'broadcast' && section !== 'obs' && section !== 'advanced') return
    fetchNetworkInfo().then(setNetworkInfo).catch(console.error)
  }, [section])

  const links = networkInfo
    ? {
        outputUrl: networkInfo.outputUrl,
        outputTransparentUrl: networkInfo.outputTransparentUrl,
        monitorUrl: networkInfo.monitorUrl,
        apiUrl: networkInfo.apiUrl,
      }
    : null

  const qrUrl = links
    ? `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(links.monitorUrl)}`
    : null

  async function handleCopy(key: string, value: string) {
    const ok = await copyText(value)
    if (ok) {
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey(null), 2000)
    }
  }

  return (
    <div className="vc-prefs-page-panel">
      {section === 'general' ? (
        <div className="vc-prefs-section">
          <h2 className="vc-prefs-section-title">Général</h2>
          <p className="vc-prefs-section-desc">
            Réglages généraux de l'interface opérateur et du comportement au démarrage.
          </p>
          <div className="vc-prefs-general-hero">
            <div className="vc-prefs-general-hero-copy">
              <span className="vc-prefs-general-mark" aria-hidden="true">
                <Settings2 className="h-5 w-5" strokeWidth={2} />
              </span>
              <div>
                <p className="vc-prefs-general-kicker">Centre de contrôle</p>
                <h3>VerseCast est prêt pour la régie.</h3>
                <p>
                  Gardez l'interface lisible en cabine, puis adaptez les sorties et les modules depuis les onglets.
                </p>
              </div>
            </div>
            <div className="vc-prefs-general-status-grid">
              <div className="vc-prefs-general-status-card">
                <MonitorPlay className="h-4 w-4" strokeWidth={2} />
                <span>Application</span>
                <strong>{desktop ? 'Desktop détecté' : 'Mode navigateur'}</strong>
              </div>
              <div className="vc-prefs-general-status-card">
                <Radio className="h-4 w-4" strokeWidth={2} />
                <span>NDI</span>
                <strong>{ndiState?.running ? 'Actif' : ndiState?.enabled ? 'En attente' : 'Inactif'}</strong>
              </div>
            </div>
          </div>
          <div className="vc-prefs-card vc-prefs-theme-card">
            <div>
              <p className="vc-prefs-card-title">Thème de l'interface</p>
              <p className="vc-prefs-card-desc">
                Basculez entre le mode sombre pour la régie et le mode clair pour le studio.
              </p>
            </div>
            <div className="vc-prefs-theme-toggle">
              <button
                type="button"
                className={`vc-btn vc-btn-ghost${theme === 'dark' ? ' vc-prefs-theme-active' : ''}`}
                onClick={() => setTheme('dark')}
              >
                <Moon className="h-3.5 w-3.5" strokeWidth={2} />
                Sombre
              </button>
              <button
                type="button"
                className={`vc-btn vc-btn-ghost${theme === 'light' ? ' vc-prefs-theme-active' : ''}`}
                onClick={() => setTheme('light')}
              >
                <Sun className="h-3.5 w-3.5" strokeWidth={2} />
                Clair
              </button>
            </div>
          </div>
          <p className="vc-prefs-note">
            {desktop
              ? 'Application VerseCast Desktop détectée - toutes les fonctions NDI sont disponibles.'
              : 'Mode navigateur - certaines fonctions nécessitent VerseCast Desktop.'}
          </p>
        </div>
      ) : null}

      {section === 'appearance' ? (
        <div className="vc-prefs-section">
          <h2 className="vc-prefs-section-title">Apparence</h2>
          <p className="vc-prefs-section-desc">
            Contrôlez l'affichage des versets et des chants à l'écran : traductions, thème visuel et mode bilingue.
          </p>
          <div className="vc-prefs-appearance-grid">
            <section className="vc-prefs-setting-card vc-prefs-setting-card-wide">
              <div className="vc-prefs-setting-card-head">
                <span className="vc-prefs-setting-card-icon" aria-hidden="true">
                  <Layers className="h-4 w-4" strokeWidth={2} />
                </span>
                <div>
                  <p className="vc-prefs-setting-card-title">Mode bilingue</p>
                  <p className="vc-prefs-setting-card-desc">
                    Affichez deux traductions sur le même verset quand la salle en a besoin.
                  </p>
                </div>
              </div>
              <div className="vc-prefs-setting-card-control">
                <DualModeToggle
                  enabled={dualMode}
                  secondaryTranslation={secondaryTranslation}
                  translations={translations}
                  onToggle={onDualToggle}
                  onSecondaryChange={onSecondaryChange}
                />
              </div>
            </section>

            <section className="vc-prefs-setting-card">
              <div className="vc-prefs-setting-card-head">
                <span className="vc-prefs-setting-card-icon" aria-hidden="true">
                  <Palette className="h-4 w-4" strokeWidth={2} />
                </span>
                <div>
                  <p className="vc-prefs-setting-card-title">Thème visuel</p>
                  <p className="vc-prefs-setting-card-desc">
                    Choisissez le rendu projeté sur l'écran principal.
                  </p>
                </div>
              </div>
              <div className="vc-prefs-setting-card-control">
                <ThemeSelector
                  presets={themePresets}
                  activeThemeId={activeThemeId}
                  onChange={onThemeChange}
                />
              </div>
            </section>

            <label className="vc-prefs-setting-card vc-prefs-setting-card-toggle">
              <div className="vc-prefs-setting-card-head">
                <span className="vc-prefs-setting-card-icon" aria-hidden="true">
                  <Globe2 className="h-4 w-4" strokeWidth={2} />
                </span>
                <div>
                  <p className="vc-prefs-setting-card-title">Recherche globale</p>
                  <p className="vc-prefs-setting-card-desc">
                    Cherchez dans toutes les traductions au lieu de limiter la recherche à la langue active.
                  </p>
                </div>
              </div>
              <span className="vc-prefs-setting-card-switch">
                <input
                  type="checkbox"
                  checked={searchAllTranslations}
                  onChange={(event) => onSearchAllChange(event.target.checked)}
                  className="vc-switch-input"
                />
                <span className="vc-switch-track" aria-hidden="true" />
              </span>
            </label>

            <section className="vc-prefs-setting-card vc-prefs-setting-card-wide">
              <div className="vc-prefs-setting-card-head">
                <span className="vc-prefs-setting-card-icon" aria-hidden="true">
                  <Languages className="h-4 w-4" strokeWidth={2} />
                </span>
                <div>
                  <p className="vc-prefs-setting-card-title">Traduction principale</p>
                  <p className="vc-prefs-setting-card-desc">
                    Définissez la langue par défaut pour la recherche, le déroulé et l'affichage.
                  </p>
                </div>
              </div>
              <div className="vc-prefs-setting-card-control">
                <Combobox
                  value={translation}
                  onChange={onTranslationChange}
                  ariaLabel="Traduction principale"
                  fullWidth
                  leadingIcon={<Languages className="h-3.5 w-3.5" strokeWidth={2} />}
                  options={translations.map((item) => ({
                    value: item.code,
                    label: `${item.code} - ${item.name}`,
                  }))}
                />
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {section === 'broadcast' ? (
        <div className="vc-prefs-section">
          <h2 className="vc-prefs-section-title">Diffusion</h2>
          <p className="vc-prefs-section-desc">
            Liens réseau local pour OBS, le moniteur pasteur et l'accès API depuis d'autres appareils.
          </p>
          {!links ? (
            <p className="vc-prefs-note">Chargement des liens…</p>
          ) : (
            <>
              <ul className="vc-broadcast-links vc-prefs-broadcast-links">
                {[
                  ['overlay', 'Overlay OBS (transparent)', links.outputTransparentUrl],
                  ['output', 'Sortie overlay', links.outputUrl],
                  ['monitor', 'Moniteur pasteur', links.monitorUrl],
                  ['api', 'API LAN', links.apiUrl],
                ].map(([key, label, url]) => (
                  <li key={key} className="vc-broadcast-link-row">
                    <div className="vc-broadcast-link-copy">
                      <p className="vc-broadcast-link-label">{label}</p>
                      <p className="vc-broadcast-link-url">{url}</p>
                    </div>
                    <button
                      type="button"
                      className="vc-broadcast-copy-btn"
                      title="Copier le lien"
                      onClick={() => void handleCopy(String(key), String(url))}
                    >
                      <Copy className="h-3.5 w-3.5" strokeWidth={2} />
                    </button>
                  </li>
                ))}
              </ul>
              {copiedKey ? <p className="vc-copied-toast">Lien copié</p> : null}
              <button
                type="button"
                className="vc-broadcast-inline-toggle vc-prefs-qr-toggle"
                aria-expanded={showQr}
                onClick={() => setShowQr((value) => !value)}
              >
                <QrCode className="h-3.5 w-3.5 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
                <span>QR moniteur pasteur</span>
              </button>
              {showQr && qrUrl ? (
                <div className="vc-broadcast-qr">
                  <img src={qrUrl} alt="QR code moniteur pasteur" width={160} height={160} />
                  <p className="vc-broadcast-qr-url">{links.monitorUrl}</p>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {section === 'ndi' ? <NdiSection active={section === 'ndi'} /> : null}

      {section === 'obs' ? (
        <div className="vc-prefs-section">
          <h2 className="vc-prefs-section-title">OBS</h2>
          <p className="vc-prefs-section-desc">
            Configuration recommandée pour intégrer VerseCast dans OBS Studio.
          </p>
          <ol className="vc-prefs-obs-steps">
            <li>Installez le plugin obs-ndi dans OBS Studio (option NDI).</li>
            <li>Lancez VerseCast Desktop ou ouvrez la sortie overlay transparente.</li>
            <li>OBS : source « Navigateur » avec l'URL overlay transparente, ou source NDI « VerseCast ».</li>
            <li>Vérifiez le moniteur pasteur sur tablette ou téléphone via le lien LAN.</li>
          </ol>
          {networkInfo && networkInfo.addresses.length > 0 ? (
            <div className="vc-prefs-card">
              <p className="vc-prefs-card-title">
                <Wifi className="inline h-3.5 w-3.5 text-[var(--vc-accent)]" strokeWidth={2} /> Accès LAN
              </p>
              <ul className="vc-prefs-lan-list">
                {networkInfo.addresses.map((entry) => (
                  <li key={entry.address}>
                    <p className="vc-prefs-lan-iface">{entry.interface} - {entry.address}</p>
                    <p className="vc-prefs-lan-url">{entry.outputTransparentUrl}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {section === 'advanced' ? (
        <AdvancedSection
          networkInfo={networkInfo}
          appVersion={ndiState?.appVersion}
          isDesktop={Boolean(desktop)}
        />
      ) : null}

      {section === 'about' ? (
        <>
          <UpdatesSection />
          <AboutSection appVersion={ndiState?.appVersion} />
        </>
      ) : null}

      <footer className="vc-prefs-footer">
        <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--vc-text-faint)]" strokeWidth={2} />
        <span>Les modifications sont enregistrées automatiquement.</span>
      </footer>
    </div>
  )
}

export const PREFERENCES_TAB_ICONS: Record<PreferencesSection, typeof Settings2> = {
  general: Settings2,
  appearance: Palette,
  broadcast: Link2,
  ndi: Radio,
  obs: MonitorPlay,
  advanced: Wrench,
  about: Info,
}

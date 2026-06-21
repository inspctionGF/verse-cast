import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ChevronRight,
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
  X,
  Info,
} from 'lucide-react'
import type { NetworkInfo, ThemePreset } from '@verse-cast/shared'
import { VERSE_CAST_API_PORT, VERSE_CAST_CONTROL_PORT, VERSE_CAST_RENDERER_PORT } from '@verse-cast/shared'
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
import { PREFERENCES_NAV, type PreferencesSection } from './types'

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

const NAV_ICONS: Record<PreferencesSection, typeof Settings2> = {
  general: Settings2,
  appearance: Palette,
  broadcast: Link2,
  ndi: Radio,
  obs: MonitorPlay,
  advanced: Wrench,
  about: Info,
}

export interface PreferencesModalProps {
  open: boolean
  initialSection?: PreferencesSection
  onClose: () => void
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

export function PreferencesModal({
  open,
  initialSection = 'general',
  onClose,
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
}: PreferencesModalProps) {
  const [section, setSection] = useState<PreferencesSection>(initialSection)
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [showQr, setShowQr] = useState(false)
  const { theme, setTheme } = useAppTheme()
  const desktop = useVerseCastDesktop()
  const { ndiState } = useNdiState()

  useEffect(() => {
    if (!open) return
    setSection(initialSection)
  }, [open, initialSection])

  useEffect(() => {
    if (!open) return

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    if (section !== 'broadcast' && section !== 'obs' && section !== 'advanced') return
    fetchNetworkInfo().then(setNetworkInfo).catch(console.error)
  }, [open, section])

  if (!open) return null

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

  const modal = (
    <div className="vc-prefs-scrim" role="presentation" onMouseDown={onClose}>
      <div
        className="vc-prefs-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Préférences"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <aside className="vc-prefs-sidebar">
          <div className="vc-prefs-sidebar-head">
            <Settings2 className="h-4 w-4 text-[var(--vc-accent)]" strokeWidth={2} />
            <span>Préférences</span>
          </div>
          <nav className="vc-prefs-nav" aria-label="Sections des préférences">
            {PREFERENCES_NAV.map((item) => {
              const Icon = NAV_ICONS[item.id]
              const active = section === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`vc-prefs-nav-item${active ? ' vc-prefs-nav-item-active' : ''}`}
                  onClick={() => setSection(item.id)}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  <span>{item.label}</span>
                  {active ? <ChevronRight className="vc-prefs-nav-chevron" strokeWidth={2} /> : null}
                </button>
              )
            })}
          </nav>
        </aside>

        <div className="vc-prefs-main">
          <button type="button" className="vc-prefs-close" onClick={onClose} aria-label="Fermer">
            <X className="h-4 w-4" strokeWidth={2} />
          </button>

          {section === 'general' ? (
            <div className="vc-prefs-section">
              <h2 className="vc-prefs-section-title">Général</h2>
              <p className="vc-prefs-section-desc">
                Réglages généraux de l'interface opérateur et du comportement au démarrage.
              </p>
              <div className="vc-prefs-card">
                <p className="vc-prefs-card-title">Thème de l'interface</p>
                <p className="vc-prefs-card-desc">
                  Basculez entre le mode sombre (régie) et le mode clair (studio).
                </p>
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
                  ? 'Application VerseCast Desktop détectée — toutes les fonctions NDI sont disponibles.'
                  : 'Mode navigateur — certaines fonctions nécessitent VerseCast Desktop.'}
              </p>
            </div>
          ) : null}

          {section === 'appearance' ? (
            <div className="vc-prefs-section">
              <h2 className="vc-prefs-section-title">Apparence</h2>
              <p className="vc-prefs-section-desc">
                Contrôlez l'affichage des versets à l'écran : traductions, thème visuel et mode bilingue.
              </p>
              <div className="vc-deck-settings-sections vc-prefs-appearance-sections">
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

          {section === 'ndi' ? <NdiSection active={open && section === 'ndi'} /> : null}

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
                        <p className="vc-prefs-lan-iface">
                          {entry.interface} — {entry.address}
                        </p>
                        <p className="vc-prefs-lan-url">{entry.outputTransparentUrl}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}

          {section === 'advanced' ? (
            <div className="vc-prefs-section">
              <h2 className="vc-prefs-section-title">Avancé</h2>
              <p className="vc-prefs-section-desc">
                Informations techniques pour le diagnostic réseau et le déploiement local.
              </p>
              <dl className="vc-prefs-telemetry-grid vc-prefs-advanced-grid">
                <div>
                  <dt>Port API</dt>
                  <dd>{networkInfo?.port ?? VERSE_CAST_API_PORT}</dd>
                </div>
                <div>
                  <dt>Mode réseau</dt>
                  <dd>{networkInfo?.unified ? 'Unifié (prod)' : 'Multi-ports (dev)'}</dd>
                </div>
                <div>
                  <dt>Port contrôle</dt>
                  <dd>{VERSE_CAST_CONTROL_PORT}</dd>
                </div>
                <div>
                  <dt>Port overlay</dt>
                  <dd>{VERSE_CAST_RENDERER_PORT}</dd>
                </div>
                <div>
                  <dt>Hôte LAN</dt>
                  <dd>{networkInfo?.lanHost ?? '—'}</dd>
                </div>
                <div>
                  <dt>Version app</dt>
                  <dd>{ndiState?.appVersion ?? '—'}</dd>
                </div>
              </dl>
              {desktop ? (
                <p className="vc-prefs-note">
                  Données utilisateur : consultez le menu Aide → Dossier de données dans VerseCast Desktop.
                </p>
              ) : null}
            </div>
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
      </div>
    </div>
  )

  return createPortal(modal, document.body)
}

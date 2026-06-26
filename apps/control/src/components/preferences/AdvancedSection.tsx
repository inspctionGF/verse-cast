import { useState } from 'react'
import {
  Check,
  Copy,
  FolderOpen,
  Layers,
  MonitorPlay,
  Network,
  Package,
  Server,
  Wifi,
} from 'lucide-react'
import type { NetworkInfo } from '@verse-cast/shared'
import {
  VERSE_CAST_API_PORT,
  VERSE_CAST_CONTROL_PORT,
  VERSE_CAST_RENDERER_PORT,
} from '@verse-cast/shared'

interface AdvancedSectionProps {
  networkInfo: NetworkInfo | null
  appVersion?: string | null
  isDesktop?: boolean
}

interface MetricCardProps {
  id: string
  icon: typeof Server
  label: string
  value: string
  hint: string
  accent?: 'api' | 'control' | 'overlay' | 'network' | 'version'
  copyValue?: string
  copiedKey: string | null
  onCopy: (key: string, value: string) => void
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

function MetricCard({
  id,
  icon: Icon,
  label,
  value,
  hint,
  accent = 'network',
  copyValue,
  copiedKey,
  onCopy,
}: MetricCardProps) {
  const canCopy = Boolean(copyValue?.trim())

  return (
    <article className={`vc-prefs-advanced-card vc-prefs-advanced-card-${accent}`}>
      <div className="vc-prefs-advanced-card-top">
        <span className="vc-prefs-advanced-card-icon" aria-hidden="true">
          <Icon className="h-4 w-4" strokeWidth={2} />
        </span>
        {canCopy ? (
          <button
            type="button"
            className="vc-prefs-advanced-copy"
            aria-label={`Copier ${label}`}
            onClick={() => onCopy(id, copyValue!)}
          >
            {copiedKey === id ? (
              <Check className="h-3.5 w-3.5" strokeWidth={2} />
            ) : (
              <Copy className="h-3.5 w-3.5" strokeWidth={2} />
            )}
          </button>
        ) : null}
      </div>

      <p className="vc-prefs-advanced-card-label">{label}</p>
      <p className="vc-prefs-advanced-card-value">{value}</p>
      <p className="vc-prefs-advanced-card-hint">{hint}</p>
    </article>
  )
}

export function AdvancedSection({ networkInfo, appVersion, isDesktop }: AdvancedSectionProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const apiPort = String(networkInfo?.port ?? VERSE_CAST_API_PORT)
  const controlPort = String(VERSE_CAST_CONTROL_PORT)
  const overlayPort = String(VERSE_CAST_RENDERER_PORT)
  const lanHost = networkInfo?.lanHost ?? 'N/D'
  const unified = networkInfo?.unified ?? true
  const networkMode = unified ? 'Unifié (prod)' : 'Multi-ports (dev)'
  const networkHint = unified
    ? 'Tous les services passent par le port API principal.'
    : 'Ports séparés pour le développement local.'

  async function handleCopy(key: string, value: string) {
    const ok = await copyText(value)
    if (!ok) return
    setCopiedKey(key)
    window.setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1600)
  }

  return (
    <div className="vc-prefs-section vc-prefs-advanced-section">
      <header className="vc-prefs-advanced-hero">
        <div className="vc-prefs-advanced-hero-lockup">
          <span className="vc-prefs-advanced-hero-icon" aria-hidden="true">
            <Network className="h-5 w-5" strokeWidth={2} />
          </span>
          <div>
            <p className="vc-prefs-advanced-kicker">Diagnostic</p>
            <h2 className="vc-prefs-section-title">Avancé</h2>
            <p className="vc-prefs-section-desc vc-prefs-advanced-desc">
              Informations techniques pour le diagnostic réseau et le déploiement local.
            </p>
          </div>
        </div>
        <div className="vc-prefs-advanced-hero-badge">
          <Network className="h-4 w-4" strokeWidth={2} />
          <span>{networkMode}</span>
        </div>
      </header>

      <div className="vc-prefs-advanced-flow" aria-label="Architecture des ports">
        <div className="vc-prefs-advanced-flow-node vc-prefs-advanced-flow-node-api">
          <Server className="h-3.5 w-3.5" strokeWidth={2} />
          <span>API</span>
          <strong>{apiPort}</strong>
        </div>
        <span className="vc-prefs-advanced-flow-arrow" aria-hidden="true" />
        <div className="vc-prefs-advanced-flow-node vc-prefs-advanced-flow-node-control">
          <MonitorPlay className="h-3.5 w-3.5" strokeWidth={2} />
          <span>Contrôle</span>
          <strong>{controlPort}</strong>
        </div>
        <span className="vc-prefs-advanced-flow-arrow" aria-hidden="true" />
        <div className="vc-prefs-advanced-flow-node vc-prefs-advanced-flow-node-overlay">
          <Layers className="h-3.5 w-3.5" strokeWidth={2} />
          <span>Overlay</span>
          <strong>{overlayPort}</strong>
        </div>
      </div>

      <div className="vc-prefs-advanced-grid">
        <MetricCard
          id="api-port"
          icon={Server}
          label="Port API"
          value={apiPort}
          hint="Backend Fastify - REST et WebSocket"
          accent="api"
          copyValue={apiPort}
          copiedKey={copiedKey}
          onCopy={handleCopy}
        />
        <MetricCard
          id="network-mode"
          icon={Network}
          label="Mode réseau"
          value={networkMode}
          hint={networkHint}
          accent="network"
          copiedKey={copiedKey}
          onCopy={handleCopy}
        />
        <MetricCard
          id="control-port"
          icon={MonitorPlay}
          label="Port contrôle"
          value={controlPort}
          hint="Interface opérateur et préférences"
          accent="control"
          copyValue={controlPort}
          copiedKey={copiedKey}
          onCopy={handleCopy}
        />
        <MetricCard
          id="overlay-port"
          icon={Layers}
          label="Port overlay"
          value={overlayPort}
          hint="Sortie OBS et overlay transparent"
          accent="overlay"
          copyValue={overlayPort}
          copiedKey={copiedKey}
          onCopy={handleCopy}
        />
        <MetricCard
          id="lan-host"
          icon={Wifi}
          label="Hôte LAN"
          value={lanHost}
          hint="Adresse pour tablettes, OBS et moniteur pasteur"
          accent="network"
          copyValue={lanHost !== 'N/D' ? lanHost : undefined}
          copiedKey={copiedKey}
          onCopy={handleCopy}
        />
        <MetricCard
          id="app-version"
          icon={Package}
          label="Version app"
          value={appVersion ?? 'N/D'}
          hint="Build installé actuellement"
          accent="version"
          copiedKey={copiedKey}
          onCopy={handleCopy}
        />
      </div>

      {networkInfo?.hostname ? (
        <p className="vc-prefs-advanced-hostname">
          Nom d&apos;hôte système : <code>{networkInfo.hostname}</code>
        </p>
      ) : null}

      {isDesktop ? (
        <aside className="vc-prefs-advanced-callout">
          <span className="vc-prefs-advanced-callout-icon" aria-hidden="true">
            <FolderOpen className="h-4 w-4" strokeWidth={2} />
          </span>
          <div>
            <p className="vc-prefs-advanced-callout-title">Données utilisateur</p>
            <p className="vc-prefs-advanced-callout-text">
              Consultez le menu Aide &gt; Dossier de données dans VerseCast Desktop pour
              accéder aux thèmes, agendas et fichiers locaux.
            </p>
          </div>
        </aside>
      ) : null}
    </div>
  )
}

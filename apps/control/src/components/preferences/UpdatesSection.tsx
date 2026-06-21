import { Download, ExternalLink, RefreshCw, Rocket } from 'lucide-react'
import { VERSECAST_RELEASES_URL } from '@verse-cast/shared'
import type { DesktopUpdateStatus } from '../../verse-cast-desktop'
import { useDesktopUpdater } from '../../hooks/useDesktopUpdater'

function formatBytes(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—'
  if (value < 1024) return `${value} o`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} Ko`
  return `${(value / (1024 * 1024)).toFixed(1)} Mo`
}

function formatSpeed(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return ''
  return `${formatBytes(value)}/s`
}

function statusMessage(status: DesktopUpdateStatus | null): string {
  if (!status) {
    return 'Chargement de l\'état des mises à jour…'
  }

  switch (status.phase) {
    case 'unsupported':
      return 'Les mises à jour automatiques sont disponibles uniquement via l\'installateur Windows (GitHub Releases).'
    case 'idle':
      return 'VerseCast vérifie périodiquement les nouvelles versions publiées sur GitHub.'
    case 'checking':
      return 'Recherche d\'une mise à jour en cours…'
    case 'available':
      return `Version ${status.availableVersion ?? '—'} disponible. Téléchargement en cours…`
    case 'downloading':
      return `Téléchargement de la version ${status.availableVersion ?? '—'}…`
    case 'downloaded':
      return `La version ${status.availableVersion ?? '—'} est prête à être installée.`
    case 'not-available':
      return 'Vous utilisez déjà la dernière version publiée.'
    case 'error':
      return status.errorMessage ?? 'Impossible de vérifier les mises à jour pour le moment.'
    default:
      return ''
  }
}

export function UpdatesSection() {
  const { isDesktop, status, checkForUpdates, installUpdate } = useDesktopUpdater()

  if (!isDesktop) {
    return (
      <section className="vc-prefs-about-block">
        <h3 className="vc-prefs-about-heading">
          <Download className="h-3.5 w-3.5 text-[var(--vc-accent)]" strokeWidth={2} />
          Mises à jour
        </h3>
        <p className="vc-prefs-about-text">
          Les mises à jour automatiques sont gérées par l&apos;application bureau VerseCast NDI.
          Installez la version Windows pour recevoir les nouvelles versions depuis GitHub Releases.
        </p>
        <a
          href={VERSECAST_RELEASES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="vc-prefs-about-support-link vc-prefs-update-link"
        >
          Voir les versions sur GitHub
          <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={2} />
        </a>
      </section>
    )
  }

  const busy = status?.phase === 'checking' || status?.phase === 'downloading'
  const canInstall = status?.phase === 'downloaded'
  const showProgress =
    status?.phase === 'downloading' || status?.phase === 'available' || status?.phase === 'downloaded'

  return (
    <section className="vc-prefs-about-block">
      <h3 className="vc-prefs-about-heading">
        <Download className="h-3.5 w-3.5 text-[var(--vc-accent)]" strokeWidth={2} />
        Mises à jour
      </h3>
      <p className="vc-prefs-about-text">{statusMessage(status)}</p>

      {status?.currentVersion ? (
        <p className="vc-prefs-about-version">Version installée : {status.currentVersion}</p>
      ) : null}

      {showProgress && status?.percent != null ? (
        <div className="vc-prefs-update-progress" aria-live="polite">
          <div className="vc-prefs-update-progress-track">
            <div
              className="vc-prefs-update-progress-bar"
              style={{ width: `${Math.min(100, Math.max(0, status.percent))}%` }}
            />
          </div>
          <div className="vc-prefs-update-progress-meta">
            <span>{Math.round(status.percent)} %</span>
            {status.bytesPerSecond ? <span>{formatSpeed(status.bytesPerSecond)}</span> : null}
            {status.transferred != null && status.total != null ? (
              <span>
                {formatBytes(status.transferred)} / {formatBytes(status.total)}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {status?.releaseNotes ? (
        <details className="vc-prefs-update-notes">
          <summary>Nouveautés de la version {status.availableVersion ?? ''}</summary>
          <pre>{status.releaseNotes}</pre>
        </details>
      ) : null}

      <div className="vc-prefs-update-actions">
        <button
          type="button"
          className="vc-btn vc-btn-secondary vc-prefs-ndi-action"
          disabled={busy}
          onClick={() => void checkForUpdates()}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'vc-spin' : ''}`} strokeWidth={2} />
          Vérifier les mises à jour
        </button>

        {canInstall ? (
          <button
            type="button"
            className="vc-btn vc-btn-primary vc-prefs-ndi-action"
            onClick={() => void installUpdate()}
          >
            <Rocket className="h-3.5 w-3.5" strokeWidth={2} />
            Redémarrer et installer
          </button>
        ) : null}

        <a
          href={VERSECAST_RELEASES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="vc-prefs-about-support-link vc-prefs-update-link"
        >
          Releases GitHub
          <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={2} />
        </a>
      </div>
    </section>
  )
}

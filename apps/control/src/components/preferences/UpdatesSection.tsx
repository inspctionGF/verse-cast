import { AlertCircle, Download, ExternalLink, RefreshCw, Rocket } from 'lucide-react'
import { VERSECAST_RELEASES_URL } from '@verse-cast/shared'
import { MarkdownContent } from '../MarkdownContent'
import type { DesktopUpdateStatus } from '../../verse-cast-desktop'
import { useDesktopUpdater } from '../../hooks/useDesktopUpdater'

function formatBytes(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return 'N/D'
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
      return `Version ${status.availableVersion ?? 'N/D'} disponible. Téléchargement en cours…`
    case 'downloading':
      return `Téléchargement de la version ${status.availableVersion ?? 'N/D'}…`
    case 'downloaded':
      return `La version ${status.availableVersion ?? 'N/D'} est prête à être installée.`
    case 'not-available':
      return 'Vous utilisez déjà la dernière version publiée.'
    case 'error':
      return status.errorMessage ?? 'Impossible de vérifier les mises à jour pour le moment.'
    default:
      return ''
  }
}

function isReleaseMissingError(status: DesktopUpdateStatus | null): boolean {
  const message = status?.errorMessage ?? ''
  return status?.phase === 'error' && message.includes('404')
}

function statusTone(status: DesktopUpdateStatus | null): 'idle' | 'progress' | 'ready' | 'error' {
  if (!status) return 'idle'
  if (status.phase === 'error' || status.phase === 'unsupported') return 'error'
  if (status.phase === 'checking' || status.phase === 'available' || status.phase === 'downloading') {
    return 'progress'
  }
  if (status.phase === 'downloaded' || status.phase === 'not-available') return 'ready'
  return 'idle'
}

export function UpdatesSection() {
  const { isDesktop, status, checkForUpdates, installUpdate } = useDesktopUpdater()

  if (!isDesktop) {
    return (
      <section className="vc-prefs-about-block vc-prefs-update-card">
        <div className="vc-prefs-update-head">
          <div className="vc-prefs-update-title">
            <span className="vc-prefs-update-icon">
              <Download className="h-3.5 w-3.5" strokeWidth={2} />
            </span>
            <div>
              <h3 className="vc-prefs-update-heading">Mises à jour</h3>
              <p className="vc-prefs-update-subtitle">
                Disponible dans l&apos;application bureau Windows.
              </p>
            </div>
          </div>
        </div>
        <p className="vc-prefs-about-text vc-prefs-update-message">
          Installez VerseCast NDI pour recevoir les nouvelles versions depuis GitHub Releases.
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
  const tone = statusTone(status)

  return (
    <section className={`vc-prefs-about-block vc-prefs-update-card vc-prefs-update-card-${tone}`}>
      <div className="vc-prefs-update-head">
        <div className="vc-prefs-update-title">
          <span className="vc-prefs-update-icon">
            <Download className="h-3.5 w-3.5" strokeWidth={2} />
          </span>
          <div>
            <h3 className="vc-prefs-update-heading">Mises à jour</h3>
            <p className="vc-prefs-update-subtitle">GitHub Releases · installation automatique</p>
          </div>
        </div>

        {status?.currentVersion ? (
          <span className="vc-prefs-update-version">Version {status.currentVersion}</span>
        ) : null}
      </div>

      <p className="vc-prefs-about-text vc-prefs-update-message">{statusMessage(status)}</p>

      {isReleaseMissingError(status) ? (
        <div className="vc-prefs-update-warning" role="status">
          <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} />
          <div>
            <strong>Aucune release publiée</strong>
            <p>
              Publiez une release GitHub avec l&apos;installateur NSIS et le fichier
              latest.yml, ou lancez npm run dist:desktop:publish avec un GH_TOKEN valide.
            </p>
          </div>
        </div>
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
          <MarkdownContent content={status.releaseNotes} className="vc-prefs-update-notes-body" />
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

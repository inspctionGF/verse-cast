import { Download, RefreshCw } from 'lucide-react'
import { VERSECAST_RELEASES_URL } from '@verse-cast/shared'
import { useDesktopUpdater } from '../../hooks/useDesktopUpdater'
import type { DesktopUpdateStatus } from '../../verse-cast-desktop'
import { MarkdownContent } from '../MarkdownContent'
import { SettingGroup, SettingRow } from './layout'

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`

function describe(status: DesktopUpdateStatus | null): string {
  if (!status) return 'Lecture de l’état…'
  const version = status.availableVersion ?? ''
  switch (status.phase) {
    case 'unsupported':
      return 'Mises à jour automatiques dans la version installée seulement'
    case 'checking':
      return 'Recherche en cours…'
    case 'available':
    case 'downloading': {
      const size = status.transferred != null && status.total ? `, ${megabytes(status.transferred)} sur ${megabytes(status.total)}` : ''
      return `Téléchargement de la version ${version}${size}`
    }
    case 'downloaded':
      return `La version ${version} est prête. VerseCast redémarrera pour l’installer`
    case 'not-available':
      return 'Vous avez la dernière version'
    case 'error':
      return status.errorMessage?.includes('404') ? 'Aucune version publiée pour le moment' : (status.errorMessage ?? 'Vérification impossible')
    default:
      return 'Les nouvelles versions sont recherchées automatiquement'
  }
}

export function UpdatesSection({ appVersion }: { appVersion?: string | null }) {
  const { isDesktop, status, checkForUpdates, installUpdate } = useDesktopUpdater()
  const version = status?.currentVersion ?? appVersion
  const loading = status?.phase === 'checking' || status?.phase === 'available' || status?.phase === 'downloading'

  return (
    <SettingGroup title="Version">
      <SettingRow label={version ? `VerseCast ${version}` : 'VerseCast'} hint={isDesktop ? describe(status) : 'Les mises à jour se font depuis l’application de bureau'}>
        <div className="pf-actions">
          {status?.phase === 'downloaded' ? (
            <button type="button" className="rg-btn pf-primary" onClick={() => void installUpdate()}>
              <Download className="rg-icon-sm" aria-hidden="true" />
              Redémarrer et installer
            </button>
          ) : isDesktop ? (
            <button type="button" className="rg-btn" disabled={loading || status?.phase === 'unsupported'} onClick={() => void checkForUpdates()}>
              <RefreshCw className="rg-icon-sm" aria-hidden="true" />
              Rechercher
            </button>
          ) : null}
          <a className="rg-btn rg-btn-quiet" href={VERSECAST_RELEASES_URL} target="_blank" rel="noopener noreferrer">
            Toutes les versions
          </a>
        </div>
      </SettingRow>
      {status?.phase === 'downloading' && status.percent != null ? (
        <progress className="pf-progress" aria-label="Téléchargement" max={100} value={status.percent} />
      ) : null}
      {status?.releaseNotes ? (
        <details className="pf-notes">
          <summary>Nouveautés de la version {status.availableVersion}</summary>
          <MarkdownContent content={status.releaseNotes} />
        </details>
      ) : null}
    </SettingGroup>
  )
}

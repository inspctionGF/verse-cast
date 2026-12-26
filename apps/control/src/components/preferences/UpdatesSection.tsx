import { Download, RefreshCw } from 'lucide-react'
import { VERSECAST_RELEASES_URL } from '@verse-cast/shared'
import type { DesktopUpdateStatus } from '../../verse-cast-desktop'
import { useAutoDownloadUpdates } from '../../hooks/useAutoDownloadUpdates'
import { useAppPanels } from '../AppPanels'
import { Switch } from '../regie/Switch'
import { downloadProgress, hasUpdate } from '../UpdateDialog'
import { SettingGroup, SettingRow } from './layout'

function describe(status: DesktopUpdateStatus | null): string {
  if (!status) return 'Lecture de l’état…'
  switch (status.phase) {
    case 'unsupported':
      return 'Mises à jour automatiques dans la version installée seulement'
    case 'checking':
      return 'Recherche en cours…'
    case 'available':
      return `La version ${status.availableVersion} est disponible`
    case 'downloading':
      return `Téléchargement de la version ${status.availableVersion} : ${downloadProgress(status)}`
    case 'downloaded':
      return `La version ${status.availableVersion} est prête à installer`
    case 'not-available':
      return 'Vous avez la dernière version'
    case 'error':
      return status.errorMessage?.includes('404') ? 'Aucune version publiée pour le moment' : (status.errorMessage ?? 'Vérification impossible')
    default:
      return 'Les nouvelles versions sont recherchées au démarrage'
  }
}

export function UpdatesSection({ appVersion }: { appVersion?: string | null }) {
  const { updater, openUpdate } = useAppPanels()
  const { isDesktop, status, checkForUpdates } = updater
  const { autoDownload, setAutoDownload } = useAutoDownloadUpdates()
  const version = status?.currentVersion ?? appVersion

  return (
    <SettingGroup title="Version">
      <SettingRow label={version ? `VerseCast ${version}` : 'VerseCast'} hint={isDesktop ? describe(status) : 'Les mises à jour se font depuis l’application de bureau'}>
        <div className="pf-actions">
          {hasUpdate(status) ? (
            <button type="button" className="rg-btn pf-primary" onClick={openUpdate}>
              <Download className="rg-icon-sm" aria-hidden="true" />
              Voir la mise à jour
            </button>
          ) : isDesktop ? (
            <button type="button" className="rg-btn" disabled={status?.phase === 'checking' || status?.phase === 'unsupported'} onClick={() => void checkForUpdates()}>
              <RefreshCw className="rg-icon-sm" aria-hidden="true" />
              Rechercher
            </button>
          ) : null}
          <a className="rg-btn rg-btn-quiet" href={VERSECAST_RELEASES_URL} target="_blank" rel="noopener noreferrer">
            Toutes les versions
          </a>
        </div>
      </SettingRow>
      {isDesktop ? (
        <SettingRow label="Téléchargement automatique" hint="Les nouvelles versions se téléchargent en arrière-plan, sans rien couper">
          <Switch checked={autoDownload} label="Télécharger automatiquement" onChange={setAutoDownload} />
        </SettingRow>
      ) : null}
    </SettingGroup>
  )
}

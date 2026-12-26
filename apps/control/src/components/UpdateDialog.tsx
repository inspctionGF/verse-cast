import { useEffect, useRef } from 'react'
import { Download, RotateCcw, X } from 'lucide-react'
import { VERSECAST_RELEASES_URL } from '@verse-cast/shared'
import { useVerseCastDesktop } from '../hooks/useVerseCastDesktop'
import { formatBytes } from '../lib/format-bytes'
import type { DesktopUpdateStatus } from '../verse-cast-desktop'
import { useAppPanels } from './AppPanels'
import { useDialogs } from './dialogs/DialogsProvider'
import { MarkdownContent } from './MarkdownContent'
import { Tooltip } from './Tooltip'

/** Une version attend une décision, arrive, ou n'a plus qu'à être installée. */
export const hasUpdate = (status: DesktopUpdateStatus | null): status is DesktopUpdateStatus & { phase: 'available' | 'downloading' | 'downloaded' } =>
  status?.phase === 'available' || status?.phase === 'downloading' || status?.phase === 'downloaded'

/** Le titre répète la version, et l'installation se fait ici : ces deux parties ne servent que sur GitHub. */
const readableNotes = (notes: string) =>
  notes
    .replaceAll('\r\n', '\n')
    .replace(/^\s*#{1,2} [^\n]*\n+/, '')
    .replace(/\n#+ Installation\s*\n[\s\S]*$/, '')
    .trim()

export function downloadProgress(status: DesktopUpdateStatus): string {
  const received = status.total ? `${formatBytes(status.transferred ?? 0)} sur ${formatBytes(status.total)}` : 'Connexion…'
  return status.bytesPerSecond ? `${received}, ${formatBytes(status.bytesPerSecond)}/s` : received
}

export function UpdateDialog({ onClose }: { onClose: () => void }) {
  const { status } = useAppPanels().updater
  return hasUpdate(status) ? <OpenUpdateDialog status={status} onClose={onClose} /> : null
}

function OpenUpdateDialog({ status, onClose }: { status: DesktopUpdateStatus; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { downloadUpdate, cancelDownload, installUpdate } = useAppPanels().updater
  // Sans signature Apple, macOS refuse l'installation automatique.
  const manual = useVerseCastDesktop()?.platform === 'darwin'
  const { phase } = status
  const close = () => ref.current?.close()

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])

  const facts = [
    `Vous avez la version ${status.currentVersion}`,
    status.releaseDate ? `publiée le ${new Date(status.releaseDate).toLocaleDateString('fr-FR', { dateStyle: 'long' })}` : '',
    status.total ? formatBytes(status.total) : '',
  ]

  return (
    <dialog ref={ref} className="rg-dialog up" aria-labelledby="up-title" onClose={onClose}>
      <header>
        <div>
          <h2 id="up-title">
            VerseCast {status.availableVersion} {phase === 'downloaded' ? 'est prêt à installer' : 'est disponible'}
          </h2>
          <p>{facts.filter(Boolean).join(' · ')}</p>
        </div>
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={close}>
          <X className="rg-icon" aria-hidden="true" />
        </button>
      </header>

      <div className="up-notes vc-scroll" tabIndex={0} role="region" aria-label="Nouveautés">
        {status.releaseNotes ? <MarkdownContent content={readableNotes(status.releaseNotes)} /> : <p className="pf-hint">Aucune note pour cette version.</p>}
      </div>

      <footer>
        {status.errorMessage ? (
          <p className="pf-error" role="alert">
            {status.errorMessage}
          </p>
        ) : null}
        {phase === 'downloading' ? (
          <>
            <progress className="pf-progress" aria-label="Téléchargement" max={100} value={status.percent ?? 0} />
            <p>{downloadProgress(status)}</p>
          </>
        ) : phase === 'downloaded' ? (
          <p>Le redémarrage coupe la diffusion. Si vous attendez, la mise à jour s’installera à la fermeture de VerseCast.</p>
        ) : null}
        <div className="pf-actions">
          {phase === 'downloading' ? (
            <>
              <button type="button" className="rg-btn rg-btn-quiet" onClick={() => void cancelDownload()}>
                Annuler
              </button>
              <button type="button" className="rg-btn" onClick={close}>
                Continuer en arrière-plan
              </button>
            </>
          ) : (
            <>
              <button type="button" className="rg-btn rg-btn-quiet" onClick={close}>
                Plus tard
              </button>
              {phase === 'downloaded' ? (
                <button type="button" className="rg-btn pf-primary" onClick={() => void installUpdate()}>
                  <RotateCcw className="rg-icon-sm" aria-hidden="true" />
                  Redémarrer et installer
                </button>
              ) : manual ? (
                <a className="rg-btn pf-primary" href={VERSECAST_RELEASES_URL} target="_blank" rel="noopener noreferrer">
                  <Download className="rg-icon-sm" aria-hidden="true" />
                  Ouvrir la page de téléchargement
                </a>
              ) : (
                <button type="button" className="rg-btn pf-primary" onClick={() => void downloadUpdate()}>
                  <Download className="rg-icon-sm" aria-hidden="true" />
                  {status.errorMessage ? 'Réessayer' : 'Télécharger'}
                </button>
              )}
            </>
          )}
        </div>
      </footer>
    </dialog>
  )
}

/** Rappel discret dans la barre du haut : pastille si une version arrive, anneau de progression pendant le téléchargement, puis bouton Installer. */
export function UpdateButton() {
  const { updater, openUpdate } = useAppPanels()
  const { confirm } = useDialogs()
  const { status, installUpdate } = updater
  if (!hasUpdate(status)) return null

  if (status.phase === 'downloaded') {
    const label = `Installer VerseCast ${status.availableVersion}`
    return (
      <Tooltip label={label}>
        <button
          type="button"
          className="rg-btn up-install"
          aria-label={label}
          onClick={() =>
            void confirm({
              title: `Installer VerseCast ${status.availableVersion} ?`,
              message: 'Le redémarrage coupe la diffusion. Si vous attendez, la mise à jour s’installera à la fermeture de VerseCast.',
              confirmLabel: 'Redémarrer et installer',
            }).then((accepted) => (accepted ? installUpdate() : undefined))
          }
        >
          <RotateCcw className="rg-icon-sm" aria-hidden="true" />
          Installer
        </button>
      </Tooltip>
    )
  }

  const percent = status.phase === 'downloading' ? Math.min(100, Math.max(0, Math.round(status.percent ?? 0))) : null
  const label =
    percent !== null
      ? `Téléchargement de la mise à jour : ${percent} %`
      : `VerseCast ${status.availableVersion} est disponible`
  // Anneau de 28 × 28 autour de l'icône ; la longueur visible suit le pourcentage.
  const radius = 11
  const length = 2 * Math.PI * radius
  return (
    <Tooltip label={label}>
      <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet up-button" aria-label={label} onClick={openUpdate}>
        <Download className="rg-icon" aria-hidden="true" />
        {percent !== null ? (
          <svg
            className="up-ring"
            viewBox="0 0 28 28"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <circle className="up-ring-track" cx="14" cy="14" r={radius} />
            <circle
              className="up-ring-value"
              cx="14"
              cy="14"
              r={radius}
              strokeDasharray={length}
              strokeDashoffset={length * (1 - percent / 100)}
            />
          </svg>
        ) : (
          <span className="up-dot" aria-hidden="true" />
        )}
      </button>
    </Tooltip>
  )
}

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ServiceFilePreview, ServiceOpenMode } from '@verse-cast/shared'
import { discardServiceFile, inspectServiceFile, openServiceFile } from '../../lib/api'
import { formatBytes } from '../../lib/format-bytes'
import { useDialogs } from './DialogsProvider'

type OpenFile = (file: File) => Promise<void>

const ServiceFileContext = createContext<OpenFile | null>(null)

/** Ouvre un fichier de service choisi par l'opérateur : résumé d'abord, ajout ensuite. */
export function useServiceFile(): OpenFile {
  const openFile = useContext(ServiceFileContext)
  if (!openFile) throw new Error('useServiceFile doit être utilisé dans ServiceFileProvider')
  return openFile
}

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count > 1 ? many : one}`

export function ServiceFileProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const { confirm } = useDialogs()
  const [preview, setPreview] = useState<ServiceFilePreview | null>(null)
  const waiting = useRef<string | null>(null)

  const show = useCallback((next: ServiceFilePreview | null) => {
    if (waiting.current && waiting.current !== next?.token) discardServiceFile(waiting.current).catch(console.error)
    waiting.current = next?.token ?? null
    setPreview(next)
  }, [])

  const refuse = useCallback(
    (message: string) => void confirm({ title: 'Ouverture impossible', message, confirmLabel: 'Fermer', cancelLabel: null }),
    [confirm],
  )

  const openFile = useCallback<OpenFile>(
    async (file) => {
      try {
        show(await inspectServiceFile(file))
      } catch (error) {
        refuse(error instanceof Error ? error.message : 'Fichier illisible.')
      }
    },
    [show, refuse],
  )

  // Double-clic sur un fichier dans Windows : l'application de bureau l'a déjà confié au serveur.
  useEffect(() => {
    const desktop = window.verseCastDesktop
    if (!desktop?.takeServiceFile) return
    const take = () =>
      void desktop.takeServiceFile().then((result) => {
        if (result?.preview) show(result.preview)
        else if (result?.error) refuse(result.error)
      })
    take()
    return desktop.onServiceFile(take)
  }, [show, refuse])

  return (
    <ServiceFileContext.Provider value={openFile}>
      {children}
      {preview ? (
        <ServiceFileDialog
          key={preview.token}
          preview={preview}
          onCancel={() => show(null)}
          onOpened={(id) => {
            waiting.current = null
            setPreview(null)
            navigate(`/?espace=preparation&agenda=${encodeURIComponent(id)}`)
          }}
        />
      ) : null}
    </ServiceFileContext.Provider>
  )
}

function ServiceFileDialog({ preview, onCancel, onOpened }: { preview: ServiceFilePreview; onCancel: () => void; onOpened: (agendaId: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { existing } = preview

  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal()
  }, [])

  async function open(mode: ServiceOpenMode) {
    setBusy(true)
    setError(null)
    try {
      onOpened((await openServiceFile(preview.token, mode)).agenda.id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Ouverture impossible.')
      setBusy(false)
    }
  }

  const adds = [
    preview.newSongs > 0 ? plural(preview.newSongs, 'nouveau chant', 'nouveaux chants') : '',
    preview.newThemes.length > 0 ? `${preview.newThemes.length > 1 ? 'thèmes' : 'thème'} ${preview.newThemes.join(', ')}` : '',
    preview.mediaCount > 0 ? `${plural(preview.mediaCount, 'média')} (${formatBytes(preview.mediaBytes)})` : '',
  ].filter(Boolean)
  const warnings = [
    preview.missingSongs.length > 0 ? `Chants absents du fichier : ${preview.missingSongs.join(', ')}.` : '',
    preview.missingTranslations.length > 0 ? `Traductions non installées ici : ${preview.missingTranslations.join(', ')}.` : '',
    preview.differentSongs.length > 0 ? `Paroles différentes ici, votre version est gardée : ${preview.differentSongs.join(', ')}.` : '',
  ].filter(Boolean)

  return (
    <dialog
      ref={ref}
      className="rg-dialog rg-service-file"
      aria-labelledby="rg-service-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
    >
      <div className="rg-dialog-body">
        <h2 id="rg-service-title">{preview.name}</h2>
        {preview.description ? <p>{preview.description}</p> : null}
        <p>{preview.itemCount === 0 ? 'Aucun élément.' : `${plural(preview.itemCount, 'élément')}. Rien ne sera projeté.`}</p>
        {adds.length > 0 ? <p>À ajouter ici : {adds.join(', ')}.</p> : null}
        {warnings.length > 0 ? (
          <ul data-warning>
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        ) : null}
        {existing ? (
          <p>
            « {existing.name} » existe déjà ({plural(existing.itemCount, 'élément')}, modifié le {new Date(existing.updatedAt).toLocaleDateString('fr-FR')}).
          </p>
        ) : null}
        {error ? (
          <p role="alert" data-error>
            {error}
          </p>
        ) : null}
        <footer>
          <button type="button" className="rg-btn rg-btn-quiet" disabled={busy} onClick={onCancel}>
            Annuler
          </button>
          {existing ? (
            <button type="button" className="rg-btn rg-btn-danger" disabled={busy} onClick={() => void open('replace')}>
              Remplacer
            </button>
          ) : null}
          <button type="button" className="rg-btn rg-service-go" disabled={busy} onClick={() => void open('copy')}>
            {busy ? 'Ouverture…' : existing ? 'Ouvrir comme copie' : 'Ouvrir'}
          </button>
        </footer>
      </div>
    </dialog>
  )
}

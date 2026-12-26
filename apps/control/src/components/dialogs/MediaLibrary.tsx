import { useCallback, useEffect, useRef, useState } from 'react'
import { ExternalLink, Play, Trash2, Upload, X } from 'lucide-react'
import type { MediaItem, OnlineMedia } from '@verse-cast/shared'
import { deleteMedia, fetchMedia, importOnlineMedia } from '../../lib/api'
import { uploadMedia } from '../../lib/upload-image'
import { SegmentField } from '../design/fields'
import { MediaThumb } from '../MediaThumb'
import { useDialogs } from './DialogsProvider'
import { OnlineLibrary } from './OnlineLibrary'

type Filter = 'all' | 'image' | 'video'

const megabytes = (size: number) => `${(size / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} Mo`
const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`

/** Images et vidéos de l'église, fonds fournis, et recherche en ligne. `onClose` reçoit l'adresse choisie, ou `null`. */
export function MediaLibrary({ onClose }: { onClose: (url: string | null) => void }) {
  const { confirm } = useDialogs()
  const ref = useRef<HTMLDialogElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const chosenRef = useRef<string | null>(null)
  const [tab, setTab] = useState<'own' | 'online'>('own')
  const [filter, setFilter] = useState<Filter>('all')
  const [items, setItems] = useState<MediaItem[] | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [found, setFound] = useState<OnlineMedia | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const own = items?.filter((item) => !item.bundled) ?? []
  const shown = items?.filter((item) => filter === 'all' || item.kind === filter) ?? []
  const current = items?.find((item) => item.url === selected)

  const reload = useCallback(async () => setItems((await fetchMedia()).media), [])
  const attempt = useCallback(async (action: () => Promise<string | null>) => {
    setBusy(true)
    setMessage(null)
    try {
      const text = await action()
      if (text) setMessage({ text, error: false })
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'Action impossible.', error: true })
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
    void attempt(async () => {
      await reload()
      return null
    })
  }, [attempt, reload])

  const choose = (url: string) => {
    chosenRef.current = url
    ref.current?.close()
  }

  const upload = (files: File[]) =>
    attempt(async () => {
      let last: string | null = null
      try {
        for (const [index, file] of files.entries()) {
          setMessage({ text: `Copie de « ${file.name} » (${index + 1} / ${files.length})…`, error: false })
          last = await uploadMedia(file)
        }
      } finally {
        await reload()
      }
      setSelected(last)
      return `${plural(files.length, 'média')} ajouté${files.length > 1 ? 's' : ''}.`
    })

  /** Copie le média en ligne ; `use` le choisit aussitôt. */
  const download = (media: OnlineMedia, use: boolean) => {
    if (busy) return
    void attempt(async () => {
      setMessage({ text: media.kind === 'video' ? 'Téléchargement de la vidéo, cela peut prendre une minute…' : 'Téléchargement…', error: false })
      const { url } = await importOnlineMedia(media.id)
      if (use) {
        choose(url)
        return null
      }
      await reload()
      setSelected(url)
      setTab('own')
      return 'Ajouté à vos médias.'
    })
  }

  const remove = async (item: MediaItem) => {
    if (!(await confirm({ title: `Supprimer « ${item.name} » ?`, message: 'Le fichier sera effacé de cet ordinateur.', confirmLabel: 'Supprimer', danger: true }))) return
    await attempt(async () => {
      const { deleted } = await deleteMedia([item.url])
      await reload()
      if (selected === item.url) setSelected(null)
      return deleted > 0 ? 'Média supprimé.' : 'Média gardé : il est utilisé.'
    })
  }

  const removeAll = async () => {
    const used = own.filter((item) => item.usedBy.length > 0).length
    const accepted = await confirm({
      title: 'Supprimer tous vos médias ?',
      message: used > 0 ? `${plural(used, 'média')} en service sur un thème ou une sortie ${used > 1 ? 'seront gardés' : 'sera gardé'}.` : 'Les fonds fournis restent disponibles.',
      confirmLabel: 'Tout supprimer',
      danger: true,
    })
    if (!accepted) return
    await attempt(async () => {
      const { deleted, kept } = await deleteMedia()
      await reload()
      setSelected(null)
      return `${deleted} supprimé${deleted > 1 ? 's' : ''}${kept > 0 ? `, ${kept} gardé${kept > 1 ? 's' : ''}` : ''}.`
    })
  }

  const online = tab === 'online'
  const credit = online ? found && { author: found.author, url: found.pageUrl } : current?.credit

  return (
    <dialog ref={ref} className="rg-dialog rg-media" aria-labelledby="rg-media-title" onClose={() => onClose(chosenRef.current)}>
      <header>
        <h2 id="rg-media-title">Médiathèque</h2>
        <SegmentField
          label="Origine des médias"
          value={tab}
          options={[
            { value: 'own', label: 'Mes médias' },
            { value: 'online', label: 'Chercher en ligne' },
          ]}
          onChange={(value) => {
            setTab(value)
            setMessage(null)
          }}
        />
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={() => ref.current?.close()}>
          <X className="rg-icon" />
        </button>
      </header>

      {online ? (
        <OnlineLibrary busy={busy} selected={found} onSelect={setFound} onUse={(media) => download(media, true)} />
      ) : (
        <>
          <div className="rg-media-bar">
            <SegmentField
              label="Filtrer les médias"
              value={filter}
              options={[
                { value: 'all', label: 'Tout' },
                { value: 'image', label: 'Images' },
                { value: 'video', label: 'Vidéos' },
              ]}
              onChange={setFilter}
            />
            <span className="rg-spacer" />
            <button type="button" className="rg-btn" disabled={busy} data-tip="Images, ou vidéos MP4 et WebM" onClick={() => fileRef.current?.click()}>
              <Upload className="rg-icon-sm" aria-hidden="true" />
              Ajouter des fichiers
            </button>
            <button type="button" className="rg-btn rg-btn-danger" disabled={busy || own.length === 0} onClick={() => void removeAll()}>
              <Trash2 className="rg-icon-sm" aria-hidden="true" />
              Tout supprimer
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/mp4,video/webm"
              multiple
              hidden
              onChange={(event) => {
                const files = [...(event.target.files ?? [])]
                event.target.value = ''
                if (files.length > 0) void upload(files)
              }}
            />
          </div>
          <ul className="rg-media-grid vc-scroll">
            {items && shown.length === 0 ? <li className="rg-empty">Aucune vidéo. Ajoutez un fichier MP4 ou WebM, ou cherchez en ligne.</li> : null}
            {shown.map((item) => (
              <li key={item.url} data-selected={item.url === selected || undefined}>
                <button type="button" aria-pressed={item.url === selected} onClick={() => setSelected(item.url)} onDoubleClick={() => choose(item.url)}>
                  <MediaThumb url={item.url} />
                  {item.kind === 'video' ? (
                    <b>
                      <Play className="rg-icon-sm" aria-hidden="true" />
                      Vidéo
                    </b>
                  ) : null}
                  <span>{item.name}</span>
                  <small>{item.bundled ? 'Fond fourni' : item.usedBy.length > 0 ? 'En service' : megabytes(item.size)}</small>
                </button>
                {item.bundled ? null : (
                  <button
                    type="button"
                    className="rg-btn rg-btn-icon"
                    aria-label={`Supprimer ${item.name}`}
                    data-tip={item.usedBy.length > 0 ? `Utilisé par ${item.usedBy.join(', ')}` : 'Supprimer'}
                    disabled={busy || item.usedBy.length > 0}
                    onClick={() => void remove(item)}
                  >
                    <Trash2 className="rg-icon-sm" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <footer>
        <p className={message?.error ? 'rg-error-text' : 'rg-hint'} role="status">
          {message?.text ?? (online ? (found?.title ?? 'Sélectionnez un résultat.') : (current?.name ?? 'Sélectionnez un média.'))}
          {!message && credit ? (
            <a href={credit.url} target="_blank" rel="noreferrer">
              {' '}
              par {credit.author} <ExternalLink className="rg-icon-sm" aria-hidden="true" />
            </a>
          ) : null}
        </p>
        <button type="button" className="rg-btn rg-btn-quiet" onClick={() => ref.current?.close()}>
          Annuler
        </button>
        {online ? (
          <button type="button" className="rg-btn" disabled={busy || !found} onClick={() => found && download(found, false)}>
            Ajouter à mes médias
          </button>
        ) : null}
        <button type="button" className="rg-btn" disabled={busy || (online ? !found : !current)} onClick={() => (online ? found && download(found, true) : current && choose(current.url))}>
          Utiliser
        </button>
      </footer>
    </dialog>
  )
}

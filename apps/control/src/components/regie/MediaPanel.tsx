import { useCallback, useEffect, useState } from 'react'
import { ImageOff, Images, Play, Search } from 'lucide-react'
import type { MediaItem, MediaLayer } from '@verse-cast/shared'
import { fetchMedia } from '../../lib/api'
import { useSessionState } from '../../hooks/useSessionState'
import { SegmentField } from '../design/fields'
import { useDialogs } from '../dialogs/DialogsProvider'
import { MediaThumb } from '../MediaThumb'

interface MediaPanelProps {
  /** Média préparé ; `null` : retour au fond du thème, `undefined` : rien de préparé. */
  pending: MediaLayer | null | undefined
  /** Média à l'antenne sur la sortie suivie. */
  live: MediaLayer | null
  disabled: boolean
  onChoose: (media: MediaLayer | null) => void
}

type Kind = 'all' | 'video' | 'image'
type Light = '1' | '0.7' | '0.4'

const KINDS = [
  { value: 'all', label: 'Tout' },
  { value: 'video', label: 'Vidéos' },
  { value: 'image', label: 'Images' },
] as const
const FITS = [
  { value: 'cover', label: 'Remplir' },
  { value: 'contain', label: 'Entier' },
] as const
const LIGHTS = [
  { value: '1', label: '100 %' },
  { value: '0.7', label: '70 %' },
  { value: '0.4', label: '40 %' },
] as const

const fold = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Couche média : un clic prépare le fond, le texte garde sa place. */
export function MediaPanel({ pending, live, disabled, onChoose }: MediaPanelProps) {
  const { pickImage } = useDialogs()
  const [items, setItems] = useState<MediaItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState('')
  const [kind, setKind] = useSessionState<Kind>('media-kind', 'all')
  const [fit, setFit] = useSessionState<MediaLayer['fit']>('media-fit', 'cover')
  const [light, setLight] = useSessionState<Light>('media-light', '1')

  const reload = useCallback(
    () =>
      fetchMedia()
        .then(({ media }) => {
          setItems(media)
          setError(null)
        })
        .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Médiathèque indisponible.')),
    [],
  )
  useEffect(() => void reload(), [reload])

  const query = fold(filter.trim())
  const shown = items?.filter((item) => (kind === 'all' || item.kind === kind) && fold(item.name).includes(query)) ?? []
  const current = pending === undefined ? live : pending

  const choose = (url: string) => onChoose({ url, fit, opacity: Number(light) })
  const adjust = (change: Partial<MediaLayer>) => {
    if (current && !disabled) onChoose({ ...current, ...change })
  }
  const openLibrary = async () => {
    const url = await pickImage()
    void reload()
    if (url) choose(url)
  }

  return (
    <>
      <div className="rg-nav-tools">
        <div className="rg-field">
          <Search className="rg-icon-sm" aria-hidden="true" />
          <input type="search" value={filter} placeholder="Nom du média" aria-label="Rechercher un média" onChange={(event) => setFilter(event.target.value)} />
        </div>
        <SegmentField label="Filtrer les médias" value={kind} options={KINDS} onChange={setKind} />
        <div className="rg-song-tools">
          <button type="button" className="rg-btn" disabled={disabled} data-tip="Ajouter des fichiers ou chercher en ligne" onClick={() => void openLibrary()}>
            <Images className="rg-icon-sm" aria-hidden="true" />
            Médiathèque
          </button>
          <button type="button" className="rg-btn" disabled={disabled || !current} data-tip="Revenir au fond du thème" onClick={() => onChoose(null)}>
            <ImageOff className="rg-icon-sm" aria-hidden="true" />
            Retirer
          </button>
        </div>
      </div>
      {error ? (
        <p className="rg-empty">{error}</p>
      ) : items && shown.length === 0 ? (
        <p className="rg-empty">Aucun média. Ajoutez un fichier depuis la médiathèque.</p>
      ) : (
        <ul className="rg-media-grid rg-media-panel vc-scroll">
          {shown.map((item) => {
            const cued = pending?.url === item.url
            const onAir = live?.url === item.url
            return (
              <li key={item.url} data-cued={cued || undefined} data-on-air={onAir || undefined}>
                <button type="button" disabled={disabled} aria-pressed={cued} data-tip={item.name} onClick={() => choose(item.url)}>
                  <MediaThumb url={item.url} />
                  {item.kind === 'video' ? (
                    <b>
                      <Play className="rg-icon-sm" aria-hidden="true" />
                      Vidéo
                    </b>
                  ) : null}
                  <span>{item.name}</span>
                  {cued || onAir ? <small>{[onAir ? 'Programme' : '', cued ? 'Aperçu' : ''].filter(Boolean).join(' · ')}</small> : null}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <div className="rg-media-options">
        <span>Cadrage</span>
        <SegmentField
          label="Cadrage"
          value={fit}
          options={FITS}
          onChange={(value) => {
            setFit(value)
            adjust({ fit: value })
          }}
        />
        <span>Luminosité</span>
        <SegmentField
          label="Luminosité"
          value={light}
          options={LIGHTS}
          onChange={(value) => {
            setLight(value)
            adjust({ opacity: Number(value) })
          }}
        />
      </div>
    </>
  )
}

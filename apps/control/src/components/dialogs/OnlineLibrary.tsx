import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ExternalLink, KeyRound, Play, Search } from 'lucide-react'
import { MEDIA_SOURCES, type MediaKind, type MediaSourceId, type OnlineMedia } from '@verse-cast/shared'
import { fetchLibrarySources, saveLibraryKey, searchOnlineMedia } from '../../lib/api'
import { SegmentField } from '../design/fields'
import { useDialogs } from './DialogsProvider'

/** Le deuxième mot sert à Wikimedia, surtout décrit en anglais. */
const IDEAS: Array<{ label: string; english: string }> = [
  { label: 'Ciel et nuages', english: 'clouds sky timelapse' },
  { label: 'Lever de soleil', english: 'sunrise sky landscape' },
  { label: 'Montagnes', english: 'mountain landscape' },
  { label: 'Océan', english: 'ocean waves' },
  { label: 'Forêt', english: 'forest landscape trees' },
  { label: 'Étoiles', english: 'stars milky way' },
  { label: 'Croix', english: 'christian cross' },
  { label: 'Bougies', english: 'candles burning' },
  { label: 'Blé', english: 'wheat field' },
  { label: 'Haïti', english: 'Haiti landscape' },
]

interface OnlineLibraryProps {
  busy: boolean
  selected: OnlineMedia | null
  onSelect: (media: OnlineMedia | null) => void
  /** Choix confirmé par un double-clic. */
  onUse: (media: OnlineMedia) => void
}

/** Recherche de photos et de vidéos libres. Un média choisi est copié sur l'ordinateur : il marche ensuite hors ligne. */
export function OnlineLibrary({ busy, selected, onSelect, onUse }: OnlineLibraryProps) {
  const { confirm } = useDialogs()
  const [ready, setReady] = useState<Partial<Record<MediaSourceId, boolean>>>({})
  const [sourceId, setSourceId] = useState<MediaSourceId>('commons')
  const [kind, setKind] = useState<MediaKind>('image')
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState<{ query: string; page: number } | null>(null)
  const [results, setResults] = useState<OnlineMedia[]>([])
  const [ended, setEnded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [key, setKey] = useState('')
  const source = MEDIA_SOURCES.find((item) => item.id === sourceId)!
  const needsKey = ready[sourceId] === false

  const applySources = useCallback((sources: Array<{ id: MediaSourceId; ready: boolean }>) => setReady(Object.fromEntries(sources.map((item) => [item.id, item.ready]))), [])
  const fail = (reason: unknown) => setError(reason instanceof Error ? reason.message : 'Recherche impossible.')

  useEffect(() => {
    fetchLibrarySources()
      .then((data) => applySources(data.sources))
      .catch(fail)
  }, [applySources])

  useEffect(() => {
    if (!search || needsKey) return
    let cancelled = false
    setLoading(true)
    setError(null)
    searchOnlineMedia(sourceId, search.query, kind, search.page)
      .then((data) => {
        if (cancelled) return
        setResults((current) => (search.page === 1 ? data.results : [...current, ...data.results.filter((item) => !current.some((known) => known.id === item.id))]))
        setEnded(data.results.length === 0)
      })
      .catch((reason: unknown) => {
        if (!cancelled) fail(reason)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [search, sourceId, kind, needsKey])

  const restart = () => {
    setResults([])
    setEnded(false)
    setError(null)
    onSelect(null)
    setSearch((current) => current && { ...current, page: 1 })
  }
  const start = (query: string) => {
    setResults([])
    onSelect(null)
    setSearch({ query, page: 1 })
  }

  const submitKey = async (event: FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError(null)
    try {
      applySources((await saveLibraryKey(sourceId, key.trim())).sources)
      setKey('')
    } catch (reason) {
      fail(reason)
    } finally {
      setLoading(false)
    }
  }
  const forgetKey = async () => {
    if (!(await confirm({ title: `Oublier la clé ${source.label} ?`, message: 'Les médias déjà ajoutés restent disponibles.', confirmLabel: 'Oublier', danger: true }))) return
    try {
      applySources((await saveLibraryKey(sourceId, null)).sources)
      restart()
    } catch (reason) {
      fail(reason)
    }
  }

  return (
    <>
      <div className="rg-media-bar rg-online-bar">
        <SegmentField
          label="Site"
          value={sourceId}
          options={MEDIA_SOURCES.map((item) => ({ value: item.id, label: item.label }))}
          onChange={(value) => {
            setSourceId(value)
            restart()
          }}
        />
        <SegmentField
          label="Type de média"
          value={kind}
          options={[
            { value: 'image', label: 'Photos' },
            { value: 'video', label: 'Vidéos' },
          ]}
          onChange={(value) => {
            setKind(value)
            restart()
          }}
        />
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (typed.trim()) start(typed.trim())
          }}
        >
          <div className="rg-field">
            <Search className="rg-icon-sm" aria-hidden="true" />
            <input type="search" value={typed} maxLength={100} placeholder="Rechercher…" aria-label="Rechercher un média en ligne" disabled={needsKey} onChange={(event) => setTyped(event.target.value)} />
          </div>
          <button type="submit" className="rg-btn" disabled={needsKey || !typed.trim()}>
            Chercher
          </button>
        </form>
      </div>

      {needsKey ? (
        <form className="rg-online-key" onSubmit={(event) => void submitKey(event)}>
          <KeyRound className="rg-icon-lg" aria-hidden="true" />
          <h3>{source.label} demande une clé gratuite</h3>
          <ol>
            <li>
              Créez un compte sur{' '}
              <a href={source.keyUrl!} target="_blank" rel="noreferrer">
                {source.label} <ExternalLink className="rg-icon-sm" aria-hidden="true" />
              </a>
              .
            </li>
            <li>Copiez la clé API affichée sur leur page.</li>
            <li>Collez-la ici, une seule fois.</li>
          </ol>
          <div>
            <div className="rg-field">
              <input type="password" autoComplete="off" value={key} maxLength={200} placeholder="Clé API" aria-label={`Clé ${source.label}`} onChange={(event) => setKey(event.target.value)} />
            </div>
            <button type="submit" className="rg-btn" disabled={loading || key.trim().length < 8}>
              {loading ? 'Vérification…' : 'Enregistrer'}
            </button>
          </div>
          {error ? <p className="rg-error-text">{error}</p> : null}
          <p className="rg-hint">En attendant, Wikimedia fonctionne sans clé.</p>
        </form>
      ) : (
        <div className="rg-online-results vc-scroll">
          <div className="rg-online-ideas" role="group" aria-label="Idées de recherche">
            {IDEAS.map((idea) => (
              <button
                key={idea.label}
                type="button"
                className="rg-btn"
                onClick={() => {
                  setTyped(idea.label)
                  start(sourceId === 'commons' ? idea.english : idea.label)
                }}
              >
                {idea.label}
              </button>
            ))}
          </div>
          {error ? <p className="rg-error-text">{error}</p> : null}
          {!search ? <p className="rg-empty">Cherchez un mot ou choisissez une idée. Le média sera copié sur cet ordinateur et marchera sans internet.</p> : null}
          {search && !loading && !error && results.length === 0 ? <p className="rg-empty">Aucun résultat. {sourceId === 'commons' ? 'Essayez un mot anglais : Wikimedia est surtout décrit en anglais.' : 'Essayez un autre mot.'}</p> : null}
          <ul className="rg-media-grid">
            {results.map((item) => (
              <li key={item.id} data-selected={item.id === selected?.id || undefined}>
                <button type="button" aria-pressed={item.id === selected?.id} disabled={busy} data-tip={item.title} onClick={() => onSelect(item)} onDoubleClick={() => onUse(item)}>
                  <img src={item.thumb} alt="" width={16} height={9} loading="lazy" referrerPolicy="no-referrer" />
                  {item.kind === 'video' ? (
                    <b>
                      <Play className="rg-icon-sm" aria-hidden="true" />
                      {item.seconds} s
                    </b>
                  ) : null}
                  <span>{item.title}</span>
                  <small>{item.author}</small>
                </button>
              </li>
            ))}
          </ul>
          {loading ? <p className="rg-empty">Recherche…</p> : null}
          {search && !loading && results.length > 0 && !ended ? (
            <button type="button" className="rg-btn rg-online-more" onClick={() => setSearch({ ...search, page: search.page + 1 })}>
              Voir plus
            </button>
          ) : null}
          <p className="rg-hint rg-online-credit">
            <a href={source.homeUrl} target="_blank" rel="noreferrer">
              {source.credit}
            </a>
            {source.keyUrl ? (
              <button type="button" onClick={() => void forgetKey()}>
                Oublier ma clé
              </button>
            ) : null}
          </p>
        </div>
      )}
    </>
  )
}

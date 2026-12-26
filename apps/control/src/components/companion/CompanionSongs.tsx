import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, BookOpenText, Search } from 'lucide-react'
import type { SongCue, SongSlide, SongSummary } from '@verse-cast/shared'
import { NO_SONGBOOK } from '../../lib/songbooks'
import { fetchCompanionSong, fetchCompanionSongbooks, searchCompanionSongs, type CompanionSongbook } from '../../lib/companion-api'
import { Switch } from '../regie/Switch'
import { CompanionProposal } from './CompanionProposal'
import { CompanionRow } from './CompanionRow'

const SEARCH_DELAY_MS = 220
/** Lignes créées d'un coup : un recueil de mille chants s'ouvre aussi vite qu'un petit. */
const PAGE_SIZE = 40

export interface SongActions {
  token: string
  disabled: boolean
  /** Change avec le nombre de lignes des sorties : les diapositives sont relues. */
  cut: string
  previewSong?: SongCue
  liveSong?: SongCue
  /** Paroles et traduction ensemble. */
  dual: boolean
  onDualChange: (dual: boolean) => void
  onPick: (song: SongCue, title: string) => void
}

interface CompanionSongSlidesProps extends SongActions {
  songId: string
  onBack?: () => void
  onQueue: (song: SongCue, title: string) => void
}

/** Toutes les diapositives du chant : on saute au refrain d'un seul geste. */
export function CompanionSongSlides({ token, songId, cut, disabled, previewSong, liveSong, dual, onDualChange, onPick, onBack, onQueue }: CompanionSongSlidesProps) {
  const [song, setSong] = useState<{ id: string; title: string; slides: SongSlide[] } | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    setFailed(false)
    fetchCompanionSong(token, songId)
      .then((data) => {
        if (!cancelled) setSong({ id: songId, ...data })
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [token, songId, cut])

  const loaded = song?.id === songId ? song : null
  const bilingual = loaded?.slides.some((slide) => slide.translation)
  const isAt = (cue: SongCue | undefined, slide: number) => cue?.id === songId && cue.slide === slide

  return (
    <section>
      <div className="cp-crumb">
        {onBack ? (
          <button type="button" aria-label="Retour aux chants" onClick={onBack}>
            <ArrowLeft className="rg-icon-lg" />
          </button>
        ) : null}
        <h2>{loaded?.title ?? (failed ? 'Chant introuvable' : 'Ouverture du chant…')}</h2>
        {loaded ? (
          <button type="button" className="cp-chip" disabled={disabled} onClick={() => onQueue({ id: songId, slide: 0 }, loaded.title)}>
            Au déroulé
          </button>
        ) : null}
      </div>
      {bilingual ? (
        <div className="cp-languages cp-inset">
          <span className="cp-toggle">
            <span>Montrer la traduction</span>
            <Switch checked={dual} label="Montrer la traduction des paroles" onChange={onDualChange} />
          </span>
        </div>
      ) : null}
      <ul>
        {loaded?.slides.map((slide, index) => (
          <CompanionRow
            key={index}
            mark={index + 1}
            title={slide.label}
            text={slide.text}
            state={isAt(liveSong, index) ? 'program' : isAt(previewSong, index) ? 'preview' : undefined}
            disabled={disabled}
            onPick={() => onPick({ id: songId, slide: index }, loaded.title)}
          />
        ))}
      </ul>
    </section>
  )
}

/** Les recueils, puis les chants de l'un d'eux, puis les diapositives. Une recherche porte sur le recueil ouvert, sinon sur toute la bibliothèque. */
export function CompanionSongs(props: SongActions & { onQueue: (song: SongCue, title: string) => void }) {
  const { token, disabled, onQueue } = props
  const [query, setQuery] = useState('')
  const [shelf, setShelf] = useState<CompanionSongbook[] | null>(null)
  const [book, setBook] = useState<CompanionSongbook | null>(null)
  const [found, setFound] = useState<{ bookId: string | null; songs: SongSummary[] } | null>(null)
  const [shown, setShown] = useState(PAGE_SIZE)
  const [openId, setOpenId] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [proposing, setProposing] = useState(false)
  const [sent, setSent] = useState(false)
  const topRef = useRef<HTMLDivElement>(null)
  const returnTo = useRef(0)
  const search = query.trim()
  const bookId = book?.id ?? null
  const songs = found && found.bookId === bookId ? found.songs : null

  // Relus à chaque retour : la régie a pu ajouter un recueil ou un chant entre-temps.
  useEffect(() => {
    if (openId || book) return
    let cancelled = false
    fetchCompanionSongbooks(token)
      .then(({ songbooks, unfiled }) => {
        if (cancelled) return
        setShelf([...songbooks, ...(unfiled > 0 ? [{ id: NO_SONGBOOK, name: 'Sans recueil', songCount: unfiled }] : [])])
        setFailed(false)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [token, openId, book])

  useEffect(() => {
    if (openId) return
    if (!search && !bookId) {
      setFound(null)
      return
    }
    let cancelled = false
    const timer = window.setTimeout(
      () => {
        searchCompanionSongs(token, search, bookId)
          .then((data) => {
            if (cancelled) return
            setFound({ bookId, songs: data.songs })
            setFailed(false)
          })
          .catch(() => {
            if (!cancelled) setFailed(true)
          })
      },
      search ? SEARCH_DELAY_MS : 0,
    )
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [token, search, bookId, openId])

  const scrollTo = (top: number) => topRef.current?.parentElement?.scrollTo(0, top)
  // En quittant un chant, la liste reprend là où elle était.
  useLayoutEffect(() => {
    if (!openId) scrollTo(returnTo.current)
  }, [openId])

  function restart() {
    setShown(PAGE_SIZE)
    returnTo.current = 0
    scrollTo(0)
  }

  function changeQuery(next: string) {
    setQuery(next)
    restart()
  }

  function openBook(next: CompanionSongbook | null) {
    setBook(next)
    changeQuery('')
  }

  function openSong(id: string) {
    returnTo.current = topRef.current?.parentElement?.scrollTop ?? 0
    setOpenId(id)
  }

  if (proposing) {
    return (
      <CompanionProposal
        token={token}
        onClose={(done) => {
          setProposing(false)
          setSent(done)
        }}
      />
    )
  }
  if (openId) return <CompanionSongSlides {...props} songId={openId} onBack={() => setOpenId(null)} />

  const place = book ? `dans « ${book.name} »` : 'dans la bibliothèque'
  return (
    <>
      <div ref={topRef} className="cp-search">
        <label>
          <Search className="rg-icon" aria-hidden="true" />
          <input
            type="search"
            value={query}
            placeholder={book ? 'Numéro, titre ou paroles' : 'Titre, auteur ou paroles'}
            aria-label={`Chercher un chant ${place}`}
            onChange={(event) => changeQuery(event.target.value)}
          />
        </label>
        {book ? null : (
          <button type="button" className="cp-chip" onClick={() => setProposing(true)}>
            Proposer un chant
          </button>
        )}
        {sent ? <p role="status">Chant envoyé. La régie va le relire.</p> : null}
      </div>
      <section>
        {book ? (
          <div className="cp-crumb">
            <button type="button" aria-label="Retour aux recueils" onClick={() => openBook(null)}>
              <ArrowLeft className="rg-icon-lg" />
            </button>
            <h2>{book.name}</h2>
          </div>
        ) : search ? null : (
          <h2>Recueils</h2>
        )}
        {failed ? (
          <p className="cp-empty">La bibliothèque ne répond pas.</p>
        ) : !book && !search ? (
          shelf?.length === 0 ? (
            <p className="cp-empty">La bibliothèque est vide. Les chants s’ajoutent à la régie.</p>
          ) : (
            <ul>
              {shelf?.map((item) => (
                <CompanionRow
                  key={item.id}
                  mark={<BookOpenText className="rg-icon" aria-hidden="true" />}
                  title={item.name}
                  text={`${item.songCount} chant${item.songCount > 1 ? 's' : ''}`}
                  disabled={false}
                  onPick={() => openBook(item)}
                />
              ))}
            </ul>
          )
        ) : songs === null ? (
          <p className="cp-empty">{search ? 'Recherche…' : 'Ouverture du recueil…'}</p>
        ) : songs.length === 0 ? (
          <p className="cp-empty">{search ? `Aucun chant ne correspond à « ${search} » ${place}.` : 'Ce recueil est vide.'}</p>
        ) : (
          <>
            <ul>
              {songs.slice(0, shown).map((song) => (
                <CompanionRow
                  key={song.id}
                  isSong
                  mark={song.number}
                  title={song.title}
                  text={song.books ?? song.author ?? song.excerpt}
                  state={props.liveSong?.id === song.id ? 'program' : undefined}
                  disabled={disabled}
                  onPick={() => openSong(song.id)}
                  onQueue={() => onQueue({ id: song.id, slide: 0 }, song.title)}
                />
              ))}
            </ul>
            {shown < songs.length ? <MoreRows key={shown} onReach={() => setShown(shown + PAGE_SIZE)} /> : null}
          </>
        )}
      </section>
    </>
  )
}

/** Repère de fin de liste : la suite se prépare avant qu'on l'atteigne. */
function MoreRows({ onReach }: { onReach: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const reach = useRef(onReach)
  reach.current = onReach
  useEffect(() => {
    const element = ref.current!
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && reach.current(), {
      root: element.closest('.cp-list'),
      rootMargin: '800px 0px',
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return <div ref={ref} style={{ height: 1 }} />
}

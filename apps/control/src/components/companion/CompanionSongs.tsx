import { useEffect, useState } from 'react'
import { ArrowLeft, Search } from 'lucide-react'
import type { SongCue, SongSlide, SongSummary } from '@verse-cast/shared'
import { fetchCompanionSong, searchCompanionSongs } from '../../lib/companion-api'
import { Switch } from '../regie/Switch'
import { CompanionProposal } from './CompanionProposal'
import { CompanionRow } from './CompanionRow'

const SEARCH_DELAY_MS = 220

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
          <span>Montrer la traduction</span>
          <Switch checked={dual} label="Montrer la traduction des paroles" onChange={onDualChange} />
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

/** Toute la bibliothèque, puis les diapositives du chant ouvert. */
export function CompanionSongs(props: SongActions & { onQueue: (song: SongCue, title: string) => void }) {
  const { token, disabled, onQueue } = props
  const [query, setQuery] = useState('')
  const [songs, setSongs] = useState<SongSummary[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [proposing, setProposing] = useState(false)
  const [sent, setSent] = useState(false)

  // Relue à chaque retour à la liste : la régie a pu ajouter un chant entre-temps.
  useEffect(() => {
    if (openId) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      searchCompanionSongs(token, query.trim())
        .then((data) => {
          if (cancelled) return
          setSongs(data.songs)
          setFailed(false)
        })
        .catch(() => {
          if (!cancelled) setFailed(true)
        })
    }, SEARCH_DELAY_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [token, query, openId])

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

  return (
    <>
      <div className="cp-search">
        <label>
          <Search className="rg-icon" aria-hidden="true" />
          <input type="search" value={query} placeholder="Titre, auteur ou paroles" aria-label="Chercher un chant" onChange={(event) => setQuery(event.target.value)} />
        </label>
        <button type="button" className="cp-chip" onClick={() => setProposing(true)}>
          Proposer un chant
        </button>
        {sent ? <p role="status">Chant envoyé. La régie va le relire.</p> : null}
      </div>
      <section>
        {failed ? (
          <p className="cp-empty">La bibliothèque ne répond pas.</p>
        ) : songs?.length === 0 ? (
          <p className="cp-empty">{query.trim() ? `Aucun chant ne contient « ${query.trim()} ».` : 'La bibliothèque est vide. Les chants s’ajoutent à la régie.'}</p>
        ) : (
          <ul>
            {songs?.map((song) => (
              <CompanionRow
                key={song.id}
                isSong
                title={song.title}
                text={song.author ?? song.excerpt}
                state={props.liveSong?.id === song.id ? 'program' : undefined}
                disabled={disabled}
                onPick={() => setOpenId(song.id)}
                onQueue={() => onQueue({ id: song.id, slide: 0 }, song.title)}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

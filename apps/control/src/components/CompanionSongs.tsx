import { useEffect, useState } from 'react'
import { Music } from 'lucide-react'
import type { SongSlide, SongSummary } from '@verse-cast/shared'
import { fetchCompanionSong, searchCompanionSongs } from '../lib/companion-api'

const SEARCH_DELAY_MS = 220

interface CompanionSongResultsProps {
  token: string
  query: string
  disabled: boolean
  onPick: (song: SongSummary) => void
}

export function CompanionSongResults({ token, query, disabled, onPick }: CompanionSongResultsProps) {
  const [songs, setSongs] = useState<SongSummary[]>([])

  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(() => {
      searchCompanionSongs(token, query.trim())
        .then((data) => {
          if (!cancelled) setSongs(data.songs)
        })
        .catch(() => {
          if (!cancelled) setSongs([])
        })
    }, SEARCH_DELAY_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [token, query])

  if (songs.length === 0) return null
  return (
    <section>
      <p className="vc-companion-section-label">
        <Music className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        Chants
      </p>
      <ul className="vc-companion-result-grid">
        {songs.map((song) => (
          <li key={song.id}>
            <button type="button" className="vc-companion-result-tile vc-companion-result-tile-wide" disabled={disabled} onClick={() => onPick(song)}>
              <span className="vc-companion-search-ref">{song.title}</span>
              <span className="vc-companion-search-snippet" data-song>{song.excerpt}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

interface CompanionSongSlidesProps {
  token: string
  songId: string
  /** Diapositive préparée, puis celle à l'antenne. */
  previewSlide: number | null
  liveSlide: number | null
  disabled: boolean
  onPick: (slide: number, title: string) => void
}

/** Toutes les diapositives du chant : on saute au refrain d'un seul geste. */
export function CompanionSongSlides({ token, songId, previewSlide, liveSlide, disabled, onPick }: CompanionSongSlidesProps) {
  const [song, setSong] = useState<{ id: string; title: string; slides: SongSlide[] } | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchCompanionSong(token, songId)
      .then((data) => {
        if (!cancelled) setSong({ id: songId, ...data })
      })
      .catch(() => {
        if (!cancelled) setSong(null)
      })
    return () => {
      cancelled = true
    }
  }, [token, songId])

  if (song?.id !== songId) return null
  return (
    <section>
      <p className="vc-companion-section-label">
        <Music className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        {song.title}
      </p>
      <ul className="vc-companion-result-grid">
        {song.slides.map((slide, index) => (
          <li key={index}>
            <button
              type="button"
              className={`vc-companion-result-tile vc-companion-result-tile-wide${previewSlide === index ? ' vc-companion-result-tile-active' : ''}`}
              disabled={disabled}
              onClick={() => onPick(index, song.title)}
            >
              <span className="vc-companion-search-ref">
                {slide.label}
                {liveSlide === index ? ' · à l’antenne' : ''}
              </span>
              <span className="vc-companion-search-snippet" data-song>{slide.text}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

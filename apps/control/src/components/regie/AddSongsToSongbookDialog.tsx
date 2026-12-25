import { useEffect, useRef, useState } from 'react'
import { Plus, Search, X } from 'lucide-react'
import type { Songbook, SongSummary } from '@verse-cast/shared'
import { fetchSongbook, fetchSongs } from '../../lib/api'

interface AddSongsToSongbookDialogProps {
  songbook: Songbook
  busy: boolean
  onAdd: (songIds: string[]) => Promise<void>
  onCreateNew: () => void
  onClose: () => void
}

export function AddSongsToSongbookDialog({ songbook, busy, onAdd, onCreateNew, onClose }: AddSongsToSongbookDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SongSummary[] | null>(null)
  const [existing, setExisting] = useState<Set<string>>(new Set())
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchSongbook(songbook.id)
      .then((detail) => {
        if (!cancelled) setExisting(new Set(detail.songs.map((song) => song.id)))
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [songbook.id])

  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(
      () => {
        fetchSongs(query.trim())
          .then((data) => {
            if (!cancelled) setResults(data.songs)
          })
          .catch((reason: unknown) => {
            if (!cancelled) setError(reason instanceof Error ? reason.message : 'Recherche impossible.')
          })
      },
      query ? 160 : 0,
    )
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query])

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const add = async () => {
    if (selected.size === 0 || saving) return
    setSaving(true)
    setError(null)
    try {
      await onAdd([...selected])
      ref.current?.close()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Ajout impossible.')
      setSaving(false)
    }
  }

  return (
    <dialog ref={ref} className="rg-dialog rg-pick-dialog" aria-labelledby="rg-pick-title" onClose={onClose}>
      <div className="rg-dialog-body">
        <header>
          <h2 id="rg-pick-title">Ajouter des chants à « {songbook.name} »</h2>
          <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={() => ref.current?.close()}>
            <X className="rg-icon" />
          </button>
        </header>
        <div className="rg-pick-tools">
          <div className="rg-field">
            <Search className="rg-icon-sm" aria-hidden="true" />
            <input
              type="search"
              value={query}
              placeholder="Rechercher dans la bibliothèque"
              aria-label="Rechercher un chant à ajouter"
              autoFocus
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <button
            type="button"
            className="rg-btn"
            disabled={busy}
            onClick={() => {
              ref.current?.close()
              onCreateNew()
            }}
          >
            <Plus className="rg-icon-sm" aria-hidden="true" />
            Nouveau chant
          </button>
        </div>
        {error ? <p className="rg-error-text">{error}</p> : null}
        {results === null ? (
          <p className="rg-empty">Chargement…</p>
        ) : results.length === 0 ? (
          <p className="rg-empty">Aucun chant ne correspond.</p>
        ) : (
          <ul className="rg-pick-list vc-scroll">
            {results.map((song) => {
              const already = existing.has(song.id)
              const checked = selected.has(song.id)
              return (
                <li key={song.id}>
                  <label className="rg-pick-row" data-disabled={already || undefined}>
                    <input type="checkbox" checked={already || checked} disabled={already || busy || saving} onChange={() => toggle(song.id)} />
                    <span className="rg-pick-info">
                      <strong>{song.title}</strong>
                      <small>{already ? 'Déjà dans ce recueil' : [song.author, song.excerpt].filter(Boolean).join(' · ')}</small>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        )}
        <footer className="rg-pick-foot">
          <span className="rg-hint">{selected.size > 0 ? `${selected.size} chant(s) sélectionné(s)` : 'Cochez les chants à ajouter.'}</span>
          <button type="button" className="rg-btn rg-btn-quiet" onClick={() => ref.current?.close()}>
            Annuler
          </button>
          <button type="button" className="rg-btn" disabled={selected.size === 0 || saving || busy} onClick={() => void add()}>
            {saving ? 'Ajout…' : 'Ajouter'}
          </button>
        </footer>
      </div>
    </dialog>
  )
}

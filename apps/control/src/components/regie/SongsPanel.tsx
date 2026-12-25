import { useRef, useState } from 'react'
import { ChartColumn, ListPlus, Pencil, Plus, Search, Upload } from 'lucide-react'
import type { Song, SongInput, SongSummary, ThemeConfig } from '@verse-cast/shared'
import { formatRelativeTime } from '../../lib/companion-verse-utils'
import { SongEditor } from './SongEditor'
import { SongUsageDialog } from './SongUsageDialog'

interface SongsPanelProps {
  songs: SongSummary[] | null
  query: string
  openSongId: string | null
  busy: boolean
  theme: ThemeConfig
  onQueryChange: (query: string) => void
  onOpen: (id: string) => void
  onQueue: (id: string) => void
  onLoadSong: (id: string) => Promise<Song | null>
  onSave: (id: string | null, input: SongInput) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onImport: (files: File[]) => void
}

export function SongsPanel({
  songs,
  query,
  openSongId,
  busy,
  theme,
  onQueryChange,
  onOpen,
  onQueue,
  onLoadSong,
  onSave,
  onDelete,
  onImport,
}: SongsPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState<Song | 'new' | null>(null)
  const [reporting, setReporting] = useState(false)

  return (
    <>
      <div className="rg-nav-tools">
        <div className="rg-field">
          <Search className="rg-icon-sm" aria-hidden="true" />
          <input
            type="search"
            value={query}
            placeholder="Titre, auteur ou paroles"
            aria-label="Rechercher un chant"
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </div>
        <div className="rg-song-tools">
          <button type="button" className="rg-btn" onClick={() => setEditing('new')}>
            <Plus className="rg-icon-sm" aria-hidden="true" />
            Nouveau
          </button>
          <button
            type="button"
            className="rg-btn"
            disabled={busy}
            title="Importer des fichiers Word, RTF, texte, LRC ou .ldsong"
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="rg-icon-sm" aria-hidden="true" />
            Importer
          </button>
          <button
            type="button"
            className="rg-btn rg-btn-icon"
            title="Chants utilisés et rapport CCLI"
            aria-label="Chants utilisés et rapport CCLI"
            onClick={() => setReporting(true)}
          >
            <ChartColumn className="rg-icon-sm" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".docx,.rtf,.txt,.lrc,.ldsong"
            multiple
            hidden
            onChange={(event) => {
              const files = [...(event.target.files ?? [])]
              event.target.value = ''
              if (files.length > 0) onImport(files)
            }}
          />
        </div>
      </div>

      {songs === null ? null : songs.length === 0 ? (
        <p className="rg-empty">
          {query.trim()
            ? `Aucun chant ne contient « ${query.trim()} ».`
            : 'La bibliothèque est vide. Créez un chant ou importez vos fichiers Word ou texte.'}
        </p>
      ) : (
        <ul className="rg-books vc-scroll">
          {songs.map((song) => (
            <li key={song.id} className="rg-song">
              <button
                type="button"
                className="rg-row rg-row-tall"
                data-current={openSongId === song.id || undefined}
                title={song.excerpt}
                onClick={() => onOpen(song.id)}
              >
                <span className="rg-row-title">{song.title}</span>
                <span className="rg-row-sub">
                  {[song.author ?? song.excerpt, song.lastUsedAt ? `chanté ${formatRelativeTime(song.lastUsedAt).toLowerCase()}` : ''].filter(Boolean).join(' · ')}
                </span>
              </button>
              <button
                type="button"
                className="rg-btn rg-btn-icon rg-btn-quiet"
                title="Ajouter au déroulé"
                aria-label={`Ajouter ${song.title} au déroulé`}
                disabled={busy}
                onClick={() => onQueue(song.id)}
              >
                <ListPlus className="rg-icon-sm" />
              </button>
              <button
                type="button"
                className="rg-btn rg-btn-icon rg-btn-quiet"
                title="Modifier"
                aria-label={`Modifier ${song.title}`}
                disabled={busy}
                onClick={() => void onLoadSong(song.id).then((loaded) => loaded && setEditing(loaded))}
              >
                <Pencil className="rg-icon-sm" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {reporting ? <SongUsageDialog onClose={() => setReporting(false)} /> : null}
      {editing ? (
        <SongEditor
          song={editing === 'new' ? null : editing}
          theme={theme}
          onSave={onSave}
          onDelete={onDelete}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  )
}

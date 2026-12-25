import { useEffect, useRef, useState } from 'react'
import { ChartColumn, ListPlus, Pencil, Plus, Search, Upload } from 'lucide-react'
import { SERVICE_DRAG_TYPE } from '../../lib/service-items'
import { DEFAULT_LINES_PER_SLIDE, tidyLyrics, type Song, type SongInput, type SongProposal, type SongSummary, type ThemeConfig } from '@verse-cast/shared'
import { detectEasyWorship } from '../../lib/api'
import { formatRelativeTime } from '../../lib/companion-verse-utils'
import { useDialogs } from '../dialogs/DialogsProvider'
import { SongEditor } from './SongEditor'
import { SongUsageDialog } from './SongUsageDialog'

/** L'import EasyWorship n'est proposé qu'une fois. */
const EASYWORSHIP_KEY = 'verse-cast:easyworship-vu'

interface SongsPanelProps {
  songs: SongSummary[] | null
  query: string
  openSongId: string | null
  busy: boolean
  theme: ThemeConfig
  onQueryChange: (query: string) => void
  onOpen: (id: string) => void
  onQueue: (id: string) => void
  /** Le bouton d'ajout et le glisser visent le service en préparation. */
  toService: boolean
  onLoadSong: (id: string) => Promise<Song | null>
  onSave: (id: string | null, input: SongInput) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onImport: (files: File[]) => void
  onImportEasyWorship: () => Promise<boolean>
  proposals: SongProposal[]
  onRefuseProposal: (id: string) => Promise<void>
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
  toService,
  onLoadSong,
  onSave,
  onDelete,
  onImport,
  onImportEasyWorship,
  proposals,
  onRefuseProposal,
}: SongsPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState<Song | 'new' | null>(null)
  const [reporting, setReporting] = useState(false)
  const [reviewing, setReviewing] = useState<SongProposal | null>(null)
  const [easyWorship, setEasyWorship] = useState(false)
  const { confirm } = useDialogs()

  useEffect(() => {
    if (localStorage.getItem(EASYWORSHIP_KEY)) return
    detectEasyWorship()
      .then(({ found }) => setEasyWorship(found))
      .catch(() => undefined)
  }, [])

  const closeEasyWorship = () => {
    localStorage.setItem(EASYWORSHIP_KEY, '1')
    setEasyWorship(false)
  }

  const refuse = async (proposal: SongProposal) => {
    const accepted = await confirm({ title: `Refuser « ${proposal.title} » ?`, message: 'La proposition sera effacée.', confirmLabel: 'Refuser', danger: true })
    if (accepted) await onRefuseProposal(proposal.id)
  }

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
            title="Importer des fichiers Word, PowerPoint, RTF, texte, LRC ou .ldsong, ou Songs.db et SongWords.db d’EasyWorship"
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
            accept=".docx,.pptx,.rtf,.txt,.lrc,.ldsong,.db"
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

      {easyWorship ? (
        <div className="rg-song-notice">
          <p>EasyWorship est sur cet ordinateur. Voulez-vous reprendre ses chants ?</p>
          <button type="button" className="rg-btn" disabled={busy} onClick={() => void onImportEasyWorship().then((done) => done && closeEasyWorship())}>
            Importer
          </button>
          <button type="button" className="rg-btn rg-btn-quiet" onClick={closeEasyWorship}>
            Non merci
          </button>
        </div>
      ) : null}
      {proposals.length > 0 ? (
        <ul className="rg-song-notice" aria-label="Chants proposés depuis un téléphone">
          {proposals.map((proposal) => (
            <li key={proposal.id}>
              <p>
                <strong>{proposal.title}</strong> proposé{proposal.from ? ` par ${proposal.from}` : ' depuis un téléphone'}
              </p>
              <button type="button" className="rg-btn" onClick={() => setReviewing(proposal)}>
                Relire
              </button>
              <button type="button" className="rg-btn rg-btn-quiet" onClick={() => void refuse(proposal)}>
                Refuser
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {songs === null ? null : songs.length === 0 ? (
        <p className="rg-empty">
          {query.trim()
            ? `Aucun chant ne contient « ${query.trim()} ».`
            : 'La bibliothèque est vide. Créez un chant ou importez vos fichiers Word ou texte.'}
        </p>
      ) : (
        <ul className="rg-books vc-scroll">
          {songs.map((song) => (
            <li
              key={song.id}
              className="rg-song"
              draggable={toService}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'copyMove'
                event.dataTransfer.setData(SERVICE_DRAG_TYPE, JSON.stringify({ reference: song.title, translation: '', dual: true, song: { id: song.id, slide: 0 } }))
              }}
            >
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
                title={toService ? 'Ajouter au service' : 'Ajouter au déroulé'}
                aria-label={`Ajouter ${song.title} au ${toService ? 'service' : 'déroulé'}`}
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
      {reviewing ? (
        <SongEditor
          song={null}
          initial={{ title: reviewing.title, ...tidyLyrics(reviewing.lyrics).details, lyrics: tidyLyrics(reviewing.lyrics).lyrics, arrangement: [], linesPerSlide: DEFAULT_LINES_PER_SLIDE }}
          theme={theme}
          onSave={async (id, input) => {
            await onSave(id, input)
            await onRefuseProposal(reviewing.id)
          }}
          onDelete={onDelete}
          onClose={() => setReviewing(null)}
        />
      ) : null}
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

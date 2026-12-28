import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowLeft, BookOpenText, ChartColumn, ChevronRight, FolderMinus, LibraryBig, ListPlus, Pencil, Plus, Search, Upload } from 'lucide-react'
import { SERVICE_DRAG_TYPE } from '../../lib/service-items'
import {
  DEFAULT_LINES_PER_SLIDE,
  tidyLyrics,
  type Song,
  type Songbook,
  type SongbookInput,
  type SongInput,
  type SongOutput,
  type SongProposal,
  type SongSummary,
  type ThemeConfig,
} from '@verse-cast/shared'
import { detectEasyWorship } from '../../lib/api'
import { formatRelativeTime } from '../../lib/companion-verse-utils'
import { NO_SONGBOOK } from '../../lib/songbooks'
import { useDialogs } from '../dialogs/DialogsProvider'
import { AddSongsToSongbookDialog } from './AddSongsToSongbookDialog'
import { SongbooksDialog } from './SongbooksDialog'
import { SongUsageDialog } from './SongUsageDialog'

/** Chargé à la première ouverture : l'éditeur de texte ne ralentit pas le démarrage de la régie. */
const SongEditor = lazy(() => import('./SongEditor').then((module) => ({ default: module.SongEditor })))

/** L'import EasyWorship n'est proposé qu'une fois. */
const EASYWORSHIP_KEY = 'verse-cast:easyworship-vu'

export interface SongbookActions {
  items: Songbook[]
  /** Nombre de chants qui ne sont dans aucun recueil. */
  unfiled: number
  activeId: string | null
  setActive: (id: string | null) => void
  create: (input: SongbookInput) => Promise<Songbook>
  update: (id: string, input: SongbookInput) => Promise<Songbook>
  remove: (id: string) => Promise<void>
  addSongs: (id: string, songIds: string[]) => Promise<void>
  removeSong: (id: string, songId: string) => Promise<void>
}

interface SongsPanelProps {
  songs: SongSummary[] | null
  query: string
  openSongId: string | null
  busy: boolean
  theme: ThemeConfig
  outputs: SongOutput[]
  followedId: string
  recueils: SongbookActions
  onQueryChange: (query: string) => void
  onOpen: (id: string) => void
  onQueue: (id: string) => void
  /** Le bouton d'ajout et le glisser visent le service en préparation. */
  toService: boolean
  onLoadSong: (id: string) => Promise<Song | null>
  onSave: (id: string | null, input: SongInput, songbookIds?: string[]) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onOpenImport: () => void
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
  outputs,
  followedId,
  recueils,
  onQueryChange,
  onOpen,
  onQueue,
  toService,
  onLoadSong,
  onSave,
  onDelete,
  onOpenImport,
  onImportEasyWorship,
  proposals,
  onRefuseProposal,
}: SongsPanelProps) {
  const [editing, setEditing] = useState<Song | 'new' | null>(null)
  const [membership, setMembership] = useState<string[]>([])
  const [reporting, setReporting] = useState(false)
  const [reviewing, setReviewing] = useState<SongProposal | null>(null)
  const [managing, setManaging] = useState(false)
  const [addingBook, setAddingBook] = useState<Songbook | null>(null)
  const [easyWorship, setEasyWorship] = useState(false)
  const { confirm } = useDialogs()

  const activeBook = recueils.items.find((book) => book.id === recueils.activeId) ?? null
  const searching = query.trim() !== ''
  const shelf = !searching && !recueils.activeId
  const bookName = activeBook?.name ?? 'Sans recueil'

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

  const openEditor = (song: Song | null) => {
    setMembership(song?.songbookIds ?? (activeBook ? [activeBook.id] : []))
    setEditing(song ?? 'new')
  }

  const openLoadedSong = (id: string) => {
    void onLoadSong(id).then((loaded) => loaded && openEditor(loaded))
  }

  const refuse = async (proposal: SongProposal) => {
    const accepted = await confirm({ title: `Refuser « ${proposal.title} » ?`, message: 'La proposition sera effacée.', confirmLabel: 'Refuser', danger: true })
    if (accepted) await onRefuseProposal(proposal.id)
  }

  const toggleRecueil = (id: string) =>
    setMembership((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))

  return (
    <>
      <div className="rg-nav-tools">
        <div className="rg-field">
          <Search className="rg-icon-sm" aria-hidden="true" />
          <input
            type="search"
            value={query}
            placeholder="Chercher dans tous les chants"
            data-tip="Titre, auteur ou paroles, dans tous les recueils"
            aria-label="Rechercher un chant"
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </div>
        <div className="rg-songbook-bar">
          {searching ? (
            <span className="rg-songbook-title">{!songs ? 'Recherche…' : songs.length === 500 ? '500 premiers résultats' : `${songs.length} résultat${songs.length > 1 ? 's' : ''}`}</span>
          ) : shelf ? (
            <span className="rg-songbook-title">Recueils</span>
          ) : (
            <button type="button" className="rg-btn rg-btn-quiet rg-songbook-back" data-tip="Retour aux recueils" onClick={() => recueils.setActive(null)}>
              <ArrowLeft className="rg-icon-sm" aria-hidden="true" />
              <span>{bookName}</span>
            </button>
          )}
          <button
            type="button"
            className="rg-btn rg-btn-icon"
            data-tip="Gérer les recueils"
            aria-label="Gérer les recueils"
            disabled={busy}
            onClick={() => setManaging(true)}
          >
            <LibraryBig className="rg-icon-sm" />
          </button>
          <button
            type="button"
            className="rg-btn rg-btn-icon"
            data-tip="Ajouter des chants au recueil"
            aria-label="Ajouter des chants au recueil"
            disabled={busy || !activeBook}
            onClick={() => activeBook && setAddingBook(activeBook)}
          >
            <ListPlus className="rg-icon-sm" />
          </button>
        </div>
        <div className="rg-song-tools">
          <button type="button" className="rg-btn" onClick={() => openEditor(null)}>
            <Plus className="rg-icon-sm" aria-hidden="true" />
            Nouveau
          </button>
          <button
            type="button"
            className="rg-btn"
            disabled={busy}
            data-tour="song-import"
            data-tip="Importer des recueils depuis le catalogue, ou des fichiers Word, PowerPoint, RTF, texte, LRC, .ldsong, .vpc, .json ou bases EasyWorship"
            onClick={onOpenImport}
          >
            <Upload className="rg-icon-sm" aria-hidden="true" />
            Importer
          </button>
          <button
            type="button"
            className="rg-btn rg-btn-icon"
            data-tip="Chants utilisés et rapport CCLI"
            aria-label="Chants utilisés et rapport CCLI"
            onClick={() => setReporting(true)}
          >
            <ChartColumn className="rg-icon-sm" />
          </button>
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
              <button
                type="button"
                className="rg-btn"
                onClick={() => {
                  setMembership(activeBook ? [activeBook.id] : [])
                  setReviewing(proposal)
                }}
              >
                Relire
              </button>
              <button type="button" className="rg-btn rg-btn-quiet" onClick={() => void refuse(proposal)}>
                Refuser
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {shelf ? (
        recueils.items.length === 0 && recueils.unfiled === 0 ? (
          <p className="rg-empty">La bibliothèque est vide. Créez un chant ou importez un recueil.</p>
        ) : (
          <ul className="rg-books vc-scroll" aria-label="Recueils">
            {[
              ...recueils.items.map(({ id, name, songCount }) => ({ id, name, count: songCount })),
              ...(recueils.unfiled > 0 ? [{ id: NO_SONGBOOK, name: 'Sans recueil', count: recueils.unfiled }] : []),
            ].map(({ id, name, count }) => (
              <li key={id}>
                <button type="button" className="rg-row rg-shelf-row" data-tip={name} onClick={() => recueils.setActive(id)}>
                  <BookOpenText className="rg-icon-sm" aria-hidden="true" />
                  <span className="rg-row-title">{name}</span>
                  <span className="rg-row-meta">{count}</span>
                  <ChevronRight className="rg-icon-sm" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )
      ) : songs === null ? null : songs.length === 0 ? (
        <p className="rg-empty">
          {searching
            ? `Aucun chant ne contient « ${query.trim()} ».`
            : activeBook
              ? `Le recueil « ${activeBook.name} » est vide. Ajoutez des chants ou créez-en un.`
              : 'Tous les chants sont dans un recueil.'}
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
                data-tip={song.excerpt}
                onClick={() => onOpen(song.id)}
              >
                <span className="rg-row-title">
                  {song.number !== undefined ? <span className="rg-song-number">{song.number}</span> : null}
                  {song.title}
                </span>
                <span className="rg-row-sub">
                  {[song.books, song.author ?? song.excerpt, song.lastUsedAt ? `chanté ${formatRelativeTime(song.lastUsedAt).toLowerCase()}` : ''].filter(Boolean).join(' · ')}
                </span>
              </button>
              <button
                type="button"
                className="rg-btn rg-btn-icon rg-btn-quiet"
                data-tip={toService ? 'Ajouter au service' : 'Ajouter au déroulé'}
                aria-label={`Ajouter ${song.title} au ${toService ? 'service' : 'déroulé'}`}
                disabled={busy}
                onClick={() => onQueue(song.id)}
              >
                <ListPlus className="rg-icon-sm" />
              </button>
              <button
                type="button"
                className="rg-btn rg-btn-icon rg-btn-quiet"
                data-tip="Modifier"
                aria-label={`Modifier ${song.title}`}
                disabled={busy}
                onClick={() => openLoadedSong(song.id)}
              >
                <Pencil className="rg-icon-sm" />
              </button>
              {activeBook && !searching ? (
                <button
                  type="button"
                  className="rg-btn rg-btn-icon rg-btn-quiet"
                  data-tip={`Retirer de « ${activeBook.name} »`}
                  aria-label={`Retirer ${song.title} de ${activeBook.name}`}
                  disabled={busy}
                  onClick={() => void recueils.removeSong(activeBook.id, song.id)}
                >
                  <FolderMinus className="rg-icon-sm" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {reporting ? <SongUsageDialog onClose={() => setReporting(false)} /> : null}
      {managing ? (
        <SongbooksDialog
          songbooks={recueils.items}
          activeId={recueils.activeId}
          busy={busy}
          onSelect={recueils.setActive}
          onCreate={recueils.create}
          onUpdate={recueils.update}
          onDelete={recueils.remove}
          onAddSongs={(id) => {
            const book = recueils.items.find((item) => item.id === id)
            if (book) {
              setManaging(false)
              setAddingBook(book)
            }
          }}
          onImport={() => {
            setManaging(false)
            onOpenImport()
          }}
          onClose={() => setManaging(false)}
        />
      ) : null}
      {addingBook ? (
        <AddSongsToSongbookDialog
          songbook={addingBook}
          busy={busy}
          onAdd={(songIds) => recueils.addSongs(addingBook.id, songIds)}
          onCreateNew={() => {
            setAddingBook(null)
            setMembership([addingBook.id])
            setEditing('new')
          }}
          onClose={() => setAddingBook(null)}
        />
      ) : null}
      <Suspense fallback={null}>
        {reviewing ? (
          <SongEditor
            song={null}
            initial={{ title: reviewing.title, ...tidyLyrics(reviewing.lyrics).details, lyrics: tidyLyrics(reviewing.lyrics).lyrics, arrangement: [], linesPerSlide: DEFAULT_LINES_PER_SLIDE }}
            theme={theme}
            outputs={outputs}
            followedId={followedId}
            recueils={{ songbooks: recueils.items, selected: membership, onToggle: toggleRecueil }}
            onSave={async (id, input) => {
              await onSave(id, input, membership)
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
            outputs={outputs}
            followedId={followedId}
            recueils={{ songbooks: recueils.items, selected: membership, onToggle: toggleRecueil }}
            onSave={(id, input) => onSave(id, input, membership)}
            onDelete={onDelete}
            onClose={() => setEditing(null)}
          />
        ) : null}
      </Suspense>
    </>
  )
}

import { useEffect, useRef, useState } from 'react'
import { BookPlus, Check, CircleAlert, Download, Trash2, Upload, X } from 'lucide-react'
import type { BibleImportResult, CatalogImportResponse, CatalogResponse, SongbookImportResult, TaskProgress, Translation } from '@verse-cast/shared'
import { deleteImportedBible, fetchCatalog, importBibleFile, importCatalog, importSongbookFile } from '../../lib/api'
import { formatBytes } from '../../lib/format-bytes'
import { useDialogs } from '../dialogs/DialogsProvider'
import { TaskProgressBar } from '../TaskProgressBar'
import { SongPrepare } from './SongPrepare'

export type ImportTab = 'songbooks' | 'prepare' | 'bibles'

interface ImportDialogProps {
  initialTab?: ImportTab
  translations: Translation[]
  busy: boolean
  onClose: () => void
  /** Recharge chants, recueils et traductions après un import du catalogue. */
  onImported: (result: CatalogImportResponse) => Promise<void> | void
  /** Recharge les traductions après un import local ou une suppression. */
  onBiblesChanged: () => Promise<void> | void
  onUseBible: (code: string) => void
  onUseSongbook: (id: string) => void
  onImportLocalSongs: (files: File[]) => Promise<void> | void
}

const statusLabel: Record<BibleImportResult['status'], string> = {
  imported: 'Importée',
  updated: 'Mise à jour',
  exists: 'Déjà présente',
  error: 'Refusée',
}

export function ImportDialog({
  initialTab = 'songbooks',
  translations,
  busy,
  onClose,
  onImported,
  onBiblesChanged,
  onUseBible,
  onUseSongbook,
  onImportLocalSongs,
}: ImportDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const songFileRef = useRef<HTMLInputElement>(null)
  const bibleFileRef = useRef<HTMLInputElement>(null)
  const aliveRef = useRef(true)
  const { confirm } = useDialogs()
  const [tab, setTab] = useState<ImportTab>(initialTab)
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState<TaskProgress | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectedSongbooks, setSelectedSongbooks] = useState<Set<string>>(new Set())
  const [selectedBibles, setSelectedBibles] = useState<Set<string>>(new Set())
  const [songbookResults, setSongbookResults] = useState<SongbookImportResult[]>([])
  const [bibleResults, setBibleResults] = useState<BibleImportResult[]>([])

  useEffect(() => {
    aliveRef.current = true
    if (ref.current && !ref.current.open) ref.current.showModal()
    return () => {
      aliveRef.current = false
    }
  }, [])

  const loadCatalog = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchCatalog()
      if (aliveRef.current) setCatalog(data)
    } catch (reason) {
      if (aliveRef.current) setError(reason instanceof Error ? reason.message : 'Catalogue en ligne injoignable.')
    } finally {
      if (aliveRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    void loadCatalog()
  }, [])

  const toggle = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) =>
    setter((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const downloadSelected = async () => {
    const songbooks = [...selectedSongbooks]
    const bibles = [...selectedBibles]
    if (songbooks.length + bibles.length === 0 || importing) return
    setImporting(true)
    setProgress({ task: 'catalog', label: 'Préparation du téléchargement…', fraction: 0 })
    setError(null)
    try {
      const response = await importCatalog({ songbooks, bibles }, (next) => {
        if (aliveRef.current) setProgress(next)
      })
      if (aliveRef.current) {
        setSongbookResults((current) => [...response.songbooks, ...current])
        setBibleResults((current) => [...response.bibles, ...current])
        setSelectedSongbooks(new Set())
        setSelectedBibles(new Set())
      }
      await onImported(response)
      await loadCatalog()
    } catch (reason) {
      if (aliveRef.current) setError(reason instanceof Error ? reason.message : 'Import impossible.')
    } finally {
      if (aliveRef.current) {
        setImporting(false)
        setProgress(null)
      }
    }
  }

  /** Chants en JSON : le résultat reste affiché, avec les chants écartés. `true` si au moins un fichier est lu. */
  const importCollections = async (files: File[]): Promise<boolean> => {
    const collected: SongbookImportResult[] = []
    for (const file of files) {
      try {
        collected.push(...(await importSongbookFile(file)).results)
      } catch (reason) {
        collected.push({ filename: file.name, imported: 0, linked: 0, alreadyPresent: 0, error: reason instanceof Error ? reason.message : 'Fichier illisible.' })
      }
    }
    if (aliveRef.current) setSongbookResults((current) => [...collected, ...current])
    const read = collected.some((result) => !result.error)
    if (read) await onImported({ songbooks: collected, bibles: [] })
    return read
  }

  const importPasted = async (text: string): Promise<boolean> => {
    if (importing) return false
    setImporting(true)
    setError(null)
    try {
      return await importCollections([new File([text], 'Réponse collée.json', { type: 'application/json' })])
    } catch (reason) {
      if (aliveRef.current) setError(reason instanceof Error ? reason.message : 'Import impossible.')
      return false
    } finally {
      if (aliveRef.current) setImporting(false)
    }
  }

  const importLocalSongs = async (files: File[]) => {
    if (files.length === 0 || importing) return
    setImporting(true)
    setError(null)
    const collections = files.filter((file) => /\.json$/i.test(file.name))
    const others = files.filter((file) => !collections.includes(file))
    try {
      if (collections.length > 0) await importCollections(collections)
      if (others.length > 0) await onImportLocalSongs(others)
      if (collections.length === 0) ref.current?.close()
    } catch (reason) {
      if (aliveRef.current) {
        setError(reason instanceof Error ? reason.message : 'Import impossible.')
        setImporting(false)
      }
    } finally {
      if (aliveRef.current) setImporting(false)
    }
  }

  const importLocalBibles = async (files: File[]) => {
    if (files.length === 0 || importing) return
    setImporting(true)
    setError(null)
    const collected: BibleImportResult[] = []
    try {
      for (const file of files) {
        try {
          const response = await importBibleFile(file)
          collected.push(...response.results)
        } catch (reason) {
          collected.push({ filename: file.name, status: 'error', message: reason instanceof Error ? reason.message : 'Fichier illisible.' })
        }
      }
      if (aliveRef.current) setBibleResults((current) => [...collected, ...current])
      await onBiblesChanged()
      await loadCatalog()
    } catch (reason) {
      if (aliveRef.current) setError(reason instanceof Error ? reason.message : 'Import impossible.')
    } finally {
      if (aliveRef.current) setImporting(false)
    }
  }

  const removeTranslation = (translation: Translation) =>
    void confirm({
      title: `Supprimer « ${translation.name} » ?`,
      message: 'Cette traduction importée sera retirée de VerseCast. La base livrée n’est pas modifiée.',
      confirmLabel: 'Supprimer',
      danger: true,
    }).then(
      (accepted) =>
        accepted &&
        void (async () => {
          try {
            await deleteImportedBible(translation.code)
            await onBiblesChanged()
            await loadCatalog()
          } catch (reason) {
            if (aliveRef.current) setError(reason instanceof Error ? reason.message : 'Suppression impossible.')
          }
        })(),
    )

  const songbooks = catalog?.songbooks ?? []
  const bibles = catalog?.bibles ?? []
  const imported = translations.filter((translation) => translation.imported)
  const activeList = tab === 'songbooks' ? songbooks : bibles
  const activeSelected = tab === 'songbooks' ? selectedSongbooks : selectedBibles
  const allSelected = activeList.length > 0 && activeList.every((item) => activeSelected.has(item.id))
  const selectedCount = selectedSongbooks.size + selectedBibles.size
  const hasResults = songbookResults.length > 0 || bibleResults.length > 0

  return (
    <dialog ref={ref} className="rg-dialog rg-bible-dialog" aria-labelledby="rg-import-title" onClose={onClose}>
      <div className="rg-dialog-body">
        <header>
          <h2 id="rg-import-title">Importer</h2>
          <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={() => ref.current?.close()}>
            <X className="rg-icon" />
          </button>
        </header>

        <div className="rg-segment" role="tablist" aria-label="Type de contenu">
          <button type="button" role="tab" aria-selected={tab === 'songbooks'} aria-pressed={tab === 'songbooks'} onClick={() => setTab('songbooks')}>
            Recueils{songbooks.length > 0 ? ` (${songbooks.length})` : ''}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'prepare'} aria-pressed={tab === 'prepare'} onClick={() => setTab('prepare')}>
            Préparer des chants
          </button>
          <button type="button" role="tab" aria-selected={tab === 'bibles'} aria-pressed={tab === 'bibles'} onClick={() => setTab('bibles')}>
            Bibles{bibles.length > 0 ? ` (${bibles.length})` : ''}
          </button>
        </div>

        {error ? <p className="rg-error-text">{error}</p> : null}

        {tab === 'prepare' ? (
          <SongPrepare busy={importing || busy} onImport={importPasted} onPickFiles={() => songFileRef.current?.click()} />
        ) : loading && catalog === null ? (
          <p className="rg-empty">Chargement du catalogue…</p>
        ) : catalog?.error ? (
          <div className="rg-import-offline" role="status">
            <p>
              {catalog.error} <span>Vous pouvez importer vos propres fichiers ci-dessous.</span>
            </p>
            <button type="button" className="rg-btn rg-btn-quiet" disabled={loading} onClick={() => void loadCatalog()}>
              Réessayer
            </button>
          </div>
        ) : (
          <>
            <div className="rg-bible-toolbar">
              <label className="rg-bible-check">
                <input
                  type="checkbox"
                  checked={allSelected}
                  disabled={importing || busy || activeList.length === 0}
                  onChange={() =>
                    tab === 'songbooks'
                      ? setSelectedSongbooks(allSelected ? new Set() : new Set(songbooks.map((item) => item.id)))
                      : setSelectedBibles(allSelected ? new Set() : new Set(bibles.map((item) => item.id)))
                  }
                />
                Tout sélectionner
              </label>
              <span className="rg-hint">{activeSelected.size} sélectionné(s)</span>
              <button type="button" className="rg-btn" disabled={selectedCount === 0 || importing || busy} onClick={() => void downloadSelected()}>
                <Download className="rg-icon-sm" aria-hidden="true" />
                {importing ? 'Téléchargement…' : 'Télécharger la sélection'}
              </button>
            </div>
            {progress ? <TaskProgressBar progress={progress} /> : null}

            {tab === 'songbooks' ? (
              songbooks.length === 0 ? (
                <p className="rg-empty">Aucun recueil disponible dans le catalogue.</p>
              ) : (
                <ul className="rg-bible-files vc-scroll" aria-label="Recueils du catalogue">
                  {songbooks.map((item) => (
                    <li key={item.id}>
                      <label className="rg-bible-check">
                        <input
                          type="checkbox"
                          checked={selectedSongbooks.has(item.id)}
                          disabled={importing || busy}
                          onChange={() => toggle(setSelectedSongbooks, item.id)}
                        />
                        <span className="rg-bible-file-name">{item.name}</span>
                        <span className="rg-bible-file-meta">
                          {[item.abbreviation, `${item.songs} chants`, item.language, formatBytes(item.size), item.installed ? 'Installé' : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )
            ) : (
              bibles.length === 0 ? (
                <p className="rg-empty">Aucune Bible disponible dans le catalogue.</p>
              ) : (
                <ul className="rg-bible-files vc-scroll" aria-label="Bibles du catalogue">
                  {bibles.map((item) => (
                    <li key={item.id}>
                      <label className="rg-bible-check">
                        <input
                          type="checkbox"
                          checked={selectedBibles.has(item.id)}
                          disabled={importing || busy}
                          onChange={() => toggle(setSelectedBibles, item.id)}
                        />
                        <span className="rg-bible-file-name">
                          {item.code} — {item.name}
                        </span>
                        <span className="rg-bible-file-meta">
                          {[`${item.books} livres`, `${item.verses} versets`, item.language, formatBytes(item.size), item.installed ? 'Installée' : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )
            )}
          </>
        )}

        <input
          ref={songFileRef}
          type="file"
          accept=".docx,.pptx,.rtf,.txt,.lrc,.ldsong,.vpc,.json,.db"
          multiple
          hidden
          onChange={(event) => {
            const picked = [...(event.target.files ?? [])]
            event.target.value = ''
            void importLocalSongs(picked)
          }}
        />
        {tab === 'prepare' ? null : tab === 'songbooks' ? (
          <div className="rg-bible-upload">
            <button type="button" className="rg-btn" disabled={importing || busy} onClick={() => songFileRef.current?.click()}>
              <Upload className="rg-icon-sm" aria-hidden="true" />
              Choisir des fichiers sur cet ordinateur
            </button>
            <span className="rg-hint">Word, PowerPoint, RTF, texte, LRC, .ldsong, .vpc, .json ou bases EasyWorship</span>
          </div>
        ) : (
          <>
            <div className="rg-bible-upload">
              <button type="button" className="rg-btn" disabled={importing || busy} onClick={() => bibleFileRef.current?.click()}>
                <BookPlus className="rg-icon-sm" aria-hidden="true" />
                Choisir des fichiers .vpc ou .json
              </button>
              <input
                ref={bibleFileRef}
                type="file"
                accept=".vpc,.json"
                multiple
                hidden
                onChange={(event) => {
                  const picked = [...(event.target.files ?? [])]
                  event.target.value = ''
                  void importLocalBibles(picked)
                }}
              />
            </div>
            {imported.length > 0 ? (
              <section className="rg-bible-imported" aria-label="Traductions importées">
                <h3 className="rg-label">Traductions importées</h3>
                <ul className="vc-scroll">
                  {imported.map((translation) => (
                    <li key={translation.code}>
                      <span className="rg-bible-result-info">
                        <strong>
                          {translation.code} — {translation.name}
                        </strong>
                        <small>{translation.language}</small>
                      </span>
                      <button
                        type="button"
                        className="rg-btn rg-btn-icon rg-btn-quiet"
                        data-tip="Supprimer cette traduction importée"
                        aria-label={`Supprimer ${translation.name}`}
                        disabled={importing || busy}
                        onClick={() => removeTranslation(translation)}
                      >
                        <Trash2 className="rg-icon-sm" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        )}

        {hasResults ? (
          <section className="rg-bible-results" aria-label="Résultat de l’import">
            <h3 className="rg-label">Résultat</h3>
            <ul className="vc-scroll">
              {songbookResults.map((result, index) => {
                const status = result.error ? 'error' : result.imported > 0 || result.linked > 0 ? 'imported' : 'exists'
                return (
                  <li key={`songbook-${result.filename}-${index}`} data-status={status}>
                    {status === 'error' || status === 'exists' ? <CircleAlert className="rg-icon-sm" aria-hidden="true" /> : <Check className="rg-icon-sm" aria-hidden="true" />}
                    <span className="rg-bible-result-info">
                      <strong>{result.error ? 'Refusé' : result.songbookName ?? 'Sans recueil'}</strong>
                      <small>
                        {result.error
                          ? `${result.filename} : ${result.error}`
                          : [
                              result.imported > 0 ? `${result.imported} chant(s) ajouté(s)` : '',
                              result.linked > 0 ? `${result.linked} rattaché(s)` : '',
                              result.alreadyPresent > 0 ? `${result.alreadyPresent} déjà présent(s)` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                      </small>
                      {result.skipped?.map((song, position) => (
                        <small key={position} className="rg-import-skipped">
                          Écarté : {song.title}. {song.error}
                        </small>
                      ))}
                    </span>
                    {result.songbookId && !result.error ? (
                      <button
                        type="button"
                        className="rg-btn"
                        onClick={() => {
                          onUseSongbook(result.songbookId!)
                          ref.current?.close()
                        }}
                      >
                        Ouvrir
                      </button>
                    ) : null}
                  </li>
                )
              })}
              {bibleResults.map((result, index) => (
                <li key={`bible-${result.filename}-${index}`} data-status={result.status}>
                  {result.status === 'error' || result.status === 'exists' ? (
                    <CircleAlert className="rg-icon-sm" aria-hidden="true" />
                  ) : (
                    <Check className="rg-icon-sm" aria-hidden="true" />
                  )}
                  <span className="rg-bible-result-info">
                    <strong>
                      {statusLabel[result.status]}
                      {result.code ? ` · ${result.code}` : ''}
                      {result.name ? ` — ${result.name}` : ''}
                    </strong>
                    <small>
                      {result.status === 'error' || result.status === 'exists'
                        ? `${result.filename}${result.message ? ` : ${result.message}` : ''}`
                        : `${result.filename}${result.books ? ` · ${result.books} livre(s)` : ''}${result.verses ? ` · ${result.verses} versets` : ''}`}
                    </small>
                  </span>
                  {result.code && (result.status === 'imported' || result.status === 'updated') ? (
                    <button
                      type="button"
                      className="rg-btn"
                      onClick={() => {
                        onUseBible(result.code!)
                        ref.current?.close()
                      }}
                    >
                      Choisir
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </dialog>
  )
}

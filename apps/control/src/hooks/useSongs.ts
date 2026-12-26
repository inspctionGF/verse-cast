import { useCallback, useEffect, useState } from 'react'
import type {
  Song,
  Songbook,
  SongbookImportResult,
  SongbookInput,
  SongInput,
  SongSummary,
} from '@verse-cast/shared'
import {
  addSongsToSongbook,
  createSong,
  createSongbook,
  deleteSong,
  deleteSongbook,
  fetchSongs,
  fetchSongbooks,
  importEasyWorship,
  importSongFiles,
  importSongbookFile,
  removeSongFromSongbook,
  setSongSongbooks,
  updateSong,
  updateSongbook,
  type SongImportResult,
} from '../lib/api'
import { readSongFile } from '../lib/read-text-file'

interface UseSongsOptions {
  /** Exécute une action serveur, verrouille l'interface et affiche l'erreur éventuelle. */
  run: (action: () => Promise<void>) => Promise<void>
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
  /** Change quand la liste doit être relue : reconnexion, chant projeté. */
  version: string
}

/** Valeur du recueil actif pour les chants qui n'en ont aucun. */
export const NO_SONGBOOK = 'aucun'
const SEARCH_DELAY_MS = 160
const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`

function pickEasyWorship(files: File[]): { songs: File; words: File } {
  const words = files.find((file) => /words/i.test(file.name))
  const songs = files.find((file) => file !== words && /song/i.test(file.name))
  if (!songs || !words) throw new Error('Choisissez ensemble Songs.db et SongWords.db, les deux fichiers d’EasyWorship.')
  return { songs, words }
}

export function useSongs({ run, notify, version }: UseSongsOptions) {
  const [query, setQuery] = useState('')
  const [songs, setSongs] = useState<SongSummary[] | null>(null)
  const [revision, setRevision] = useState(0)
  const [songbooks, setSongbooks] = useState<Songbook[]>([])
  const [unfiled, setUnfiled] = useState(0)
  const [activeSongbookId, setActiveSongbookId] = useState<string | null>(null)
  const search = query.trim()

  useEffect(() => {
    // Sans recherche ni recueil, le panneau montre les recueils : inutile de charger tous les chants.
    if (!search && !activeSongbookId) {
      setSongs(null)
      return
    }
    let cancelled = false
    const timer = window.setTimeout(
      () => {
        // Une recherche porte toujours sur toute la bibliothèque.
        fetchSongs(search, search ? null : activeSongbookId)
          .then((data) => {
            if (!cancelled) setSongs(data.songs)
          })
          .catch(console.error)
      },
      search ? SEARCH_DELAY_MS : 0,
    )
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [search, revision, version, activeSongbookId])

  const openSongbook = useCallback((id: string | null) => {
    setSongs(null)
    setQuery('')
    setActiveSongbookId(id)
  }, [])

  const reloadSongbooks = useCallback(() => {
    fetchSongbooks()
      .then(({ songbooks: list, unfiled: count }) => {
        setSongbooks(list)
        setUnfiled(count)
        setActiveSongbookId((current) => (current && current !== NO_SONGBOOK && !list.some((book) => book.id === current) ? null : current))
      })
      .catch(console.error)
  }, [])

  useEffect(() => {
    reloadSongbooks()
  }, [version, reloadSongbooks])

  const reload = useCallback(() => setRevision((value) => value + 1), [])
  const refresh = useCallback(() => {
    reload()
    reloadSongbooks()
  }, [reload, reloadSongbooks])

  /** Renvoie le chant enregistré ; une erreur est laissée au formulaire. */
  const save = useCallback(
    async (id: string | null, input: SongInput, songbookIds?: string[]): Promise<Song> => {
      const { song } = id ? await updateSong(id, input) : await createSong(input)
      if (songbookIds !== undefined) await setSongSongbooks(song.id, songbookIds)
      reload()
      reloadSongbooks()
      notify(`Chant « ${song.title} » enregistré.`, 'success')
      return songbookIds !== undefined ? { ...song, songbookIds } : song
    },
    [reload, reloadSongbooks, notify],
  )

  const remove = useCallback(
    async (id: string) => {
      await deleteSong(id)
      reload()
      reloadSongbooks()
      notify('Chant supprimé.', 'success')
    },
    [reload, reloadSongbooks, notify],
  )

  const announce = useCallback(
    (reports: SongImportResult[]) => {
      const report = {
        imported: reports.flatMap((item) => item.imported),
        duplicates: reports.flatMap((item) => item.duplicates),
        errors: reports.flatMap((item) => item.errors),
      }
      reload()
      reloadSongbooks()
      const parts = [
        `${plural(report.imported.length, 'chant')} importé${report.imported.length > 1 ? 's' : ''}`,
        report.duplicates.length > 0 ? `${report.duplicates.length} déjà présent(s)` : '',
        report.errors.length > 0
          ? `${plural(report.errors.length, 'fichier')} refusé(s) : ${report.errors[0]!.filename} (${report.errors[0]!.error})`
          : '',
      ]
      notify(parts.filter(Boolean).join(' · '), report.errors.length > 0 ? 'error' : 'success')
    },
    [reload, reloadSongbooks, notify],
  )

  const announceSongbooks = useCallback(
    (results: SongbookImportResult[]) => {
      const done = results.filter((item) => !item.error)
      const failed = results.filter((item) => item.error)
      const imported = done.reduce((sum, item) => sum + item.imported, 0)
      const linked = done.reduce((sum, item) => sum + item.linked, 0)
      const already = done.reduce((sum, item) => sum + item.alreadyPresent, 0)
      const parts = [
        done.length > 0 ? `${plural(done.length, 'recueil')} repris` : '',
        imported > 0 ? `${plural(imported, 'chant')} ajouté${imported > 1 ? 's' : ''}` : '',
        linked > 0 ? `${linked} rattaché${linked > 1 ? 's' : ''}` : '',
        already > 0 ? `${already} déjà présent${already > 1 ? 's' : ''}` : '',
        failed.length > 0
          ? `${plural(failed.length, 'fichier')} refusé(s) : ${failed[0]!.filename} (${failed[0]!.error})`
          : '',
      ].filter(Boolean)
      notify(parts.join(' · '), failed.length > 0 ? 'error' : 'success')
    },
    [notify],
  )

  const importFiles = useCallback(
    (files: File[]) =>
      run(async () => {
        const reports: SongImportResult[] = []
        const songbookResults: SongbookImportResult[] = []
        const vpcFiles = files.filter((file) => /\.vpc$/i.test(file.name))
        for (const file of vpcFiles) {
          try {
            const response = await importSongbookFile(file)
            songbookResults.push(...response.results)
          } catch (error) {
            songbookResults.push({
              filename: file.name,
              imported: 0,
              linked: 0,
              alreadyPresent: 0,
              error: error instanceof Error ? error.message : 'Fichier illisible.',
            })
          }
        }
        if (songbookResults.length > 0) {
          announceSongbooks(songbookResults)
          const firstBook = songbookResults.find((item) => item.songbookId && !item.error)?.songbookId
          reloadSongbooks()
          if (!activeSongbookId && firstBook) setActiveSongbookId(firstBook)
        }

        const databases = files.filter((file) => !vpcFiles.includes(file) && /\.db$/i.test(file.name))
        if (databases.length > 0) reports.push(await importEasyWorship(pickEasyWorship(databases)))
        const texts: Array<{ filename: string; content: string }> = []
        const errors: SongImportResult['errors'] = []
        for (const file of files.filter((item) => !databases.includes(item) && !vpcFiles.includes(item))) {
          try {
            texts.push({ filename: file.name, content: await readSongFile(file) })
          } catch (error) {
            errors.push({ filename: file.name, error: error instanceof Error ? error.message : 'Fichier illisible.' })
          }
        }
        if (texts.length > 0) reports.push(await importSongFiles(texts))
        if (reports.length > 0 || errors.length > 0) announce([...reports, { imported: [], duplicates: [], errors }])
        reload()
      }),
    [run, announce, announceSongbooks, reload, reloadSongbooks, activeSongbookId],
  )

  /** `false` : rien n'a pu être lu, la proposition reste affichée. */
  const importInstalledEasyWorship = useCallback(async () => {
    let done = false
    await run(async () => {
      announce([await importEasyWorship()])
      done = true
    })
    return done
  }, [run, announce])

  const createBook = useCallback(
    async (input: SongbookInput) => {
      const { songbook } = await createSongbook(input)
      reloadSongbooks()
      notify(`Recueil « ${songbook.name} » créé.`, 'success')
      return songbook
    },
    [reloadSongbooks, notify],
  )

  const updateBook = useCallback(
    async (id: string, input: SongbookInput) => {
      const { songbook } = await updateSongbook(id, input)
      reloadSongbooks()
      notify(`Recueil « ${songbook.name} » enregistré.`, 'success')
      return songbook
    },
    [reloadSongbooks, notify],
  )

  const removeBook = useCallback(
    async (id: string) => {
      await deleteSongbook(id)
      if (activeSongbookId === id) setActiveSongbookId(null)
      reloadSongbooks()
      notify('Recueil supprimé. Les chants restent dans la bibliothèque.', 'success')
    },
    [activeSongbookId, reloadSongbooks, notify],
  )

  const addSongs = useCallback(
    async (songbookId: string, songIds: string[]) => {
      const { added, already } = await addSongsToSongbook(songbookId, songIds)
      reloadSongbooks()
      reload()
      notify(
        added > 0
          ? `${plural(added, 'chant')} ajouté${added > 1 ? 's' : ''} au recueil${already > 0 ? ` · ${already} déjà présent(s)` : ''}`
          : 'Ces chants sont déjà dans le recueil.',
        added > 0 ? 'success' : 'info',
      )
    },
    [reloadSongbooks, reload, notify],
  )

  const removeSong = useCallback(
    async (songbookId: string, songId: string) => {
      await removeSongFromSongbook(songbookId, songId)
      reloadSongbooks()
      reload()
      notify('Chant retiré du recueil.', 'success')
    },
    [reloadSongbooks, reload, notify],
  )

  return {
    query,
    setQuery,
    songs,
    save,
    remove,
    importFiles,
    importInstalledEasyWorship,
    songbooks,
    activeSongbookId,
    setActiveSongbookId: openSongbook,
    unfiled,
    refresh,
    createSongbook: createBook,
    updateSongbook: updateBook,
    deleteSongbook: removeBook,
    addSongsToSongbook: addSongs,
    removeSongFromSongbook: removeSong,
  }
}

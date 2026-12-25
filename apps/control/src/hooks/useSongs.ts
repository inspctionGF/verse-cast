import { useCallback, useEffect, useState } from 'react'
import type { Song, SongInput, SongSummary } from '@verse-cast/shared'
import { createSong, deleteSong, fetchSongs, importSongFiles, updateSong } from '../lib/api'
import { readSongFile } from '../lib/read-text-file'

interface UseSongsOptions {
  /** Exécute une action serveur, verrouille l'interface et affiche l'erreur éventuelle. */
  run: (action: () => Promise<void>) => Promise<void>
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
  /** Change quand la liste est à relire : reconnexion, chant projeté. */
  version: string
}

const SEARCH_DELAY_MS = 160
const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`

export function useSongs({ run, notify, version }: UseSongsOptions) {
  const [query, setQuery] = useState('')
  const [songs, setSongs] = useState<SongSummary[] | null>(null)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(
      () => {
        fetchSongs(query.trim())
          .then((data) => {
            if (!cancelled) setSongs(data.songs)
          })
          .catch(console.error)
      },
      query ? SEARCH_DELAY_MS : 0,
    )
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, revision, version])

  const reload = useCallback(() => setRevision((value) => value + 1), [])

  /** Renvoie le chant enregistré ; une erreur est laissée au formulaire. */
  const save = useCallback(
    async (id: string | null, input: SongInput): Promise<Song> => {
      const { song } = id ? await updateSong(id, input) : await createSong(input)
      reload()
      notify(`Chant « ${song.title} » enregistré.`, 'success')
      return song
    },
    [reload, notify],
  )

  const remove = useCallback(
    async (id: string) => {
      await deleteSong(id)
      reload()
      notify('Chant supprimé.', 'success')
    },
    [reload, notify],
  )

  const importFiles = useCallback(
    (files: File[]) =>
      run(async () => {
        const report = await importSongFiles(
          await Promise.all(files.map(async (file) => ({ filename: file.name, content: await readSongFile(file) }))),
        )
        reload()
        const parts = [
          `${plural(report.imported.length, 'chant')} importé${report.imported.length > 1 ? 's' : ''}`,
          report.duplicates.length > 0 ? `${report.duplicates.length} déjà présent(s)` : '',
          report.errors.length > 0
            ? `${plural(report.errors.length, 'fichier')} refusé(s) : ${report.errors[0]!.filename} (${report.errors[0]!.error})`
            : '',
        ]
        notify(parts.filter(Boolean).join(' · '), report.errors.length > 0 ? 'error' : 'success')
      }),
    [run, reload, notify],
  )

  return { query, setQuery, songs, save, remove, importFiles }
}

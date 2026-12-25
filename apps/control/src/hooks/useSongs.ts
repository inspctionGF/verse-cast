import { useCallback, useEffect, useState } from 'react'
import type { Song, SongInput, SongSummary } from '@verse-cast/shared'
import { createSong, deleteSong, fetchSongs, importEasyWorship, importSongFiles, updateSong, type SongImportResult } from '../lib/api'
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

  const announce = useCallback(
    (reports: SongImportResult[]) => {
      const report = {
        imported: reports.flatMap((item) => item.imported),
        duplicates: reports.flatMap((item) => item.duplicates),
        errors: reports.flatMap((item) => item.errors),
      }
      reload()
      const parts = [
        `${plural(report.imported.length, 'chant')} importé${report.imported.length > 1 ? 's' : ''}`,
        report.duplicates.length > 0 ? `${report.duplicates.length} déjà présent(s)` : '',
        report.errors.length > 0
          ? `${plural(report.errors.length, 'fichier')} refusé(s) : ${report.errors[0]!.filename} (${report.errors[0]!.error})`
          : '',
      ]
      notify(parts.filter(Boolean).join(' · '), report.errors.length > 0 ? 'error' : 'success')
    },
    [reload, notify],
  )

  const importFiles = useCallback(
    (files: File[]) =>
      run(async () => {
        const reports: SongImportResult[] = []
        const databases = files.filter((file) => /\.db$/i.test(file.name))
        if (databases.length > 0) reports.push(await importEasyWorship(pickEasyWorship(databases)))
        const texts: Array<{ filename: string; content: string }> = []
        const errors: SongImportResult['errors'] = []
        for (const file of files.filter((item) => !databases.includes(item))) {
          try {
            texts.push({ filename: file.name, content: await readSongFile(file) })
          } catch (error) {
            errors.push({ filename: file.name, error: error instanceof Error ? error.message : 'Fichier illisible.' })
          }
        }
        if (texts.length > 0) reports.push(await importSongFiles(texts))
        announce([...reports, { imported: [], duplicates: [], errors }])
      }),
    [run, announce],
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
  return { query, setQuery, songs, save, remove, importFiles, importInstalledEasyWorship }
}

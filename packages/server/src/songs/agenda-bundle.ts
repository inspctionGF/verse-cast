import { z } from 'zod'
import { normalizeAgendaFile, type AgendaExport, type ServiceAgenda, type Song } from '@verse-cast/shared'
import { songBody } from '../routes/songs.js'
import { importAgenda } from '../settings/agendas.js'
import { adoptSong, getSong } from './store.js'

const bundledSongs = z.array(songBody.extend({ id: z.string().min(1).max(100) })).max(500)

/** Agenda accompagné des chants qu'il cite, pour un autre ordinateur. */
export function bundleAgenda(agenda: ServiceAgenda): AgendaExport {
  const ids = new Set(agenda.items.flatMap((item) => (item.song ? [item.song.id] : [])))
  const songs = [...ids].map(getSong).filter((song): song is Song => song !== null)
  return songs.length > 0 ? { ...agenda, songs } : agenda
}

export function importAgendaBundle(raw: unknown): ServiceAgenda {
  const agenda = normalizeAgendaFile(raw)
  const songs = bundledSongs.safeParse((raw as Partial<AgendaExport> | null)?.songs ?? [])
  if (!agenda || !songs.success) return importAgenda(songs.success ? raw : null)

  const localIds = new Map(songs.data.map(({ id, ...song }) => [id, adoptSong(id, song)]))
  return importAgenda({
    ...agenda,
    items: agenda.items.map((item) =>
      item.song ? { ...item, song: { ...item.song, id: localIds.get(item.song.id) ?? item.song.id } } : item,
    ),
  })
}

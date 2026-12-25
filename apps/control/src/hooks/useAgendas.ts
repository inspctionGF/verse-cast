import { useCallback, useEffect, useState } from 'react'
import type { AgendaVerseItem, QueuedVerse, ServiceAgenda, ServiceAgendaSummary } from '@verse-cast/shared'
import {
  deleteAgenda,
  downloadAgendaFile,
  fetchAgenda,
  fetchAgendas,
  importAgendaFile,
  loadAgendaIntoQueue,
  saveAgenda,
  updateAgenda,
} from '../lib/api'

interface UseAgendasOptions {
  /** Exécute une action serveur, verrouille l'interface et affiche l'erreur éventuelle. */
  run: (action: () => Promise<void>) => Promise<void>
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
  onQueueLoaded: (queue: QueuedVerse[]) => void
}

export function useAgendas({ run, notify, onQueueLoaded }: UseAgendasOptions) {
  const [agendas, setAgendas] = useState<ServiceAgendaSummary[]>([])
  const [selectedAgenda, setSelectedAgenda] = useState<ServiceAgenda | null>(null)
  const [missingSongs, setMissingSongs] = useState<string[]>([])

  const reload = useCallback(async () => {
    setAgendas((await fetchAgendas()).agendas)
  }, [])

  useEffect(() => {
    reload().catch(console.error)
  }, [reload])

  const refresh = useCallback(() => run(reload), [run, reload])

  const select = useCallback(
    (id: string) =>
      run(async () => {
        const data = await fetchAgenda(id)
        setMissingSongs(data.missingSongs)
        setSelectedAgenda(data.agenda)
      }),
    [run],
  )

  const saveNew = useCallback(
    (name: string, items: AgendaVerseItem[], description?: string) =>
      run(async () => {
        const { agenda } = await saveAgenda(name, items, description)
        await reload()
        setSelectedAgenda(agenda)
        notify(`Agenda « ${agenda.name} » enregistré.`, 'success')
      }),
    [run, reload, notify],
  )

  const update = useCallback(
    (id: string, patch: { name?: string; description?: string; items?: AgendaVerseItem[] }) =>
      run(async () => {
        const { agenda } = await updateAgenda(id, patch)
        await reload()
        setSelectedAgenda(agenda)
        notify(`Agenda « ${agenda.name} » mis à jour.`, 'success')
      }),
    [run, reload, notify],
  )

  const remove = useCallback(
    (id: string) =>
      run(async () => {
        await deleteAgenda(id)
        await reload()
        setSelectedAgenda((current) => (current?.id === id ? null : current))
        notify('Agenda supprimé.', 'success')
      }),
    [run, reload, notify],
  )

  const load = useCallback(
    (id: string) =>
      run(async () => {
        const data = await loadAgendaIntoQueue(id)
        onQueueLoaded(data.queue)
        notify(data.message ?? 'Agenda chargé dans le déroulé.', data.message ? 'info' : 'success')
      }),
    [run, notify, onQueueLoaded],
  )

  const importFile = useCallback(
    (payload: unknown) =>
      run(async () => {
        const { agenda } = await importAgendaFile(payload)
        await reload()
        setMissingSongs([])
        setSelectedAgenda(agenda)
        notify(`Agenda « ${agenda.name} » importé.`, 'success')
      }),
    [run, reload, notify],
  )

  const exportFile = useCallback(
    (agenda: ServiceAgenda) =>
      void run(async () => {
        await downloadAgendaFile(agenda.id)
        notify(`Agenda « ${agenda.name} » exporté.`, 'success')
      }),
    [run, notify],
  )

  return { agendas, selectedAgenda, missingSongs, refresh, select, saveNew, update, remove, load, importFile, exportFile }
}

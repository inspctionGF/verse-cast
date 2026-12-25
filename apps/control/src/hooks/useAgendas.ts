import { useCallback, useEffect, useState } from 'react'
import type { AgendaVerseItem, QueuedVerse, ServiceAgenda, ServiceAgendaSummary } from '@verse-cast/shared'
import {
  deleteAgenda,
  downloadServiceFile,
  fetchAgenda,
  fetchAgendas,
  fetchServiceFileInfo,
  loadAgendaIntoQueue,
  saveAgenda,
  updateAgenda,
} from '../lib/api'
import { formatBytes } from '../lib/format-bytes'
import { useDialogs } from '../components/dialogs/DialogsProvider'

const LARGE_FILE_BYTES = 25 * 1024 ** 2

interface UseAgendasOptions {
  /** Exécute une action serveur, verrouille l'interface et affiche l'erreur éventuelle. */
  run: (action: () => Promise<void>) => Promise<void>
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
  onQueueLoaded: (queue: QueuedVerse[]) => void
}

export function useAgendas({ run, notify, onQueueLoaded }: UseAgendasOptions) {
  const { confirm } = useDialogs()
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
        notify(`Service « ${agenda.name} » enregistré.`, 'success')
      }),
    [run, reload, notify],
  )

  const update = useCallback(
    (id: string, patch: { name?: string; description?: string; items?: AgendaVerseItem[] }) =>
      run(async () => {
        const { agenda } = await updateAgenda(id, patch)
        await reload()
        setSelectedAgenda(agenda)
        notify(`Service « ${agenda.name} » mis à jour.`, 'success')
      }),
    [run, reload, notify],
  )

  const remove = useCallback(
    (id: string) =>
      run(async () => {
        await deleteAgenda(id)
        await reload()
        setSelectedAgenda((current) => (current?.id === id ? null : current))
        notify('Service supprimé.', 'success')
      }),
    [run, reload, notify],
  )

  const load = useCallback(
    (id: string) =>
      run(async () => {
        const data = await loadAgendaIntoQueue(id)
        onQueueLoaded(data.queue)
        notify(data.message ?? 'Service chargé dans le déroulé.', data.message ? 'info' : 'success')
      }),
    [run, notify, onQueueLoaded],
  )

  const saveFile = useCallback(async (id: string) => {
    let mediaBytes: number | null = null
    await run(async () => {
      mediaBytes = (await fetchServiceFileInfo(id)).mediaBytes
    })
    if (mediaBytes === null) return
    if (mediaBytes > LARGE_FILE_BYTES) {
      const accepted = await confirm({
        title: 'Fichier volumineux',
        message: `Les images et vidéos des thèmes pèsent ${formatBytes(mediaBytes)}. Trop lourd pour un e-mail : prévoyez une clé USB.`,
        confirmLabel: 'Enregistrer',
      })
      if (!accepted) return
    }
    downloadServiceFile(id)
  }, [run, confirm])

  return { agendas, selectedAgenda, missingSongs, reload, refresh, select, saveNew, update, remove, load, saveFile }
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createServiceItemId, type AgendaVerseItem, type ServiceAgenda } from '@verse-cast/shared'
import { fetchAgenda, updateAgenda } from '../lib/api'

const SAVE_DELAY_MS = 600
const HISTORY_LIMIT = 100
/** Des frappes rapprochées dans un même champ comptent pour une seule annulation. */
const MERGE_MS = 1200

type Content = Pick<ServiceAgenda, 'name' | 'description' | 'startsAt' | 'items'>
export type SaveState = 'saved' | 'saving' | { error: string }

interface History {
  past: Content[]
  present: Content
  future: Content[]
}

const contentOf = ({ name, description, startsAt, items }: ServiceAgenda): Content => ({ name, description, startsAt, items })

/** Service en préparation : chaque changement s'enregistre seul, et s'annule. */
export function useServiceEditor(onSaved: () => void) {
  const [id, setId] = useState<string | null>(null)
  const [history, setHistory] = useState<History | null>(null)
  const [problems, setProblems] = useState<Record<string, string>>({})
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const waiting = useRef<{ id: string; content: Content } | null>(null)
  const timer = useRef(0)
  const saving = useRef<Promise<void>>(Promise.resolve())
  const merge = useRef<{ key: string; at: number } | null>(null)
  const current = useRef<History | null>(null)
  const savedRef = useRef(onSaved)
  savedRef.current = onSaved

  /** Enregistre sans attendre. Les envois se suivent : le dernier état écrit est toujours le plus récent. */
  const flush = useCallback((): Promise<void> => {
    window.clearTimeout(timer.current)
    const job = waiting.current
    if (!job) return saving.current
    waiting.current = null
    saving.current = saving.current.then(async () => {
      try {
        const { description = '', startsAt = '', items } = job.content
        const name = job.content.name.trim() || undefined
        const { problems: found } = await updateAgenda(job.id, { name, description, startsAt, items })
        setProblems(found)
        if (!waiting.current) setSaveState('saved')
        savedRef.current()
      } catch (cause) {
        // Le travail reste en attente : le prochain changement, ou « Réessayer », le renvoie.
        waiting.current ??= job
        setSaveState({ error: cause instanceof Error ? cause.message : 'Enregistrement impossible.' })
      }
    })
    return saving.current
  }, [])

  /** Enregistre, ou échoue : on ne quitte pas un service dont le dernier état n'est pas écrit. */
  const save = useCallback(async () => {
    await flush()
    if (waiting.current) throw new Error('Le service n’a pas pu être enregistré. Corrigez l’erreur affichée, puis réessayez.')
  }, [flush])

  const commit = useCallback(
    (next: History) => {
      current.current = next
      setHistory(next)
      if (!id) return
      waiting.current = { id, content: next.present }
      setSaveState('saving')
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void flush(), SAVE_DELAY_MS)
    },
    [id, flush],
  )

  const change = useCallback(
    (patch: Partial<Content>, mergeKey?: string) => {
      const state = current.current
      if (!state) return
      const now = Date.now()
      const merges = mergeKey !== undefined && merge.current?.key === mergeKey && now - merge.current.at < MERGE_MS
      merge.current = mergeKey === undefined ? null : { key: mergeKey, at: now }
      commit({
        past: merges ? state.past : [...state.past, state.present].slice(-HISTORY_LIMIT),
        present: { ...state.present, ...patch },
        future: [],
      })
    },
    [commit],
  )

  const travel = useCallback(
    (direction: 'undo' | 'redo') => {
      const state = current.current
      if (!state) return
      merge.current = null
      const { past, present, future } = state
      if (direction === 'undo' && past.length > 0) commit({ past: past.slice(0, -1), present: past.at(-1)!, future: [present, ...future] })
      if (direction === 'redo' && future.length > 0) commit({ past: [...past, present], present: future[0]!, future: future.slice(1) })
    },
    [commit],
  )

  const show = useCallback((agenda: ServiceAgenda | null, found: Record<string, string> = {}) => {
    merge.current = null
    current.current = agenda && { past: [], present: contentOf(agenda), future: [] }
    setId(agenda?.id ?? null)
    setHistory(current.current)
    setProblems(found)
    setSaveState('saved')
    setSelectedId(null)
  }, [])

  const open = useCallback(
    async (nextId: string) => {
      await save()
      const { agenda, problems: found } = await fetchAgenda(nextId)
      show(agenda, found)
    },
    [save, show],
  )

  const close = useCallback(async () => {
    await save()
    show(null)
  }, [save, show])

  /** Ferme sans enregistrer : le service vient d'être supprimé. */
  const forget = useCallback(() => {
    window.clearTimeout(timer.current)
    waiting.current = null
    show(null)
  }, [show])

  const actions = useMemo(() => {
    const itemsNow = () => current.current?.present.items ?? []
    return {
      /** Ajoute après l'élément choisi, sinon à la fin, et choisit le dernier ajouté. */
      insert: (added: AgendaVerseItem[], at?: number) => {
        const items = itemsNow()
        const fresh = added.map((item) => ({ ...item, id: createServiceItemId() }))
        if (fresh.length === 0) return
        const after = items.findIndex((item) => item.id === selectedId)
        const index = at ?? (after < 0 ? items.length : after + 1)
        change({ items: [...items.slice(0, index), ...fresh, ...items.slice(index)] })
        setSelectedId(fresh.at(-1)!.id)
      },
      updateItem: (itemId: string, patch: Partial<AgendaVerseItem>) =>
        change({ items: itemsNow().map((item) => (item.id === itemId ? { ...item, ...patch } : item)) }, `${itemId}:${Object.keys(patch).join()}`),
      removeItem: (itemId: string) => {
        const items = itemsNow()
        const index = items.findIndex((item) => item.id === itemId)
        if (index < 0) return
        change({ items: items.filter((item) => item.id !== itemId) })
        setSelectedId(items[index + 1]?.id ?? items[index - 1]?.id ?? null)
      },
      duplicateItem: (itemId: string) => {
        const items = itemsNow()
        const index = items.findIndex((item) => item.id === itemId)
        if (index < 0) return
        const copy = { ...items[index]!, id: createServiceItemId() }
        change({ items: [...items.slice(0, index + 1), copy, ...items.slice(index + 1)] })
        setSelectedId(copy.id)
      },
      /** Place l'élément juste avant `to` ; une valeur égale au nombre d'éléments le met à la fin. */
      moveItem: (itemId: string, to: number) => {
        const items = [...itemsNow()]
        const from = items.findIndex((item) => item.id === itemId)
        const target = Math.max(0, Math.min(items.length, to))
        if (from < 0 || target === from || target === from + 1) return
        const [moved] = items.splice(from, 1)
        items.splice(target > from ? target - 1 : target, 0, moved!)
        change({ items })
      },
    }
  }, [change, selectedId])

  // Quitter l'espace ou fermer la fenêtre ne doit rien perdre.
  useEffect(() => {
    const save = () => void flush()
    window.addEventListener('pagehide', save)
    return () => {
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [flush])

  const retry = useCallback(() => {
    setSaveState('saving')
    void flush()
  }, [flush])

  return {
    id,
    content: history?.present ?? null,
    problems,
    saveState,
    selectedId,
    select: setSelectedId,
    canUndo: Boolean(history?.past.length),
    canRedo: Boolean(history?.future.length),
    undo: () => travel('undo'),
    redo: () => travel('redo'),
    change,
    open,
    close,
    forget,
    save,
    retry,
    ...actions,
  }
}

export type ServiceEditorState = ReturnType<typeof useServiceEditor>

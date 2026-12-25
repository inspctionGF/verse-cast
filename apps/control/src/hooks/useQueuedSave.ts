import { useEffect, useRef, useState } from 'react'
import { useStableCallback } from './useStableCallback'

const SEND_DELAY_MS = 120
/** Temps laissé au serveur pour renvoyer la valeur enregistrée à toutes les pages. */
const SETTLE_MS = 400

/**
 * Réglages modifiés au fil d'un geste : affichés tout de suite, envoyés au plus une fois par
 * intervalle, dans l'ordre et sans perdre la dernière valeur.
 */
export function useQueuedSave<T extends object>(save: (patch: Partial<T>) => Promise<unknown>, onError: (error: unknown) => void) {
  /** Valeurs pas encore confirmées, à montrer par-dessus celles du serveur. */
  const [local, setLocal] = useState<Partial<T>>({})
  const pendingRef = useRef<{ patch: Partial<T>; timer: number } | null>(null)
  const queueRef = useRef<Promise<unknown>>(Promise.resolve())
  const versionRef = useRef(0)

  const flush = useStableCallback(() => {
    const pending = pendingRef.current
    if (!pending) return
    window.clearTimeout(pending.timer)
    pendingRef.current = null
    const version = versionRef.current
    queueRef.current = queueRef.current
      .then(() => save(pending.patch))
      .catch(onError)
      .then(() => {
        window.setTimeout(() => {
          if (version === versionRef.current) setLocal({})
        }, SETTLE_MS)
      })
  })
  useEffect(() => flush, [flush])

  const change = useStableCallback((patch: Partial<T>) => {
    versionRef.current += 1
    setLocal((current) => ({ ...current, ...patch }))
    const merged = { ...pendingRef.current?.patch, ...patch } as Partial<T>
    if (pendingRef.current) window.clearTimeout(pendingRef.current.timer)
    pendingRef.current = { patch: merged, timer: window.setTimeout(flush, SEND_DELAY_MS) }
  })

  return { local, change }
}

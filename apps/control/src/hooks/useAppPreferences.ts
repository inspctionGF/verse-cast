import { useCallback, useEffect, useState } from 'react'
import type { AppPreferences } from '@verse-cast/shared'
import { fetchPreferences, updatePreferences } from '../lib/api'

/** Préférences gardées par le serveur. Le changement se voit tout de suite, et revient en arrière si l'enregistrement échoue. */
export function useAppPreferences() {
  const [preferences, setPreferences] = useState<AppPreferences | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(
    () =>
      fetchPreferences().then(
        (result) => setPreferences(result.preferences),
        () => setError('Le serveur ne répond pas.'),
      ),
    [],
  )
  useEffect(() => void reload(), [reload])

  const save = useCallback(
    (patch: Partial<AppPreferences>) => {
      setError(null)
      setPreferences((current) => current && { ...current, ...patch })
      updatePreferences(patch).catch((cause) => {
        setError(cause instanceof Error ? cause.message : 'Ce réglage n’a pas pu être enregistré.')
        void reload()
      })
    },
    [reload],
  )

  return { preferences, error, save }
}

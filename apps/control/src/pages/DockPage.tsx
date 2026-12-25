import { useCallback, useEffect, useState } from 'react'
import { CompanionDeck } from '../components/companion/CompanionDeck'
import { CompanionGate } from '../components/companion/CompanionGate'
import { openLocalCompanion } from '../lib/companion-api'

/** Panneau d'OBS : le compagnon, sans code, réservé à l'ordinateur de la régie. */
export function DockPage() {
  const [token, setToken] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const connect = useCallback(() => {
    setToken(null)
    setError(null)
    openLocalCompanion()
      .then((session) => setToken(session.token))
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'La régie ne répond pas.'))
  }, [])
  useEffect(connect, [connect])

  if (token) return <CompanionDeck token={token} onLogout={connect} />
  if (!error) return <CompanionGate title="Connexion" message="Ouverture de la régie…" />
  return (
    <CompanionGate title="Panneau indisponible" message={error}>
      <button type="button" onClick={connect}>
        Réessayer
      </button>
    </CompanionGate>
  )
}

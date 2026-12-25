import { CompanionDeck } from '../components/companion/CompanionDeck'
import { CompanionGate, CompanionPin } from '../components/companion/CompanionGate'
import { useCompanionAuth } from '../hooks/useCompanionAuth'
import { useCompanionRouteScroll } from '../hooks/useCompanionRouteScroll'

export function CompanionPage() {
  useCompanionRouteScroll()
  const auth = useCompanionAuth()

  if (auth.loading) return <CompanionGate title="Connexion" message="Recherche de la régie sur le réseau…" />
  if (auth.statusError) {
    return (
      <CompanionGate title="Régie introuvable" message="Vérifiez que ce téléphone est sur le même Wi-Fi que l’ordinateur de la régie.">
        <button type="button" onClick={() => window.location.reload()}>
          Réessayer
        </button>
      </CompanionGate>
    )
  }
  if (!auth.enabled) {
    return (
      <CompanionGate title="Compagnon désactivé" message="À la régie, ouvrez Préférences, Appareils, puis activez le compagnon.">
        <button type="button" onClick={() => window.location.reload()}>
          Réessayer
        </button>
      </CompanionGate>
    )
  }
  if (!auth.token) return <CompanionPin error={auth.error} onSubmit={auth.login} />
  return <CompanionDeck token={auth.token} onLogout={() => void auth.logout()} />
}

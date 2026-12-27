import { useEffect, useState } from 'react'
import { useStableCallback } from '../../hooks/useStableCallback'
import { ANNOUNCEMENTS, TOUR, type Announcement } from './content'
import { useOnboardingTour } from './OnboardingProvider'
import { hasSeen } from './seen'

const SETTLE_MS = 800
const MODAL_SELECTOR = 'dialog[open], [role="dialog"], [role="alertdialog"]'

/** Une seule ouverture automatique par lancement : rien ne doit surgir au milieu d'un culte. */
let settled = false

interface OnboardingOptions {
  /** La régie est connectée et affiche le Direct, où commence la visite. */
  ready: boolean
  /** L'antenne est occupée : rien ne s'ouvre seul. */
  onAir: boolean
  isDesktop: boolean
}

/** Première visite et nouveautés, décidées par la régie : elle seule sait si l'antenne est occupée. */
export function useOnboarding({ ready, onAir, isDesktop }: OnboardingOptions) {
  const { stop, ended, clearEnded, startTour } = useOnboardingTour()
  const [news, setNews] = useState<Announcement[]>([])
  const available = ANNOUNCEMENTS.filter((item) => isDesktop || !item.desktopOnly)

  const showUnseen = () => setNews(available.filter((item) => !hasSeen(item.id)))

  const settle = useStableCallback(() => {
    if (document.querySelector(MODAL_SELECTOR)) return
    settled = true
    if (onAir || news.length > 0) return
    if (hasSeen(TOUR.id)) showUnseen()
    else startTour()
  })
  const followTour = useStableCallback(() => {
    settled = true
    clearEnded()
    if (!onAir) showUnseen()
  })

  useEffect(() => {
    if (!ready || settled) return
    const timer = window.setInterval(() => {
      settle()
      if (settled) window.clearInterval(timer)
    }, SETTLE_MS)
    return () => window.clearInterval(timer)
  }, [ready, settle])

  useEffect(() => {
    if (!ready || !ended) return
    // La régie peut venir de s'ouvrir : l'état de l'antenne arrive juste après la connexion.
    const timer = window.setTimeout(followTour, SETTLE_MS)
    return () => window.clearTimeout(timer)
  }, [ready, ended, followTour])

  return {
    news: stop ? [] : news,
    openNews: () => setNews(available),
    closeNews: () => setNews([]),
  }
}

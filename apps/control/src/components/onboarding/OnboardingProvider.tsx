import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useVerseCastDesktop } from '../../hooks/useVerseCastDesktop'
import { TOUR, type TourChapter, type TourStep } from './content'
import { ProductTour } from './ProductTour'
import { markSeen, readTourProgress, saveTourProgress } from './seen'

export interface TourStop extends TourStep {
  chapter: TourChapter
}

interface Onboarding {
  /** Étape affichée ; les panneaux s'y adaptent sans toucher à la disposition enregistrée. */
  stop: TourStop | null
  /** Une visite vient de finir : les nouveautés peuvent suivre. */
  ended: boolean
  clearEnded: () => void
  /** Reprend la visite interrompue ; sinon l'ouvre au chapitre demandé. */
  startTour: (chapterId?: string) => void
  /** Où reprendre, « 12/35 » ; `null` si aucune visite n'est en suspens. */
  resumeAt: string | null
}

const OnboardingContext = createContext<Onboarding | null>(null)

export function useOnboardingTour(): Onboarding {
  const value = useContext(OnboardingContext)
  if (!value) throw new Error('useOnboardingTour doit être utilisé dans OnboardingProvider')
  return value
}

/** La visite vit au-dessus des pages : elle passe d'un espace à l'autre, puis revient au point de départ. */
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const isDesktop = Boolean(useVerseCastDesktop())
  const [tour, setTour] = useState<{ index: number; origin: string } | null>(null)
  const [ended, setEnded] = useState(false)
  const [progress, setProgress] = useState(readTourProgress)

  const stops = useMemo(
    () => TOUR.chapters.flatMap((chapter) => chapter.steps.filter((step) => isDesktop || !step.desktopOnly).map((step): TourStop => ({ ...step, chapter }))),
    [isDesktop],
  )

  const resumeIndex = stops.findIndex(({ title }) => title === progress)
  const remember = (index: number) => {
    // Au début ou à la dernière étape, il n'y a rien à reprendre.
    const title = index > 0 && index < stops.length - 1 ? stops[index]!.title : null
    saveTourProgress(title)
    setProgress(title)
  }

  const value: Onboarding = {
    stop: tour ? stops[tour.index]! : null,
    ended,
    clearEnded: () => setEnded(false),
    startTour: (chapterId) =>
      setTour({
        index: resumeIndex > 0 ? resumeIndex : Math.max(0, stops.findIndex(({ chapter }) => chapter.id === chapterId)),
        origin: location.pathname + location.search,
      }),
    resumeAt: resumeIndex > 0 ? `${resumeIndex + 1}/${stops.length}` : null,
  }

  return (
    <OnboardingContext.Provider value={value}>
      {children}
      {tour ? (
        <ProductTour
          stops={stops}
          index={tour.index}
          onIndexChange={(index) => {
            remember(index)
            setTour({ ...tour, index })
          }}
          onClose={() => {
            markSeen([TOUR.id])
            remember(tour.index)
            setTour(null)
            setEnded(true)
            navigate(tour.origin, { replace: true })
          }}
        />
      ) : null}
    </OnboardingContext.Provider>
  )
}

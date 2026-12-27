import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useStableCallback } from '../../hooks/useStableCallback'
import { TOUR, type TourStep } from './content'
import type { TourStop } from './OnboardingProvider'
import { placeCard, type Box } from './placement'

const SPOT_PADDING = 5
const PANEL_RADIUS = 20
/** Délai laissé à un panneau pour apparaître avant de continuer sans projecteur. */
const MISSING_MS = 600

interface Scene {
  spot: (Box & { radius: number }) | null
  card: { left: number; top: number }
}

function measureTarget(target: Element | null): Scene['spot'] {
  const box = target?.getBoundingClientRect()
  if (!target || !box || box.width === 0 || box.height === 0) return null
  return {
    left: Math.round(box.left) - SPOT_PADDING,
    top: Math.round(box.top) - SPOT_PADDING,
    width: Math.round(box.width) + SPOT_PADDING * 2,
    height: Math.round(box.height) + SPOT_PADDING * 2,
    radius: (parseFloat(getComputedStyle(target).borderTopLeftRadius) || PANEL_RADIUS) + SPOT_PADDING,
  }
}

/** Suit la cible image par image : un panneau peut être redimensionné, déplacé ou affiché après coup. */
function useScene({ target, placement }: TourStep, cardRef: { current: HTMLElement | null }): Scene {
  const [scene, setScene] = useState<Scene>({ spot: null, card: { left: 0, top: 0 } })

  useLayoutEffect(() => {
    const startedAt = performance.now()
    let frame = 0
    let revealed = false
    const update = () => {
      frame = requestAnimationFrame(update)
      const card = cardRef.current
      const element = document.querySelector(target)
      const spot = measureTarget(element)
      if (element && spot && !revealed) {
        revealed = true
        element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
      if (!card || (!spot && performance.now() - startedAt < MISSING_MS)) return
      const viewport = { width: window.innerWidth, height: window.innerHeight }
      const next = { spot, card: placeCard(spot, { width: card.offsetWidth, height: card.offsetHeight }, viewport, placement) }
      setScene((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next))
    }
    update()
    return () => cancelAnimationFrame(frame)
  }, [target, placement, cardRef])

  return scene
}

const spaceOf = (search: string) => new URLSearchParams(search).get('espace')

interface ProductTourProps {
  stops: TourStop[]
  index: number
  onIndexChange: (index: number) => void
  onClose: () => void
}

/** Visite guidée : le reste de l'écran est assombri et inactif, rien ne peut partir à l'antenne. */
export function ProductTour({ stops, index, onIndexChange, onClose }: ProductTourProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const step = stops[index]!
  const last = index === stops.length - 1

  useLayoutEffect(() => {
    if (!dialogRef.current?.open) dialogRef.current?.showModal()
    nextRef.current?.focus()
  }, [])
  const { spot, card } = useScene(step, cardRef)

  const goTo = useStableCallback((path: string) => {
    const [pathname, search = ''] = path.split('?')
    if (location.pathname !== pathname || spaceOf(location.search) !== spaceOf(search)) navigate(path, { replace: true })
  })
  useEffect(() => goTo(step.chapter.path), [goTo, step.chapter.path])

  // « Précédent » disparaît à la première étape : le focus ne doit pas se perdre avec lui.
  useEffect(() => {
    if (!cardRef.current?.contains(document.activeElement)) nextRef.current?.focus()
  }, [index])

  const close = () => dialogRef.current?.close()
  const next = () => (last ? close() : onIndexChange(index + 1))
  const previous = () => onIndexChange(Math.max(0, index - 1))

  const handleKeyDown = (event: KeyboardEvent) => {
    event.stopPropagation()
    if (event.key === 'ArrowRight' && !last) next()
    else if (event.key === 'ArrowLeft') previous()
  }

  return (
    <dialog
      ref={dialogRef}
      className="ob ob-tour"
      aria-labelledby="ob-tour-title"
      aria-describedby="ob-tour-text"
      onClose={onClose}
      onKeyDown={handleKeyDown}
      onClick={(event) => event.stopPropagation()}
    >
      {spot ? (
        <div
          className="ob-spot"
          style={{ left: spot.left, top: spot.top, width: spot.width, height: spot.height, borderRadius: spot.radius }}
        />
      ) : (
        <div className="ob-veil" />
      )}
      <div ref={cardRef} className="ob-card ob-tour-card" style={card}>
        <nav className="ob-chapters" aria-label="Chapitres de la visite">
          {TOUR.chapters.map((chapter) => (
            <button
              key={chapter.id}
              type="button"
              aria-current={chapter.id === step.chapter.id ? 'step' : undefined}
              onClick={() => onIndexChange(stops.findIndex((item) => item.chapter.id === chapter.id))}
            >
              {chapter.label}
            </button>
          ))}
        </nav>
        <div aria-live="polite">
          <p className="ob-step">
            Étape {index + 1}/{stops.length}
          </p>
          <h2 id="ob-tour-title">{step.title}</h2>
          <p id="ob-tour-text">{step.description}</p>
        </div>
        <footer>
          {last ? null : (
            <button type="button" className="rg-btn rg-btn-quiet ob-skip" onClick={close}>
              Passer
            </button>
          )}
          {index > 0 ? (
            <button type="button" className="rg-btn" onClick={previous}>
              Précédent
            </button>
          ) : null}
          <button ref={nextRef} type="button" className="rg-btn pf-primary" onClick={next}>
            {last ? 'Terminer' : 'Suivant'}
          </button>
        </footer>
      </div>
    </dialog>
  )
}

import { useState } from 'react'
import { ChevronLeft, ChevronRight, Diamond, Trash2 } from 'lucide-react'
import {
  isAtRest,
  isLocked,
  hasFixedRest,
  keyTimes,
  MAX_KEY_MS,
  propertyOf,
  restValue,
  trackOrigin,
  trackPropertiesFor,
  tracksOf,
  trackValueAt,
  type CanvasElement,
  type Easing,
  type MotionInstant,
  type MotionProfileId,
  type TrackProperty,
  type TrackValue,
} from '@verse-cast/shared'
import { EasingField } from './EasingEditor'
import { DIRECTION_OPTIONS } from './motion-options'

interface KeyframePanelProps {
  element: CanvasElement
  profile: MotionProfileId
  instant: MotionInstant
  /** Piste de l'image clé choisie dans le déroulé ; sinon la courbe vaut pour toutes celles de cet instant. */
  property: TrackProperty | null
  onSeek: (time: number) => void
  onTime: (time: number) => void
  onValue: (property: TrackProperty, value: TrackValue, burst?: string) => void
  onToggle: (property: TrackProperty) => void
  /** Retire toutes les images clés de cet instant. */
  onRemove: () => void
  onEasing: (properties: TrackProperty[], easing: Easing, burst?: string) => void
}

/** Toutes les valeurs d'un objet à l'instant choisi. */
export function KeyframePanel({ element, profile, instant, property: chosen, onSeek, onTime, onValue, onToggle, onRemove, onEasing }: KeyframePanelProps) {
  const motion = tracksOf(element, profile, instant.state)
  const { state, time } = instant
  const times = keyTimes(motion)
  const previous = [...times].reverse().find((at) => at < time)
  const next = times.find((at) => at > time)
  const here = trackPropertiesFor(element).filter((property) => motion.tracks[property]?.some((key) => key.time === time))
  const curved = (chosen && here.includes(chosen) ? [chosen] : here).filter((property) => motion.tracks[property]!.at(-1)!.time > time)
  const curve = curved[0] ? motion.tracks[curved[0]]!.find((key) => key.time === time)!.easing : null
  const following = curved[0] ? motion.tracks[curved[0]]!.find((key) => key.time > time)!.time : time
  const jump = (label: string, Icon: typeof ChevronLeft, to: number | undefined) => (
    <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={label} data-tip={label} disabled={to === undefined} onClick={() => to !== undefined && onSeek(to)}>
      <Icon className="rg-icon-sm" />
    </button>
  )
  return (
    <section className="rg-keyframe" aria-label="Image clé">
      <header>
        {jump('Image clé précédente', ChevronLeft, previous)}
        <Exact label={`Instant, ${DIRECTION_OPTIONS.find(({ value }) => value === state)!.label}`} value={time} min={0} max={MAX_KEY_MS} onChange={(to) => (here.length > 0 ? onTime(Math.round(to)) : onSeek(Math.round(to)))} />
        <span>ms</span>
        {jump('Image clé suivante', ChevronRight, next)}
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Supprimer les images clés de cet instant" data-tip="Supprimer cet instant" disabled={here.length === 0} onClick={onRemove}>
          <Trash2 className="rg-icon-sm" />
        </button>
      </header>
      <ul>
        {trackPropertiesFor(element).map((property) => {
          const { label, unit, min, max } = propertyOf(property)
          const keys = motion.tracks[property]
          const value = keys ? trackValueAt(element, state, property, keys, time) : restValue(element, property)
          const origin = trackOrigin(element, property)
          const factor = unit === '%' ? 100 : 1
          const rest = isAtRest(motion, property, instant) && !hasFixedRest(property)
          const active = here.includes(property)
          return (
            <li key={property} data-active={active || undefined} data-chosen={chosen === property || undefined}>
              <button
                type="button"
                className="rg-motion-toggle"
                aria-pressed={active}
                aria-label={active ? `Retirer l'image clé de ${label}` : `Ajouter une image clé de ${label}`}
                data-tip={active ? 'Retirer cette image clé' : 'Ajouter une image clé ici'}
                onClick={() => onToggle(property)}
              >
                <Diamond className="rg-icon-sm" />
              </button>
              <span data-tip={rest ? (state === 'in' ? 'L’entrée finit ici : cette valeur reste à l’écran' : 'L’objet tel qu’il est à l’écran') : undefined}>
                {label}
                {rest ? <em>{state === 'in' ? 'valeur finale' : 'à l’écran'}</em> : null}
              </span>
              {typeof value === 'string' ? (
                <input type="color" aria-label={label} value={value} onChange={(event) => onValue(property, event.target.value, property)} />
              ) : (
                <Exact
                  label={label}
                  value={Number(((value + origin) * factor).toFixed(1))}
                  min={min * factor}
                  max={max * factor}
                  // Le départ d'une sortie est l'objet entier et net : rien à régler.
                  disabled={isLocked(motion, property, instant)}
                  onChange={(typed) => onValue(property, typed / factor - origin)}
                />
              )}
              <small>{unit}</small>
            </li>
          )
        })}
      </ul>
      {curve ? (
        <EasingField
          label={curved.length > 1 ? 'Courbe vers la suite' : `Courbe : ${propertyOf(curved[0]!).label.toLowerCase()}`}
          easing={curve}
          direction={state === 'out' ? 'out' : 'in'}
          duration={following - time}
          physics={curved.every((property) => property !== 'opacity' && property !== 'color')}
          onChange={(easing, burst) => onEasing(curved, easing, burst)}
        />
      ) : null}
    </section>
  )
}

interface ExactProps {
  label: string
  value: number
  min: number
  max: number
  disabled?: boolean
  onChange: (value: number) => void
}

/** Nombre appliqué à la validation : taper « 400 » ne doit pas passer par 4, puis 40. Les flèches haut et bas l'appliquent aussitôt. */
function Exact({ label, value, min, max, disabled, onChange }: ExactProps) {
  const [typed, setTyped] = useState<string | null>(null)
  const apply = (next: number) => next !== value && onChange(Math.min(max, Math.max(min, next)))
  const commit = () => {
    if (typed !== null && typed.trim() !== '' && Number.isFinite(Number(typed))) apply(Number(typed))
    setTyped(null)
  }
  return (
    <input
      type="number"
      step="any"
      aria-label={label}
      min={min}
      max={max}
      value={typed ?? value}
      disabled={disabled}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setTyped(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit()
        const side = { ArrowUp: 1, ArrowDown: -1 }[event.key]
        if (!side) return
        event.preventDefault()
        setTyped(null)
        apply(Math.round(value) + side * (event.shiftKey ? 10 : 1))
      }}
    />
  )
}

import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Diamond, Play, Plus, Trash2, X } from 'lucide-react'
import {
  createTrack,
  DEFAULT_LAYER_MOTION,
  isTrackMotion,
  keyTimes,
  MAX_KEY_MS,
  MAX_MOTION_DELAY_MS,
  MAX_MOTION_MS,
  motionEnd,
  motionOf,
  shiftTracks,
  tracksStart,
  type CanvasElement,
  type MotionOrder,
  type MotionProfileId,
  type MotionState,
  type ObjectMotion,
  type TrackProperty,
} from '@verse-cast/shared'
import { SegmentField } from './fields'
import { MotionTracks } from './MotionTracks'
import { DIRECTION_OPTIONS, PROFILE_OPTIONS } from './motion-options'

export type PlayStep = 'in' | 'change' | 'out' | 'all'

const STEPS: Array<{ step: PlayStep; label: string }> = [
  { step: 'in', label: 'Entrée' },
  { step: 'change', label: 'Verset suivant' },
  { step: 'out', label: 'Sortie' },
  { step: 'all', label: 'Tout jouer' },
]
const ORDERS: Array<{ order: MotionOrder; label: string; tip: string }> = [
  { order: 'together', label: 'Ensemble', tip: 'Tous en même temps' },
  { order: 'sequence', label: 'À la suite', tip: 'Chacun attend la fin du précédent' },
  { order: 'stagger', label: 'En cascade', tip: 'Un départ tous les dixièmes de seconde' },
]

const SNAP_MS = 50
const FINE_MS = 10
const TICKS_MS = [100, 250, 500, 1000, 2000]

type Grip = 'move' | 'stretch'

interface MotionTimelineProps {
  /** Objets visibles de l'onglet, du fond vers l'avant : c'est aussi l'ordre de départ. */
  elements: CanvasElement[]
  selection: string[]
  profile: MotionProfileId
  direction: MotionState
  enabled: boolean
  /** Lecture en cours, et passage qu'elle montre. */
  playing: { id: number; direction: MotionState } | null
  /** Instant montré à l'arrêt ; `null` : la page est modifiable. */
  playhead: number | null
  onPlayhead: (time: number | null) => void
  onRemoveKey: (id: string, property: TrackProperty, time: number) => void
  autoKey: boolean
  onAutoKey: (on: boolean) => void
  chosen: { id: string; property: TrackProperty; time: number } | null
  onChoose: (id: string, property: TrackProperty, time: number) => void
  onProfileChange: (profile: MotionProfileId) => void
  onDirectionChange: (direction: MotionState) => void
  onSelect: (ids: string[]) => void
  onMotion: (id: string, motion: ObjectMotion | null, burst?: string) => void
  onOrder: (order: MotionOrder) => void
  onPlay: (step: PlayStep) => void
}

export function MotionTimeline({ elements, selection, profile, direction, enabled, playing, playhead, onPlayhead, onRemoveKey, autoKey, onAutoKey, chosen, onChoose, onProfileChange, onDirectionChange, onSelect, onMotion, onOrder, onPlay }: MotionTimelineProps) {
  const [drag, setDrag] = useState<{ id: string; grip: Grip; from: number; width: number; start: ObjectMotion; motion: ObjectMotion; span: number } | null>(null)
  const motionFor = (element: CanvasElement) => (drag?.id === element.id ? drag.motion : motionOf(element, profile, direction))
  const end = Math.max(0, ...elements.map((element) => motionEnd(motionOf(element, profile, direction))))
  // L'échelle ne bouge pas pendant un geste : la barre resterait sinon en retard sur le pointeur.
  const span = drag?.span ?? Math.max(1000, Math.ceil((end * 1.2) / 500) * 500)
  const tick = TICKS_MS.find((step) => span / step <= 8) ?? 5000
  const percent = (ms: number) => `${(ms / span) * 100}%`

  const shift = (motion: ObjectMotion, grip: Grip, ms: number, snap: number): ObjectMotion => {
    if (isTrackMotion(motion)) return shiftTracks(motion, Math.round(ms / snap) * snap)
    const to = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round((value + ms) / snap) * snap))
    return grip === 'move' ? { ...motion, delay: to(motion.delay, 0, MAX_MOTION_DELAY_MS) } : { ...motion, duration: to(motion.duration, 0, MAX_MOTION_MS) }
  }
  const grab = (event: PointerEvent<HTMLElement>, element: CanvasElement, motion: ObjectMotion, grip: Grip) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.focus()
    if (!selection.includes(element.id)) onSelect([element.id])
    const lane = event.currentTarget.closest('.rg-motion-lane')!
    setDrag({ id: element.id, grip, from: event.clientX, width: lane.clientWidth, start: motion, motion, span })
  }
  const move = (event: PointerEvent<HTMLElement>) => {
    if (drag && event.currentTarget.hasPointerCapture(event.pointerId)) {
      setDrag({ ...drag, motion: shift(drag.start, drag.grip, ((event.clientX - drag.from) / drag.width) * drag.span, event.altKey ? FINE_MS : SNAP_MS) })
    }
  }
  const drop = () => {
    if (drag && drag.motion !== drag.start) onMotion(drag.id, drag.motion)
    setDrag(null)
  }
  const nudge = (event: KeyboardEvent, element: CanvasElement, motion: ObjectMotion, grip: Grip) => {
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      onMotion(element.id, null)
      return
    }
    const side = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!side) return
    event.preventDefault()
    const step = event.altKey ? FINE_MS : SNAP_MS
    onMotion(element.id, shift(motion, grip, side * step, step), `${grip}`)
  }
  const timing = (motion: ObjectMotion) => (isTrackMotion(motion) ? { delay: tracksStart(motion.tracks), duration: motionEnd(motion) - tracksStart(motion.tracks) } : motion)
  const gripProps = (element: CanvasElement, motion: ObjectMotion, grip: Grip) => ({
    role: 'slider',
    tabIndex: 0,
    'aria-label': `${grip === 'move' ? 'Délai' : 'Durée'} de ${element.name}`,
    'aria-valuemin': 0,
    'aria-valuemax': grip === 'move' ? MAX_MOTION_DELAY_MS : MAX_MOTION_MS,
    'aria-valuenow': timing(motion)[grip === 'move' ? 'delay' : 'duration'],
    'aria-valuetext': `${timing(motion)[grip === 'move' ? 'delay' : 'duration']} ms`,
    onPointerDown: (event: PointerEvent<HTMLElement>) => grab(event, element, motion, grip),
    onPointerMove: move,
    onPointerUp: drop,
    onPointerCancel: () => setDrag(null),
    onKeyDown: (event: KeyboardEvent) => nudge(event, element, motion, grip),
  })

  // Les pistes de l'objet choisi doivent être à l'écran : c'est là qu'on travaille.
  const rowsRef = useRef<HTMLDivElement>(null)
  const [first] = selection
  useEffect(() => {
    const rows = rowsRef.current
    const row = rows?.querySelector<HTMLElement>('[data-selected]')
    if (rows && row) rows.scrollTop = row.offsetTop - 24
  }, [first])

  /** Premier réglage : un fondu, ou une légère impulsion quand le verset change. */
  const firstMotion = (element: CanvasElement): ObjectMotion => (direction === 'change' ? { tracks: { scale: createTrack(element, 'change', 'scale', {}) } } : DEFAULT_LAYER_MOTION[direction])

  const seek = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const time = Math.min(span, Math.max(0, ((event.clientX - box.left) / box.width) * span))
    // S'arrête sur les images clés de l'objet choisi : on tombe juste sans viser. Alt : au plus fin.
    const near = elements.flatMap((element) => {
      const motion = selection.includes(element.id) ? motionOf(element, profile, direction) : null
      return motion && isTrackMotion(motion) ? keyTimes(motion) : []
    }).find((at) => (Math.abs(at - time) / span) * box.width < 6)
    onPlayhead(event.altKey ? Math.round(time) : (near ?? Math.round(time / FINE_MS) * FINE_MS))
  }
  const seekKey = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!step) return
    event.preventDefault()
    onPlayhead(Math.min(MAX_KEY_MS, Math.max(0, Math.round((playhead ?? 0) + step * (event.shiftKey ? 100 : FINE_MS)))))
  }

  return (
    <section className="rg-motion" aria-label="Déroulé des animations">
      <div className="rg-motion-bar">
        <SegmentField label="Profil montré" value={profile} options={PROFILE_OPTIONS} onChange={onProfileChange} />
        <SegmentField label="Moment montré" value={direction} options={DIRECTION_OPTIONS} onChange={onDirectionChange} />
        <button type="button" className="rg-btn rg-motion-auto" aria-pressed={autoKey} data-tip="Chaque réglage de l’objet crée une image clé à cet instant" data-tip-placement="top" onClick={() => onAutoKey(!autoKey)}>
          <Diamond className="rg-icon-sm" aria-hidden="true" />
          Auto-key
        </button>
        <span role="group" aria-label="Ordre de départ">
          {ORDERS.map(({ order, label, tip }) => (
            <button key={order} type="button" className="rg-btn rg-btn-quiet" data-tip={tip} data-tip-placement="top" disabled={end === 0} onClick={() => onOrder(order)}>
              {label}
            </button>
          ))}
        </span>
        <span className="rg-spacer" />
        <span role="group" aria-label="Jouer les animations">
          {STEPS.map(({ step, label }) => (
            <button key={step} type="button" className="rg-btn" disabled={!enabled && step !== 'change'} onClick={() => onPlay(step)}>
              <Play className="rg-icon-sm" aria-hidden="true" />
              {label}
            </button>
          ))}
        </span>
      </div>
      {elements.length === 0 ? (
        <p className="rg-empty">Aucun objet visible dans cet onglet.</p>
      ) : (
        <div ref={rowsRef} className="rg-motion-rows vc-scroll">
          <div className="rg-motion-row rg-motion-scale">
            {playhead === null ? (
              <span className="rg-hint">Glissez ici →</span>
            ) : (
              <button type="button" data-tip="Quitter l'arrêt sur image (Échap)" data-tip-placement="top" onClick={() => onPlayhead(null)}>
                <X className="rg-icon-sm" aria-hidden="true" />
                {playhead} ms
              </button>
            )}
            <span
              role="slider"
              tabIndex={0}
              aria-label="Tête de lecture"
              aria-valuemin={0}
              aria-valuemax={span}
              aria-valuenow={playhead ?? 0}
              aria-valuetext={playhead === null ? 'Page modifiable' : `${playhead} ms`}
              onPointerDown={(event) => {
                if (event.button !== 0) return
                event.preventDefault()
                event.currentTarget.setPointerCapture(event.pointerId)
                event.currentTarget.focus()
                seek(event)
              }}
              onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && seek(event)}
              onKeyDown={seekKey}
            >
              {Array.from({ length: Math.ceil(span / tick) }, (_, index) => index * tick).map((ms) => (
                <i key={ms} style={{ left: percent(ms) }}>
                  {(ms / 1000).toLocaleString('fr-FR')} s
                </i>
              ))}
            </span>
          </div>
          {elements.map((element) => {
            const motion = motionFor(element)
            const selected = selection.includes(element.id)
            return (
              <Fragment key={element.id}>
                <div className="rg-motion-row" data-selected={selected || undefined}>
                  <span className="rg-motion-name">
                    <button type="button" onClick={(event) => onSelect(event.shiftKey || event.ctrlKey ? [...new Set([...selection, element.id])] : [element.id])}>
                      {element.name}
                    </button>
                    {motion ? (
                      <button type="button" aria-label={`Supprimer l'animation de ${element.name}`} data-tip="Supprimer cette animation" data-tip-placement="top" onClick={() => onMotion(element.id, null)}>
                        <Trash2 className="rg-icon-sm" />
                      </button>
                    ) : null}
                  </span>
                  <div className="rg-motion-lane">
                    {motion && isTrackMotion(motion) && motionEnd(motion) === 0 && keyTimes(motion).length === 0 ? (
                      <span className="rg-hint">Choisissez une propriété à animer</span>
                    ) : motion ? (
                      <div className="rg-motion-clip" style={{ left: percent(timing(motion).delay), width: percent(timing(motion).duration) }}>
                        <span className="rg-motion-body" data-tip="Glisser : délai. Alt : au plus fin" data-tip-placement="top" {...gripProps(element, motion, 'move')}>
                          {isTrackMotion(motion) ? `Images clés · ${timing(motion).duration} ms` : `${motion.duration} ms`}
                        </span>
                        {isTrackMotion(motion) ? null : <span className="rg-motion-edge" {...gripProps(element, motion, 'stretch')} />}
                      </div>
                    ) : (
                      <button type="button" className="rg-motion-add" onClick={() => onMotion(element.id, firstMotion(element))}>
                        <Plus className="rg-icon-sm" aria-hidden="true" />
                        Animer
                      </button>
                    )}
                  </div>
                </div>
                {selected && isTrackMotion(motion) ? <MotionTracks element={element} state={direction} motion={motion} span={span} playhead={playhead} chosen={chosen?.id === element.id ? chosen : null} onChoose={(property, time) => onChoose(element.id, property, time)} onRemoveKey={(property, time) => onRemoveKey(element.id, property, time)} onChange={(next, burst) => onMotion(element.id, next, burst)} /> : null}
              </Fragment>
            )
          })}
          {playhead !== null ? (
            <span className="rg-motion-head" aria-hidden="true">
              <span style={{ left: percent(playhead) }} />
            </span>
          ) : null}
          {playing?.direction === direction ? <Playhead key={playing.id} span={span} /> : null}
        </div>
      )}
    </section>
  )
}

/** Trait qui avance avec la lecture. */
function Playhead({ span }: { span: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const spanRef = useRef(span)
  useEffect(() => {
    const animation = ref.current?.animate([{ left: '0%' }, { left: '100%' }], { duration: spanRef.current, fill: 'forwards' })
    return () => animation?.cancel()
  }, [])
  return (
    <span className="rg-motion-head" aria-hidden="true">
      <span ref={ref} />
    </span>
  )
}

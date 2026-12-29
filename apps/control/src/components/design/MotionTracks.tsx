import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Diamond, X } from 'lucide-react'
import {
  addKey,
  createTrack,
  linkKeys,
  MAX_KEY_MS,
  MAX_KEYS_PER_TRACK,
  propertyOf,
  restValue,
  setTrack,
  trackPropertiesFor,
  type CanvasElement,
  type Keyframe,
  type MotionState,
  type TrackMotion,
  type TrackProperty,
} from '@verse-cast/shared'
import { Combobox } from '../Combobox'
import { EasingEditor } from './EasingEditor'
import { FieldPopover } from './FieldPopover'

const SNAP_MS = 50
const FINE_MS = 10
const DUPLICATE_MS = 100
const DRAG_THRESHOLD_PX = 3

interface MotionTracksProps {
  element: CanvasElement
  state: MotionState
  motion: TrackMotion
  /** Durée montrée par toute la largeur, en millisecondes. */
  span: number
  playhead: number | null
  /** Image clé choisie sur cet objet. */
  chosen: { property: TrackProperty; time: number } | null
  onChoose: (property: TrackProperty, time: number) => void
  onRemoveKey: (property: TrackProperty, time: number) => void
  onChange: (motion: TrackMotion, burst?: string) => void
}

/** Pistes d'un objet : une par propriété animée. */
export function MotionTracks({ element, state, motion, span, playhead, chosen, onChoose, onRemoveKey, onChange }: MotionTracksProps) {
  const free = trackPropertiesFor(element).filter((property) => !motion.tracks[property])
  const update = (property: TrackProperty, keys: Keyframe[] | null, burst?: string) => {
    onChange(setTrack(motion, property, keys && linkKeys(element, state, property, keys)), burst && `${property}:${burst}`)
  }
  return (
    <>
      {trackPropertiesFor(element).map((property) => {
        const keys = motion.tracks[property]
        return keys ? <Track key={property} element={element} state={state} property={property} keys={keys} span={span} playhead={playhead} chosen={chosen?.property === property ? chosen.time : null} onChoose={(time) => onChoose(property, time)} onRemoveKey={(time) => onRemoveKey(property, time)} onChange={(next, burst) => update(property, next, burst)} /> : null
      })}
      {free.length > 0 ? (
        <div className="rg-motion-row rg-motion-track">
          <Combobox
            ariaLabel={`Animer une propriété de ${element.name}`}
            placeholder="Propriété…"
            value=""
            options={free.map((property) => ({ value: property, label: propertyOf(property).label }))}
            onChange={(value) => {
              const property = value as TrackProperty
              const keys = createTrack(element, state, property, motion.tracks)
              update(property, keys)
              onChoose(property, (keys.find((key) => key.value !== null) ?? keys[0]!).time)
            }}
          />
          <span />
        </div>
      ) : null}
    </>
  )
}

interface TrackProps extends Pick<MotionTracksProps, 'element' | 'state' | 'span' | 'playhead'> {
  property: TrackProperty
  keys: Keyframe[]
  chosen: number | null
  onChoose: (time: number) => void
  onRemoveKey: (time: number) => void
  onChange: (keys: Keyframe[] | null, burst?: string) => void
}

function Track({ element, state, property, keys, span, playhead, chosen, onChoose, onRemoveKey, onChange }: TrackProps) {
  const { label } = propertyOf(property)
  const laneRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ index: number; from: number; moved: boolean } | null>(null)
  const [dragged, setDragged] = useState<{ index: number; time: number } | null>(null)
  const [open, setOpen] = useState<{ time: number; anchor: HTMLElement } | null>(null)
  const shown = dragged ? keys.map((key, index) => (index === dragged.index ? { ...key, time: dragged.time } : key)) : keys
  const opened = open ? keys.findIndex((key) => key.time === open.time) : -1
  const percent = (ms: number) => `${(ms / span) * 100}%`
  const full = keys.length >= MAX_KEYS_PER_TRACK

  /** Deux images clés au même instant se cacheraient l'une l'autre. */
  const freeTime = (time: number, except?: number) => {
    let at = Math.min(MAX_KEY_MS, Math.max(0, time))
    while (keys.some((key, index) => index !== except && key.time === at)) at += at >= MAX_KEY_MS ? -FINE_MS : FINE_MS
    return at
  }
  const moveKey = (index: number, time: number, burst?: string) => {
    const at = freeTime(time, index)
    onChange(keys.map((key, item) => (item === index ? { ...key, time: at } : key)), burst)
    onChoose(at)
  }
  const duplicate = (index: number) => {
    const key = keys[index]!
    if (full) return
    const time = freeTime(key.time + DUPLICATE_MS)
    onChange([...keys, { ...key, value: key.value ?? restValue(element, property), time }])
    onChoose(time)
  }
  const addAt = (time: number) => {
    if (full) return
    const at = freeTime(Math.round(time / FINE_MS) * FINE_MS)
    onChange(addKey(element, state, property, keys, at))
    onChoose(at)
  }
  const timeAt = (clientX: number) => {
    const box = laneRef.current!.getBoundingClientRect()
    return ((clientX - box.left) / box.width) * span
  }

  const grab = (event: PointerEvent<HTMLElement>, index: number) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { index, from: event.clientX, moved: false }
  }
  const drag = (event: PointerEvent<HTMLElement>) => {
    const current = dragRef.current
    if (!current || (!current.moved && Math.abs(event.clientX - current.from) < DRAG_THRESHOLD_PX)) return
    current.moved = true
    setOpen(null)
    const snap = event.altKey ? FINE_MS : SNAP_MS
    const time = keys[current.index]!.time + ((event.clientX - current.from) / laneRef.current!.clientWidth) * span
    setDragged({ index: current.index, time: Math.min(MAX_KEY_MS, Math.max(0, Math.round(time / snap) * snap)) })
  }
  const drop = () => {
    if (dragged) moveKey(dragged.index, dragged.time)
    setDragged(null)
  }
  const press = (event: KeyboardEvent, index: number) => {
    const side = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (side) moveKey(index, keys[index]!.time + side * (event.altKey ? FINE_MS : SNAP_MS), 'fleches')
    else if (event.key === 'Delete' || event.key === 'Backspace') onRemoveKey(keys[index]!.time)
    else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd') duplicate(index)
    else return
    event.preventDefault()
  }
  return (
    <div className="rg-motion-row rg-motion-track" data-keys="">
      <span className="rg-motion-label">
        <span>{label}</span>
        <button type="button" aria-label={`Ajouter une image clé à ${label}`} data-tip={playhead === null ? 'Ajouter une image clé' : 'Ajouter à la tête de lecture'} data-tip-placement="top" disabled={full} onClick={() => addAt(playhead ?? (keys[0]!.time + keys[keys.length - 1]!.time) / 2)}>
          <Diamond className="rg-icon-sm" />
        </button>
        <button type="button" aria-label={`Retirer la piste ${label}`} data-tip="Retirer la piste" data-tip-placement="top" onClick={() => onChange(null)}>
          <X className="rg-icon-sm" />
        </button>
      </span>
      <div ref={laneRef} className="rg-motion-lane" onDoubleClick={(event) => event.target === event.currentTarget && addAt(timeAt(event.clientX))}>
        {shown.slice(0, -1).map((key, index) => {
          const end = shown[index + 1]!.time
          return end > key.time ? (
            <button
              key={`segment-${index}`}
              type="button"
              className="rg-motion-segment"
              aria-label={`Courbe de ${label}, de ${key.time} à ${end} ms`}
              data-tip="Courbe"
              data-tip-placement="top"
              style={{ left: percent(key.time), width: percent(end - key.time) }}
              onClick={(event) => {
                onChoose(key.time)
                setOpen({ time: key.time, anchor: event.currentTarget })
              }}
            />
          ) : null
        })}
        {shown.map((key, index) => (
          <button
            key={`cle-${index}`}
            type="button"
            className="rg-motion-key"
            data-linked={key.value === null || undefined}
            aria-pressed={chosen === key.time}
            aria-label={`Image clé de ${label} à ${key.time} ms`}
            data-tip={`${key.time} ms`}
            data-tip-placement="top"
            style={{ left: percent(key.time) }}
            onPointerDown={(event) => grab(event, index)}
            onPointerMove={drag}
            onPointerUp={drop}
            onPointerCancel={() => setDragged(null)}
            onLostPointerCapture={() => {
              // Le clic arrive juste après : il doit encore savoir si la clé a bougé.
              window.setTimeout(() => (dragRef.current = null))
            }}
            onClick={() => dragRef.current?.moved || onChoose(key.time)}
            onKeyDown={(event) => press(event, index)}
          />
        ))}
      </div>
      {open && opened >= 0 && keys[opened + 1] ? (
        <FieldPopover open anchor={open.anchor} label={`Courbe de ${label}`} onClose={() => setOpen(null)} className="rg-curve-popover">
          <EasingEditor
            easing={keys[opened]!.easing}
            direction={state === 'out' ? 'out' : 'in'}
            duration={keys[opened + 1]!.time - keys[opened]!.time}
            physics={property !== 'opacity' && property !== 'color'}
            onChange={(easing, burst) => onChange(keys.map((key, index) => (index === opened ? { ...key, easing } : key)), burst)}
          />
        </FieldPopover>
      ) : null}
    </div>
  )
}

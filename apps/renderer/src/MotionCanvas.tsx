import { useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import {
  buildCanvasValues,
  contentKeyOf,
  isElementShown,
  isMotionEnabled,
  motionLayer,
  motionOf,
  motionPlay,
  passMotion,
  renderCanvasText,
  resolveCanvasTextZones,
  textChangeOf,
  textChangePlay,
  WELCOME_FADE_MS,
  type CanvasDesign,
  type CanvasText,
  type CanvasTextZone,
  type CanvasValues,
  type DisplayState,
  type MotionDirection,
  type MotionLayer,
  type MotionPass,
  type MotionPlay,
  type MotionProfileId,
  type MotionState,
  type SceneKind,
  type TextChange,
  type ThemeConfig,
} from '@verse-cast/shared'
import { OverlayImage, outlineOf, ShapeLayer, TextLayer, useLiveValues } from './CanvasLayer'
import { MotionScrubContext, useMotionLayers, useMotionPlay, type MotionEntrance, type MotionFrame } from './useCanvasMotion'

/** Canevas animé objet par objet. Copie identique dans apps/control et apps/renderer. */

interface MotionCanvasProps {
  state: DisplayState
  kind: SceneKind
  theme: ThemeConfig
  design: CanvasDesign
  profile: MotionProfileId
  entrance: MotionEntrance | null
}

export function MotionCanvas({ state, kind, theme, design, profile, entrance }: MotionCanvasProps) {
  const live = useLiveValues(design, state.clock)
  const { mode, verses, layout, next, publicBlack, stageName, serviceName } = state
  const contentKey = mode === 'verse' ? contentKeyOf(verses) : ''
  const frame: MotionFrame = { design, theme, contentKey, shown: { mode, verses: contentKey ? verses : [], layout, next, publicBlack, stageName, serviceName } }
  // À vide, le dessin est celui des versets : voir `resolveSceneTheme`.
  const source = kind === 'song' && state.theme.song && design === state.theme.song.canvas ? 'song' : 'verse'
  const values = buildCanvasValues(frame.shown, live)
  const fresh = state.off ? [] : design.elements.filter((element) => isElementShown(element, frame.shown, values, design.longFrom)).map((element) => motionLayer(source, element, frame))

  const welcomeRef = useRef(false)
  const { run, current, leaving, changed, arrived, phase, waitFor } = useMotionLayers(fresh, {
    moment: { mode, key: contentKey, source },
    profile,
    cut: state.transition === 'cut',
    entrance,
    waitMs: welcomeRef.current ? WELCOME_FADE_MS : 0,
  })
  useEffect(() => {
    welcomeRef.current = state.welcome !== undefined
  })

  if (mode === 'black') return null

  const details = new Map<MotionFrame, { values: CanvasValues; zones: Record<string, CanvasTextZone> }>()
  const detailsOf = (item: MotionFrame) => {
    const known = details.get(item)
    if (known) return known
    const itemValues = item === frame ? values : buildCanvasValues(item.shown, live)
    const found = { values: itemValues, zones: resolveCanvasTextZones(item.design.elements, item.shown, itemValues, item.design.longFrom) }
    details.set(item, found)
    return found
  }
  // Un objet qui sort garde sa place parmi les calques ; celui d'un autre dessin passe dessous.
  const order = new Map(design.elements.map((element, index) => [element.id, index]))
  const rankOf = (layer: MotionLayer<MotionFrame>) => (layer.source === source ? (order.get(layer.element.id) ?? -1) : -1)
  const layers: Array<{ layer: MotionLayer<MotionFrame>; pass?: MotionPass; direction: MotionDirection; changeRun?: number }> = [
    ...leaving.map((layer) => ({ layer, pass: layer, direction: 'out' as const })),
    ...current.map((layer) => ({ layer, pass: arrived.get(layer.key), direction: 'in' as const, changeRun: changed.has(layer.key) ? run : undefined })),
  ].sort((a, b) => rankOf(a.layer) - rankOf(b.layer))

  return (
    <div data-canvas-layer="" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      {state.overlay ? <OverlayImage overlay={state.overlay} /> : null}
      {layers.map(({ layer, pass, direction, changeRun }) => {
        const item = detailsOf(layer.frame)
        return (
          <MotionElement
            key={layer.key}
            layer={layer}
            pass={pass}
            direction={direction}
            changeRun={changeRun}
            profile={profile}
            waitMs={pass ? waitFor(pass) : 0}
            values={item.values}
            zone={item.zones[layer.element.id]}
            change={phase === 'none' ? null : textChangeOf(layer.frame.design, layer.frame.theme, profile)}
          />
        )
      })}
    </div>
  )
}

interface MotionElementProps {
  layer: MotionLayer<MotionFrame>
  /** Passage qui a amené ou renvoyé l'objet ; absent s'il est simplement en place. */
  pass: MotionPass | undefined
  direction: MotionDirection
  /** Changement de texte auquel l'objet, resté en place, peut réagir. */
  changeRun: number | undefined
  profile: MotionProfileId
  waitMs: number
  values: CanvasValues
  zone: CanvasTextZone | undefined
  change: TextChange | null
}

function MotionElement({ layer, pass, direction, changeRun, profile, waitMs, values, zone, change }: MotionElementProps) {
  const { element, frame } = layer
  const { text } = element
  const objectRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const scrub = useContext(MotionScrubContext)
  const own = (moment: MotionState) => (isMotionEnabled(frame.design, profile) ? motionOf(element, profile, moment) : null)
  const reacts = !pass && changeRun !== undefined && own('change') !== null
  const id = pass ? `${direction}-${pass.run}` : reacts ? `change-${changeRun}` : null
  const playOn = (surface: 'object' | 'backdrop') => () => {
    const moment = scrub?.state ?? (reacts ? 'change' : null)
    if (moment) {
      const still = own(moment)
      return still && motionPlay(element, still, moment, surface)
    }
    const motion = pass ? passMotion(element, frame.design, frame.theme, profile, pass.phase, direction) : null
    return motion && motionPlay(element, motion, direction, surface, waitMs)
  }
  useMotionPlay(objectRef, id, playOn('object'))
  useMotionPlay(backdropRef, id, playOn('backdrop'))

  const placed: CSSProperties = {
    position: 'absolute',
    left: element.x,
    top: element.y,
    width: element.width,
    height: element.height,
    opacity: element.opacity,
    transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
  }
  return (
    <>
      {/* À part : dans un parent translucide, ombré ou fusionné, le flou ne verrait plus le fond. */}
      {element.blur > 0 ? <div ref={backdropRef} data-mixes="" style={{ ...placed, ...outlineOf(element), backdropFilter: `blur(${element.blur}px)` }} /> : null}
      <div ref={objectRef} data-motion={element.id} data-mixes={element.blend && element.blend !== 'normal' ? '' : undefined} style={{ ...placed, mixBlendMode: element.blend }}>
        <ShapeLayer element={element} />
        {text ? (
          <TextSwap
            text={text}
            size={{ width: element.width, height: element.height }}
            face={{
              content: renderCanvasText(text, values),
              following: text.follow ? renderCanvasText({ ...text, content: '{{suivant}}' }, values) : undefined,
              zone: zone && { top: zone.top - element.y, height: zone.height },
            }}
            contentKey={frame.contentKey}
            change={change}
          />
        ) : null}
      </div>
    </>
  )
}

interface Face {
  content: string
  following?: string
  zone?: CanvasTextZone
}

interface TextSwapProps {
  text: CanvasText
  size: { width: number; height: number }
  face: Face
  contentKey: string
  /** `null` : le texte change d'un coup. */
  change: TextChange | null
}

interface Swap {
  key: string
  id: number
  /** Transition en cours ; `null` : le texte est simplement là. */
  change: TextChange | null
  old: Face | null
}

/** Passe d'un texte au suivant sans toucher à l'objet. Une heure qui avance ne fond pas : le contenu est le même. */
function TextSwap({ text, size, face, contentKey, change }: TextSwapProps) {
  const drawnRef = useRef(face)
  const [stored, setStored] = useState<Swap>(() => ({ key: contentKey, id: 0, change: null, old: null }))
  let now = stored
  if (contentKey !== stored.key) {
    const drawn = drawnRef.current
    if (!change || !textChangePlay(change, 'in')) now = { key: contentKey, id: stored.id, change: null, old: null }
    else if (drawn.content === face.content && drawn.following === face.following) now = { ...stored, key: contentKey }
    else now = { key: contentKey, id: stored.id + 1, change, old: drawn }
    setStored(now)
  }
  useLayoutEffect(() => {
    drawnRef.current = face
  })
  const { id, old } = now
  const duration = now.change?.duration ?? 0
  useEffect(() => {
    if (!old) return
    const timer = window.setTimeout(() => setStored((swap) => (swap.id === id ? { ...swap, old: null } : swap)), duration)
    return () => window.clearTimeout(timer)
  }, [id, old, duration])

  const playTo = (direction: MotionDirection) => () => now.change && textChangePlay(now.change, direction)
  return (
    // Aux dimensions de l'objet au repos : un cadre animé découvre le texte sans le recouper.
    <div style={{ position: 'absolute', inset: 0, clipPath: 'var(--vc-motion-clip, none)' }}>
      {old ? <TextFace key={id - 1} text={text} size={size} face={old} playId={`out-${id}`} play={playTo('out')} /> : null}
      <TextFace key={id} text={text} size={size} face={face} playId={now.change ? `in-${id}` : null} play={playTo('in')} />
    </div>
  )
}

interface TextFaceProps {
  text: CanvasText
  size: { width: number; height: number }
  face: Face
  playId: string | null
  play: () => MotionPlay | null
}

function TextFace({ text, size, face, playId, play }: TextFaceProps) {
  const ref = useRef<HTMLDivElement>(null)
  useMotionPlay(ref, playId, play, false)
  return (
    <div ref={ref} style={{ position: 'absolute', top: 0, left: 0, ...size }}>
      <TextLayer text={text} content={face.content} following={face.following} zone={face.zone} />
    </div>
  )
}

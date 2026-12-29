import { useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent, type ReactNode } from 'react'
import { Braces, ChartNoAxesGantt, Grid3x3, ImagePlus, Magnet, Minus, Paintbrush, Play, Plus, Ruler, Scan, Shapes, Square, Type, Video } from 'lucide-react'
import {
  boundsOf,
  cameraArea,
  buildCanvasValues,
  CANVAS_HEIGHT,
  CANVAS_VARIABLES,
  CANVAS_WIDTH,
  canvasId,
  createCanvasElement,
  createCanvasText,
  elementBounds,
  isElementShown,
  clearMotion,
  createTrack,
  removeKeys,
  isMotionEnabled,
  moveInstant,
  poseElement,
  scaleAt,
  setTrack,
  setValueAt,
  trackPropertiesFor,
  tracksOf,
  addKey,
  writePose,
  motionEnd,
  motionOf,
  orderMotions,
  textChangeOf,
  withDesignMotion,
  withMotion,
  isVideoUrl,
  layoutElements,
  MAX_CANVAS_ELEMENTS,
  reorderElements,
  resizeElement,
  SAFE_X,
  SAFE_Y,
  snapMove,
  snapTargets,
  verseCastAssetUrl,
  withLayout,
  type CanvasDesign,
  type CameraSpace,
  type CanvasElement,
  type CanvasGuide,
  type CanvasHandle,
  type CanvasShape,
  type ContentKind,
  type MotionOrder,
  type MotionState,
  type TrackProperty,
  type ThemeConfig,
} from '@verse-cast/shared'
import { useSessionState } from '../../hooks/useSessionState'
import { useStableCallback } from '../../hooks/useStableCallback'
import { uploadMedia } from '../../lib/upload-image'
import { PreviewStage } from '../PreviewStage'
import { MotionScrubContext } from '../useCanvasMotion'
import { CanvasInspector } from './CanvasInspector'
import { CanvasLayers } from './CanvasLayers'
import { CANVAS_SHAPES } from './canvas-shapes'
import { downloadBlob } from '../../lib/download'
import { isPageSized, placeDecor, renderPreview, renderTemplate, templateFileName, templateFrames } from './decor'
import { layoutLabel, layoutsFor, SAMPLE_LIVE, sampleState, type SampleLength } from './samples'
import { SegmentField } from './fields'
import { KeyframePanel } from './KeyframePanel'
import { DIRECTION_OPTIONS } from './motion-options'
import type { MotionSettings } from './MotionFields'
import { MotionTimeline, type PlayStep } from './MotionTimeline'
import { useDialogs } from '../dialogs/DialogsProvider'

const VARIABLE_GROUPS = [...new Set(CANVAS_VARIABLES.map((variable) => variable.group))]

interface CanvasEditorProps {
  /** Nom du thème, repris dans les fichiers exportés. */
  name: string
  kind: ContentKind
  /** Style complet du contenu modifié ; son dessin est `design`. */
  style: ThemeConfig
  design: CanvasDesign
  transparent: boolean
  onMakeTransparent: () => void
  header: ReactNode
  status: ReactNode
  /** Réglages de la page propres au thème, sous le fond. */
  pageSettings: ReactNode
  alternate: boolean
  onChange: (design: CanvasDesign, burst?: string) => void
  onStyleChange: (patch: Partial<ThemeConfig>, burst?: string) => void
  onPlayTransition: () => void
  motion: Pick<MotionSettings, 'profile' | 'onProfileChange' | 'profileNote'>
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
}

type Gesture =
  | { type: 'press' | 'move'; ids: string[]; start: CanvasDesign }
  | { type: 'resize'; element: CanvasElement; handle: CanvasHandle; start: CanvasDesign }
  | { type: 'rotate'; element: CanvasElement; start: CanvasDesign }
  | { type: 'marquee'; keep: string[] }

interface Point {
  x: number
  y: number
}

const HANDLES: CanvasHandle[] = [
  { x: -1, y: -1 },
  { x: 0, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: 0 },
]
const CURSORS = ['ns-resize', 'nesw-resize', 'ew-resize', 'nwse-resize']
const DRAG_THRESHOLD_PX = 3
const SNAP_PX = 7
const GAP_PX = 56
const ZOOM_MIN = 0.1
const ZOOM_MAX = 3
/** Temps de voir le résultat entre deux passages. */
const PLAY_PAUSE_MS = 500

/** Copie conservée d'un thème à l'autre. */
let clipboard: CanvasElement[] = []

const cursorFor = ({ x, y }: CanvasHandle, rotation: number) => {
  const angle = (Math.atan2(x, -y) * 180) / Math.PI + rotation
  return CURSORS[((Math.round(angle / 45) % 4) + 4) % 4]
}

/** Champ où l'on écrit, ou menu ouvert : le clavier leur appartient. */
const isField = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  target.closest('input:not([type="range"], [type="color"]), textarea, select, dialog, [role="listbox"], .vc-combobox-menu, [aria-haspopup="listbox"][aria-expanded="true"]') !== null

/** Réglage qui garde le focus après usage : il ne lui faut que les flèches et Entrée. */
const usesArrows = (target: EventTarget | null) =>
  target instanceof Element && target.closest('input, [role="slider"], [aria-haspopup="listbox"]') !== null

export function CanvasEditor({
  name,
  kind,
  style,
  design: page,
  transparent,
  onMakeTransparent,
  header,
  status,
  pageSettings,
  alternate,
  onChange: onPageChange,
  onStyleChange,
  onPlayTransition,
  motion,
  notify,
}: CanvasEditorProps) {
  const [selection, setSelection] = useState<string[]>([])
  const { confirm, pickImage } = useDialogs()
  const [draft, setDraft] = useState<CanvasDesign | null>(null)
  const [guides, setGuides] = useState<CanvasGuide[]>([])
  const [marquee, setMarquee] = useState<{ from: Point; to: Point } | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [length, setLength] = useState<SampleLength>('short')
  /** Seulement les objets de l'onglet ouvert : ce qu'on y change ne touche pas les autres. */
  const design = useMemo(() => ({ ...page, elements: layoutElements(page, length) }), [page, length])
  const onChange = (next: CanvasDesign, burst?: string) => onPageChange(withLayout({ ...page, background: next.background, longFrom: next.longFrom, motion: next.motion }, length, next.elements), burst)
  const [snapping, setSnapping] = useState(true)
  const [grid, setGrid] = useState(false)
  const [margins, setMargins] = useState(false)
  /** `null` : la page s'ajuste à la place disponible. */
  const [zoom, setZoom] = useState<number | null>(null)
  const [room, setRoom] = useState({ width: 0, height: 0 })
  const [menu, setMenu] = useState<'shapes' | 'variables' | 'decor' | null>(null)
  const [pointer, setPointer] = useState<Point | null>(null)

  const viewportRef = useRef<HTMLDivElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const gestureRef = useRef<{ gesture: Gesture; from: Point; moved: boolean } | null>(null)
  const pressedRef = useRef<string | null>(null)

  const shown = draft ?? design
  // L'exemple suit l'onglet choisi, quel que soit le seuil réglé pour les textes longs.
  const longFrom = length === 'long' ? 0 : Infinity
  const state = useMemo(() => {
    const sample = sampleState({ ...style, canvas: { ...shown, longFrom } }, kind, length, alternate)
    const serverNow = Date.now()
    return { next: 'Philippiens 4:13', ...sample, clock: { serverNow, run: { label: 'Louange', stepId: null, endsAt: null, pausedMs: 299_000 } } }
  }, [style, shown, longFrom, kind, length, alternate])
  const values = useMemo(() => buildCanvasValues(state, SAMPLE_LIVE), [state])
  const visibleIds = new Set(shown.elements.filter((element) => isElementShown(element, state, values, longFrom)).map((element) => element.id))

  // --- Lecture des animations ----------------------------------------------------------------

  const { profile } = motion
  const [direction, setDirection] = useState<MotionState>('in')
  /** Arrêt sur un instant de l'animation montrée par le déroulé. */
  const [playhead, setPlayhead] = useState<number | null>(null)
  /** Tout réglage crée une image clé à la tête de lecture. */
  const [autoKey, setAutoKey] = useState(false)
  /** Image clé choisie dans le déroulé : la page se règle à son instant. */
  const [chosen, setChosen] = useState<{ id: string; property: TrackProperty; time: number } | null>(null)
  const [timeline, setTimeline] = useSessionState('design:animations', false)
  const [playing, setPlaying] = useState<{ id: number; away: boolean; cut: boolean; direction: MotionState | null } | null>(null)
  const timersRef = useRef<number[]>([])
  const stopPlaying = () => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer))
    timersRef.current = []
  }
  useEffect(() => stopPlaying, [])

  /** Hors lecture, tout changement est immédiat : ouvrir un autre onglet ne doit rien animer. */
  const previewState = useMemo(() => {
    const away = playing?.away ? sampleState(state.theme, kind, length === 'empty' ? 'short' : 'empty') : {}
    return { ...state, ...away, motionProfile: profile, transition: playing && !playing.cut ? ('fade' as const) : ('cut' as const) }
  }, [state, playing, kind, length, profile])

  const leaveInstant = () => {
    setPlayhead(null)
    setAutoKey(false)
    setChosen(null)
  }
  /** Pose la tête de lecture ; avec une image clé, la page se règle à cet instant. */
  const seek = (time: number, key: typeof chosen = null) => {
    stopPlaying()
    setPlaying(null)
    setPlayhead(time)
    setChosen(key)
  }

  const play = (step: PlayStep) => {
    leaveInstant()
    stopPlaying()
    let at = 0
    const plan = (run: () => void) => timersRef.current.push(window.setTimeout(run, at))
    const show = (away: boolean, cut: boolean, to: MotionState | null) => setPlaying((current) => ({ id: (current?.id ?? 0) + 1, away, cut, direction: to }))
    const longest = (to: MotionState) => Math.max(0, ...shown.elements.filter((element) => visibleIds.has(element.id)).map((element) => motionEnd(motionOf(element, profile, to))))
    const goes = (part: PlayStep) => step === part || step === 'all'
    if (goes('in')) {
      plan(() => show(true, true, null))
      at += 120
      plan(() => {
        setDirection('in')
        show(false, false, 'in')
      })
      at += longest('in') + PLAY_PAUSE_MS
    }
    if (goes('change')) {
      plan(() => {
        show(false, false, 'change')
        onPlayTransition()
      })
      at += Math.max(textChangeOf(shown, style, profile).duration, longest('change')) + PLAY_PAUSE_MS
    }
    if (goes('out')) {
      plan(() => {
        setDirection('out')
        show(true, false, 'out')
      })
      at += longest('out') + PLAY_PAUSE_MS
      plan(() => show(false, true, null))
      at += 60
    }
    plan(() => setPlaying(null))
  }

  const stop = () => {
    stopPlaying()
    setPlaying(null)
    leaveInstant()
  }
  const scrub = useMemo(() => (playhead === null ? null : { state: direction, time: playhead }), [playhead, direction])
  /** Instant que l'on règle : ce qui change sur la page va dans ses images clés. */
  const frame = playing === null && (autoKey || chosen !== null) ? scrub : null
  /** La page se regarde : ni poignées, ni repères, et un clic rend la main. */
  const watching = playing !== null || (playhead !== null && frame === null)

  /** L'objet tel qu'il se voit à cet instant, échelle comprise : les poignées doivent le toucher. */
  const viewOf = (element: CanvasElement): CanvasElement => {
    if (!frame) return element
    const pose = poseElement(element, profile, frame)
    const zoomed = scaleAt(element, profile, frame)
    const [width, height] = [pose.width * zoomed, pose.height * zoomed]
    return { ...pose, x: pose.x + (pose.width - width) / 2, y: pose.y + (pose.height - height) / 2, width, height }
  }
  /** Modifie l'objet, ou son image clé si l'on règle un instant. */
  const editNow = (element: CanvasElement, change: (element: CanvasElement) => CanvasElement): CanvasElement =>
    frame ? writePose(element, profile, frame, change(poseElement(element, profile, frame))) : change(element)
  const editView = (element: CanvasElement, change: (element: CanvasElement) => CanvasElement): CanvasElement => {
    if (!frame) return change(element)
    const zoomed = Math.max(0.01, scaleAt(element, profile, frame))
    const pose = poseElement(element, profile, frame)
    const seen = change(viewOf(element))
    const [width, height] = [seen.width / zoomed, seen.height / zoomed]
    // Les gestes arrondissent au pixel : moins d'un pixel d'écart n'est pas un réglage, et ne crée pas d'image clé.
    const settle = (value: number, before: number) => (Math.abs(value - before) < 1 ? before : Math.round(value))
    return writePose(element, profile, frame, {
      ...seen,
      x: settle(seen.x + (seen.width - width) / 2, pose.x),
      y: settle(seen.y + (seen.height - height) / 2, pose.y),
      width: settle(width, pose.width),
      height: settle(height, pose.height),
    })
  }
  const chosenElements = shown.elements.filter((element) => selection.includes(element.id))
  const selected = frame ? chosenElements.map((element) => poseElement(element, profile, frame)) : chosenElements
  const single = chosenElements.length === 1 ? viewOf(chosenElements[0]!) : null
  /** Sans animation dans ce profil, il reste la transition du texte à montrer. */
  const togglePlay = () => (playing ? stop() : play(isMotionEnabled(shown, profile) ? 'all' : 'change'))

  const animated = (elements: CanvasElement[]) => withDesignMotion({ ...design, elements }, profile, { enabled: true })
  const orderObjects = (order: MotionOrder) => {
    const several = selection.length > 1
    const ordered = orderMotions(design.elements.filter((element) => visibleIds.has(element.id) && (!several || selection.includes(element.id))), profile, direction, order)
    onChange(animated(design.elements.map((element) => ordered.find((item) => item.id === element.id) ?? element)))
  }

  /** Change un objet dans ses images clés, et active le profil. */
  const changeMotion = (ids: string[], change: (element: CanvasElement) => CanvasElement, burst?: string) =>
    onChange(animated(design.elements.map((element) => (ids.includes(element.id) ? change(element) : element))), burst && `${ids.join()}:${profile}:${direction}:${burst}`)

  const animateProperties = (properties: TrackProperty[], animate: boolean) => {
    const target = chosenElements[0]
    if (!target) return
    setTimeline(true)
    const next = (element: CanvasElement) => {
      let current = tracksOf(element, profile, direction)
      for (const property of properties) {
        if (!animate) current = setTrack(current, property, null)
        else if (trackPropertiesFor(element).includes(property) && !current.tracks[property]) {
          const keys = createTrack(element, direction, property, current.tracks)
          // Une barre s'ouvre en largeur, un titre arrive de côté : la seconde dimension attend que l'on y touche.
          current = setTrack(current, property, property === 'height' || property === 'y' ? keys.map((key) => ({ ...key, value: key.value === null ? null : property === 'y' ? 0 : element.height })) : keys)
        }
      }
      return withMotion(element, profile, direction, current)
    }
    changeMotion(selection, next)
    if (!animate) {
      setChosen(null)
      return
    }
    const property = properties[0]!
    const keys = tracksOf(next(target), profile, direction).tracks[property]
    const key = keys?.find((item) => item.value !== null) ?? keys?.[0]
    if (key) seek(key.time, { id: target.id, property, time: key.time })
  }

  /** Après une suppression, la voisine de la même piste prend le relais. Sans voisine, rien n'est choisi : Suppr ne va jamais plus loin. */
  const settleAfter = (element: CanvasElement, property: TrackProperty | undefined) => {
    if (!frame) return
    const keys = property && tracksOf(element, profile, frame.state).tracks[property]
    const near = keys && [...keys].sort((a, b) => Math.abs(a.time - frame.time) - Math.abs(b.time - frame.time))[0]
    if (near) seek(near.time, { id: element.id, property, time: near.time })
    else {
      setChosen(null)
      setAutoKey(true)
    }
  }
  const removeKeysNow = (element: CanvasElement, property?: TrackProperty) => {
    if (!frame) return
    const next = removeKeys(element, profile, frame, property)
    changeMotion([element.id], () => next)
    settleAfter(next, property)
  }
  const toggleKey = (element: CanvasElement, property: TrackProperty) => {
    if (!frame) return
    const motionNow = tracksOf(element, profile, frame.state)
    const keys = motionNow.tracks[property]
    const write = (next: typeof keys) => changeMotion([element.id], (item) => withMotion(item, profile, frame.state, setTrack(motionNow, property, next ?? null)))
    if (keys?.some((key) => key.time === frame.time)) removeKeysNow(element, property)
    else if (keys) write(addKey(element, frame.state, property, keys, frame.time))
    else write(createTrack(element, frame.state, property, motionNow.tracks))
  }

  const removeMotion = (ids: string[], state?: MotionState) => {
    if (frame) stop()
    onChange({ ...design, elements: design.elements.map((element) => (ids.includes(element.id) ? clearMotion(element, profile, state) : element)) })
    notify('Animation supprimée. Ctrl+Z la rétablit.', 'success')
  }

  const openLayout = (next: SampleLength) => {
    leaveInstant()
    setLength(next)
    setSelection([])
    setEditing(null)
  }

  const fitted = Math.max(ZOOM_MIN, Math.min((room.width - GAP_PX * 2) / CANVAS_WIDTH, (room.height - GAP_PX * 2) / CANVAS_HEIGHT))
  const scale = zoom ?? fitted

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const observer = new ResizeObserver(() => setRoom({ width: viewport.clientWidth, height: viewport.clientHeight }))
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [])

  /** Point de la page à garder au même endroit de l'écran pendant un zoom. */
  const anchorRef = useRef<{ page: Point; clientX: number; clientY: number } | null>(null)
  const changeZoom = useStableCallback((factor: number, at?: { clientX: number; clientY: number }) => {
    const view = viewportRef.current!.getBoundingClientRect()
    const client = at ?? { clientX: view.left + view.width / 2, clientY: view.top + view.height / 2 }
    anchorRef.current = { page: toPage(client), clientX: client.clientX, clientY: client.clientY }
    setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, scale * factor)))
  })
  useLayoutEffect(() => {
    const anchor = anchorRef.current
    anchorRef.current = null
    if (!anchor) return
    const rect = pageRef.current!.getBoundingClientRect()
    viewportRef.current!.scrollBy(rect.left + anchor.page.x * scale - anchor.clientX, rect.top + anchor.page.y * scale - anchor.clientY)
  }, [scale])
  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    // React pose la molette en écoute passive : le zoom du navigateur ne pourrait pas être évité.
    const handleWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      changeZoom(event.deltaY < 0 ? 1.1 : 1 / 1.1, event)
    }
    viewport.addEventListener('wheel', handleWheel, { passive: false })
    return () => viewport.removeEventListener('wheel', handleWheel)
  }, [changeZoom])

  useEffect(() => {
    if (!menu) return
    const handlePointerDown = (event: globalThis.PointerEvent) => {
      if (!(event.target instanceof Element && event.target.closest('.rg-canvas-menu'))) setMenu(null)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [menu])

  // --- Modifications -------------------------------------------------------------------------

  const setElements = (elements: CanvasElement[], burst?: string) => onChange({ ...design, elements }, burst)
  const updateElements = (ids: string[], change: (element: CanvasElement) => CanvasElement, burst?: string) => {
    const elements = design.elements.map((element) => (ids.includes(element.id) ? editNow(element, change) : element))
    const step = burst && `${ids.join()}:${burst}${frame ? `:${frame.state}:${frame.time}` : ''}`
    if (frame) onChange(animated(elements), step)
    else setElements(elements, step)
  }

  const insert = (elements: CanvasElement[]) => {
    if (design.elements.length + elements.length > MAX_CANVAS_ELEMENTS) {
      notify(`Un onglet contient au plus ${MAX_CANVAS_ELEMENTS} objets.`, 'error')
      return
    }
    setElements([...design.elements, ...elements])
    setSelection(elements.map((element) => element.id))
    setMenu(null)
  }

  const copyOf = (elements: CanvasElement[], offset: number) =>
    elements.map((element) => ({ ...structuredClone(element), id: canvasId(), x: element.x + offset, y: element.y + offset, locked: false }))

  const remove = (ids: string[]) => {
    const kept = design.elements.filter((element) => !ids.includes(element.id) || element.locked)
    if (kept.length < design.elements.length) setElements(kept)
    setSelection([])
  }

  const addText = (content: string, name = 'Texte') =>
    insert([createCanvasElement({ name, x: 460, y: 440, width: 1000, height: 200, text: createCanvasText({ content }) })])

  const addShape = (shape: CanvasShape, name: string) => {
    const square = shape !== 'rect' && shape !== 'slant' && shape !== 'arrow'
    const width = square ? 320 : 560
    const height = square ? 320 : 240
    insert([
      createCanvasElement({ name, shape, width, height, x: (CANVAS_WIDTH - width) / 2, y: (CANVAS_HEIGHT - height) / 2, fill: { type: 'solid', color: '#3b6fb6', opacity: 1 } }),
    ])
  }

  const insertImage = async (url: string, name: string, at: Point = { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 }) => {
    try {
      const size = await mediaSize(url)
      const ratio = Math.min(1, 900 / size.width, 700 / size.height)
      const width = Math.max(20, Math.round(size.width * ratio))
      const height = Math.max(20, Math.round(size.height * ratio))
      insert([
        createCanvasElement({
          name,
          x: Math.round(at.x - width / 2),
          y: Math.round(at.y - height / 2),
          width,
          height,
          fill: { type: 'image', url, fit: 'contain', opacity: 1 },
        }),
      ])
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Image illisible.', 'error')
    }
  }

  const chooseImage = async () => {
    const url = await pickImage()
    if (url) await insertImage(url, isVideoUrl(url) ? 'Vidéo' : 'Image')
  }

  const applyDecor = useStableCallback((url: string, size: { width: number; height: number }) => {
    const elements = placeDecor(design.elements, url, transparent)
    if (elements.length > MAX_CANVAS_ELEMENTS) {
      notify(`Un onglet contient au plus ${MAX_CANVAS_ELEMENTS} objets.`, 'error')
      return
    }
    setElements(elements)
    setSelection([])
    const done = elements.length > design.elements.length ? 'Décor posé derrière les textes.' : 'Décor remplacé.'
    const cropped = Math.abs(size.width / size.height - CANVAS_WIDTH / CANVAS_HEIGHT) > 0.01
    if (cropped) notify(`${done} L’image n’est pas au format 16:9 : ses bords sont coupés.`, 'info')
    else notify(done, 'success')
  })

  const importDecor = async () => {
    setMenu(null)
    const url = await pickImage()
    if (!url) return
    try {
      applyDecor(url, await mediaSize(url))
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Image illisible.', 'error')
    }
  }

  const exportTemplate = async () => {
    setMenu(null)
    try {
      downloadBlob(await renderTemplate(templateFrames(design, style, kind, length), layoutLabel(length)), templateFileName('zones', name, kind, length))
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Export du gabarit impossible.', 'error')
      return
    }
    try {
      downloadBlob(await renderPreview(pageRef.current!), templateFileName('apercu', name, kind, length))
      notify('Gabarit exporté : les zones de texte et l’aperçu.', 'success')
    } catch {
      notify('Les zones de texte sont exportées, mais l’aperçu n’a pas pu être créé.', 'error')
    }
  }

  const dropFile = async (file: File | undefined, at: Point) => {
    if (!file) return
    try {
      const url = await uploadMedia(file)
      const size = await mediaSize(url)
      const asDecor =
        isPageSized(size) &&
        (await confirm({
          title: 'Poser comme décor ?',
          message: 'Cette image est au format de la page. Elle peut la remplir, derrière les textes.',
          confirmLabel: 'Poser comme décor',
          cancelLabel: 'Ajouter comme objet',
        }))
      if (asDecor) applyDecor(url, size)
      else await insertImage(url, file.name.replace(/\.\w+$/, '').slice(0, 60) || 'Image', at)
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Envoi de l’image impossible.', 'error')
    }
  }

  // --- Pointeur ------------------------------------------------------------------------------

  const toPage = (event: { clientX: number; clientY: number }): Point => {
    const rect = pageRef.current!.getBoundingClientRect()
    return { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale }
  }

  const begin = (event: PointerEvent, gesture: Gesture) => {
    if (event.button !== 0) return
    event.stopPropagation()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    surfaceRef.current?.setPointerCapture(event.pointerId)
    gestureRef.current = { gesture, from: toPage(event), moved: false }
    setMenu(null)
  }

  const pressElement = (event: PointerEvent, element: CanvasElement) => {
    if (event.button !== 0) return
    pressedRef.current = element.id
    const already = selection.includes(element.id)
    const ids = event.shiftKey ? (already ? selection.filter((id) => id !== element.id) : [...selection, element.id]) : already ? selection : [element.id]
    setSelection(ids)
    begin(event, { type: 'press', ids, start: design })
  }

  const handlePointerMove = (event: PointerEvent) => {
    const at = toPage(event)
    setPointer(at)
    const current = gestureRef.current
    if (!current) return
    const delta = { x: at.x - current.from.x, y: at.y - current.from.y }
    if (!current.moved && Math.hypot(delta.x, delta.y) * scale < DRAG_THRESHOLD_PX) return
    current.moved = true
    const { gesture } = current
    const magnet = snapping && !event.altKey

    if (gesture.type === 'marquee') {
      setMarquee({ from: current.from, to: at })
      const area = boundsOf([{ ...current.from, width: 0, height: 0 }, { ...at, width: 0, height: 0 }])!
      const touched = design.elements.filter((element) => {
        const box = elementBounds(viewOf(element))
        const crosses = box.x < area.x + area.width && box.x + box.width > area.x && box.y < area.y + area.height && box.y + box.height > area.y
        return crosses && !element.locked && visibleIds.has(element.id)
      })
      setSelection([...new Set([...gesture.keep, ...touched.map((element) => element.id)])])
      return
    }

    const { start } = gesture
    const ids = gesture.type === 'resize' || gesture.type === 'rotate' ? [gesture.element.id] : gesture.ids
    const targets = snapTargets(
      start.elements.filter((element) => !ids.includes(element.id) && visibleIds.has(element.id)).map(viewOf).map(elementBounds),
    )
    const reach = SNAP_PX / scale
    const replace = (change: (element: CanvasElement) => CanvasElement) =>
      setDraft({ ...start, elements: start.elements.map((element) => (ids.includes(element.id) && !element.locked ? editView(element, change) : element)) })

    if (gesture.type === 'resize') {
      const { guides: found, ...box } = resizeElement(gesture.element, gesture.handle, delta, {
        keepRatio: event.shiftKey,
        fromCenter: event.ctrlKey || event.metaKey,
        targets: magnet ? targets : undefined,
        reach,
      })
      setGuides(found)
      replace((element) => ({ ...element, x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) }))
    } else if (gesture.type === 'rotate') {
      const { element } = gesture
      const angle = (Math.atan2(at.x - element.x - element.width / 2, -(at.y - element.y - element.height / 2)) * 180) / Math.PI
      const step = event.shiftKey ? 15 : 1
      const near = Math.round(angle / 45) * 45
      const rotation = magnet && !event.shiftKey && Math.abs(angle - near) < 3 ? near : Math.round(angle / step) * step
      replace((item) => ({ ...item, rotation }))
    } else {
      gesture.type = 'move'
      // Maj garde le déplacement droit.
      if (event.shiftKey) delta[Math.abs(delta.x) > Math.abs(delta.y) ? 'y' : 'x'] = 0
      const box = boundsOf(start.elements.filter((element) => ids.includes(element.id)).map(viewOf).map(elementBounds))
      if (!box) return
      const snap = magnet ? snapMove({ ...box, x: box.x + delta.x, y: box.y + delta.y }, targets, reach) : { dx: 0, dy: 0, guides: [] }
      setGuides(snap.guides)
      replace((element) => ({ ...element, x: Math.round(element.x + delta.x + snap.dx), y: Math.round(element.y + delta.y + snap.dy) }))
    }
  }

  const endGesture = (commit: boolean) => {
    const current = gestureRef.current
    gestureRef.current = null
    if (commit && draft) onChange(frame ? animated(draft.elements) : draft)
    if (commit && current?.gesture.type === 'marquee' && !current.moved) setSelection(current.gesture.keep)
    setDraft(null)
    setGuides([])
    setMarquee(null)
  }

  const editText = (id: string) => {
    const element = design.elements.find((item) => item.id === id)
    if (!element || element.locked) return
    if (!element.text) updateElements([id], (item) => ({ ...item, text: createCanvasText({ content: '', size: 48 }) }))
    setSelection([id])
    setEditing(id)
  }

  const dropImage = (event: DragEvent) => {
    event.preventDefault()
    const file = [...event.dataTransfer.files].find((item) => /^(image|video)\//.test(item.type))
    void dropFile(file, toPage(event))
  }

  // --- Clavier -------------------------------------------------------------------------------

  const handleKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (event.defaultPrevented || isField(event.target) || document.querySelector('dialog[open]')) return
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
    const ids = selected.map((element) => element.id)
    const movable = selected.filter((element) => !element.locked).map((element) => element.id)
    let run: (() => void) | undefined

    // Une image clé a ses propres touches : Suppr ne doit pas emporter l'objet.
    if (event.target instanceof Element && event.target.closest('.rg-motion-key, .rg-motion-clip')) return
    // Pendant qu'on règle un instant, Suppr ne touche qu'aux images clés : l'objet n'est jamais emporté.
    if (frame && (key === 'Delete' || key === 'Backspace')) {
      event.preventDefault()
      const element = chosen && design.elements.find((item) => item.id === chosen.id)
      if (element) removeKeysNow(element, chosen.property)
      else notify('Choisissez une image clé à supprimer. Pour supprimer l’objet, cliquez d’abord sur « Terminer ».', 'info')
      return
    }
    if ((watching || frame) && key === 'Escape' && !gestureRef.current) {
      event.preventDefault()
      stop()
      return
    }
    if (gestureRef.current) {
      // Pendant un geste, le clavier ne sert qu'à l'abandonner : annuler en même temps mélangerait deux états.
      if (['Control', 'Meta', 'Shift', 'Alt'].includes(event.key)) return
      event.preventDefault()
      if (key === 'Escape' || key === 'z') endGesture(false)
      return
    }

    if (event.ctrlKey || event.metaKey) {
      run = {
        a: () => setSelection(design.elements.filter((element) => !element.locked && visibleIds.has(element.id)).map((element) => element.id)),
        c: () => {
          clipboard = structuredClone(selected)
        },
        x: () => {
          clipboard = structuredClone(selected)
          remove(ids)
        },
        v: () => {
          if (clipboard.length === 0) return
          // À la même place dans un autre onglet ; décalé seulement s'il recouvrirait l'original.
          let offset = 0
          while (design.elements.some((element) => clipboard.some((copied) => copied.x + offset === element.x && copied.y + offset === element.y))) offset += 30
          insert(copyOf(clipboard, offset))
        },
        d: () => {
          if (selected.length > 0) insert(copyOf(selected, 30))
        },
        ']': () => setElements(reorderElements(design.elements, ids, event.shiftKey ? 'front' : 'forward')),
        '[': () => setElements(reorderElements(design.elements, ids, event.shiftKey ? 'back' : 'backward')),
        '0': () => setZoom(null),
        '=': () => changeZoom(1.2),
        '+': () => changeZoom(1.2),
        '-': () => changeZoom(1 / 1.2),
      }[key]
    } else if (!event.altKey) {
      const step = event.shiftKey ? 10 : 1
      const arrow = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[key]
      if (arrow && movable.length > 0 && !usesArrows(event.target)) {
        run = () => updateElements(movable, (element) => ({ ...element, x: element.x + arrow[0]!, y: element.y + arrow[1]! }), 'fleches')
      } else if ((key === 'Delete' || key === 'Backspace') && ids.length > 0) run = () => remove(ids)
      else if (key === 'Enter' && single && event.target === document.body) run = () => editText(single.id)
      else if (key === ' ' && event.target === document.body && !event.repeat) run = togglePlay
      else if (key === 'Escape') run = () => (menu ? setMenu(null) : setSelection([]))
    }
    if (!run) return
    event.preventDefault()
    run()
  })
  useEffect(() => {
    // En capture : le canevas décide avant les raccourcis de la page, quel que soit l'ordre d'affichage.
    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [handleKeyDown])

  // --- Rendu ---------------------------------------------------------------------------------

  const placed = (element: CanvasElement) => ({
    left: element.x * scale,
    top: element.y * scale,
    width: element.width * scale,
    height: element.height * scale,
    transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
  })
  const toggle = (label: string, Icon: typeof Magnet, pressed: boolean, run: () => void) => (
    <button type="button" className="rg-btn rg-btn-icon" data-tip={label} aria-label={label} aria-pressed={pressed} onClick={run}>
      <Icon className="rg-icon-sm" />
    </button>
  )
  const edited = shown.elements.find((element) => element.id === editing && element.text)
  const selectionBox = boundsOf(chosenElements.map(viewOf).map(elementBounds))

  return (
    <>
      <CanvasLayers
        elements={shown.elements}
        selection={selection}
        shownIds={visibleIds}
        onSelect={setSelection}
        onReorder={(elements) => setElements(elements)}
        onPatch={(id, patch) => updateElements([id], (element) => ({ ...element, ...patch }))}
      />

      <section className="rg-panel rg-design-stage" aria-label="Canevas">
        {header}
        <div className="rg-canvas-bar" role="toolbar" aria-label="Ajouter au canevas">
          <button type="button" className="rg-btn" onClick={() => addText('Texte')}>
            <Type className="rg-icon-sm" aria-hidden="true" />
            Texte
          </button>
          <div className="rg-canvas-menu">
            <button type="button" className="rg-btn" aria-expanded={menu === 'shapes'} onClick={() => setMenu(menu === 'shapes' ? null : 'shapes')}>
              <Shapes className="rg-icon-sm" aria-hidden="true" />
              Forme
            </button>
            {menu === 'shapes' ? (
              <div className="rg-canvas-pop rg-canvas-shapes">
                {CANVAS_SHAPES.map(({ shape, label, Icon }) => (
                  <button key={shape} type="button" data-tip={label} aria-label={label} onClick={() => addShape(shape, label)}>
                    <Icon className="rg-icon" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <button type="button" className="rg-btn" onClick={() => void chooseImage()}>
            <ImagePlus className="rg-icon-sm" aria-hidden="true" />
            Média
          </button>
          <div className="rg-canvas-menu">
            <button type="button" className="rg-btn" aria-expanded={menu === 'variables'} onClick={() => setMenu(menu === 'variables' ? null : 'variables')}>
              <Braces className="rg-icon-sm" aria-hidden="true" />
              Variable
            </button>
            {menu === 'variables' ? (
              <ul className="rg-canvas-pop rg-canvas-variables vc-scroll">
                {VARIABLE_GROUPS.map((group) => (
                  <li key={group}>
                    <h3 className="rg-label">{group}</h3>
                    <ul>
                      {CANVAS_VARIABLES.filter((variable) => variable.group === group).map((variable) => (
                        <li key={variable.name}>
                          <button type="button" onClick={() => addText(`{{${variable.name}}}`, variable.label)}>
                            <span>{variable.label}</span>
                            <small>{variable.hint}</small>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="rg-canvas-menu" data-tour="canvas-decor">
            <button type="button" className="rg-btn" aria-expanded={menu === 'decor'} onClick={() => setMenu(menu === 'decor' ? null : 'decor')}>
              <Paintbrush className="rg-icon-sm" aria-hidden="true" />
              Décor
            </button>
            {menu === 'decor' ? (
              <ul className="rg-canvas-pop rg-canvas-variables">
                <li>
                  <button type="button" onClick={() => void exportTemplate()}>
                    <span>Exporter le gabarit</span>
                    <small>Deux PNG pour Photoshop : zones de texte et aperçu</small>
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => void importDecor()}>
                    <span>Importer un décor</span>
                    <small>Votre image remplit la page, derrière les textes</small>
                  </button>
                </li>
              </ul>
            ) : null}
          </div>
          <span className="rg-spacer" />
          <button type="button" className="rg-btn" data-tour="canvas-play" data-tip={playing ? 'Échap' : 'Espace'} onClick={togglePlay}>
            {playing ? <Square className="rg-icon-sm" aria-hidden="true" /> : <Play className="rg-icon-sm" aria-hidden="true" />}
            {playing ? 'Arrêter' : 'Aperçu'}
          </button>
          <SegmentField label="Arrangement à dessiner" value={length} options={layoutsFor(kind)} onChange={openLayout} />
        </div>

        {frame ? (
          <div className="rg-instant" role="status">
            <b>
              {DIRECTION_OPTIONS.find(({ value }) => value === frame.state)!.label} · {frame.time} ms
            </b>
            <span>{chosenElements.length > 0 ? 'Déplacez, redimensionnez ou réglez l’objet : l’image clé suit.' : 'Sélectionnez un objet pour le régler à cet instant.'}</span>
            <button type="button" className="rg-btn" data-tip="Échap" onClick={stop}>
              Terminer
            </button>
          </div>
        ) : null}
        <div ref={viewportRef} className="rg-canvas-viewport vc-scroll">
          <div
            ref={surfaceRef}
            className="rg-canvas-surface"
            style={{ width: CANVAS_WIDTH * scale + GAP_PX * 2, height: CANVAS_HEIGHT * scale + GAP_PX * 2 }}
            onPointerDown={(event) => {
              pressedRef.current = null
              // Pendant l'aperçu, un clic rend la main : la page redevient modifiable.
              if (watching) {
                stop()
                return
              }
              const keep = event.shiftKey ? selection : []
              begin(event, { type: 'marquee', keep })
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={() => endGesture(true)}
            onPointerCancel={() => endGesture(false)}
            onPointerLeave={() => setPointer(null)}
            onDoubleClick={() => pressedRef.current && editText(pressedRef.current)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={dropImage}
          >
            <Rulers scale={scale} box={selectionBox} />
            <div ref={pageRef} className="rg-canvas-page" style={{ left: GAP_PX, top: GAP_PX, width: CANVAS_WIDTH * scale, height: CANVAS_HEIGHT * scale }}>
              <MotionScrubContext value={scrub}>
                <PreviewStage state={previewState} forceTransparent={transparent} />
              </MotionScrubContext>
              {grid && !watching ? <div className="rg-canvas-grid" style={{ backgroundSize: `${60 * scale}px ${60 * scale}px` }} /> : null}
              {margins && !watching ? <div className="rg-canvas-margins" style={{ inset: `${SAFE_Y * scale}px ${SAFE_X * scale}px` }} /> : null}

              {shown.elements.map((element) => {
                const isSelected = selection.includes(element.id)
                if (watching || ((!visibleIds.has(element.id) || element.locked) && !isSelected)) return null
                return (
                  <div
                    key={element.id}
                    className="rg-canvas-box"
                    data-selected={isSelected || undefined}
                    data-hidden={!visibleIds.has(element.id) || undefined}
                    data-locked={element.locked || undefined}
                    data-element={element.name}
                    style={placed(viewOf(element))}
                    onPointerDown={element.locked ? undefined : (event) => pressElement(event, element)}
                  />
                )
              })}

              {single && !single.locked && !edited && !watching ? (
                <div className="rg-canvas-handles" style={placed(single)}>
                  {HANDLES.map((handle) => (
                    <span
                      key={`${handle.x}${handle.y}`}
                      className="rg-canvas-handle"
                      data-handle={`${handle.x},${handle.y}`}
                      style={{ left: `${(handle.x + 1) * 50}%`, top: `${(handle.y + 1) * 50}%`, cursor: cursorFor(handle, single.rotation) }}
                      onPointerDown={(event) => begin(event, { type: 'resize', element: single, handle, start: design })}
                    />
                  ))}
                  <span
                    className="rg-canvas-handle rg-canvas-rotate"
                    data-tip="Tourner. Maj : par 15°"
                    onPointerDown={(event) => begin(event, { type: 'rotate', element: single, start: design })}
                  />
                </div>
              ) : null}

              {edited?.text ? (
                <textarea
                  key={edited.id}
                  autoFocus
                  className="rg-canvas-textarea"
                  aria-label="Texte de l'objet"
                  style={{ ...placed(edited), fontSize: Math.max(13, Math.min(edited.text.size, 90) * scale), textAlign: edited.text.align }}
                  value={edited.text.content}
                  maxLength={4000}
                  onFocus={(event) => event.target.select()}
                  onPointerDown={(event) => event.stopPropagation()}
                  onDoubleClick={(event) => event.stopPropagation()}
                  onChange={(event) => {
                    const content = event.target.value
                    updateElements([edited.id], (element) => (element.text ? { ...element, text: { ...element.text, content } } : element), 'contenu')
                  }}
                  onBlur={() => setEditing(null)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Escape') return
                    event.preventDefault()
                    event.currentTarget.blur()
                  }}
                />
              ) : null}

              {page.camera && !watching ? <CameraFrame camera={page.camera} scale={scale} /> : null}

              {guides.map((guide) => (
                <span key={`${guide.axis}${guide.at}`} className="rg-canvas-guide" data-axis={guide.axis} style={{ [guide.axis === 'x' ? 'left' : 'top']: guide.at * scale }} />
              ))}
              {marquee ? (
                <span
                  className="rg-canvas-marquee"
                  style={{
                    left: Math.min(marquee.from.x, marquee.to.x) * scale,
                    top: Math.min(marquee.from.y, marquee.to.y) * scale,
                    width: Math.abs(marquee.to.x - marquee.from.x) * scale,
                    height: Math.abs(marquee.to.y - marquee.from.y) * scale,
                  }}
                />
              ) : null}
            </div>
          </div>
        </div>

        {timeline ? (
          <MotionTimeline
            elements={shown.elements.filter((element) => visibleIds.has(element.id))}
            selection={selection}
            profile={profile}
            direction={direction}
            enabled={isMotionEnabled(shown, profile)}
            playing={playing?.direction ? { id: playing.id, direction: playing.direction } : null}
            playhead={playhead}
            onPlayhead={(time) => (time === null ? stop() : seek(time))}
            onRemoveKey={(id, property, time) => changeMotion([id], (element) => removeKeys(element, profile, { state: direction, time }, property))}
            autoKey={autoKey}
            onAutoKey={(on) => {
              setAutoKey(on)
              if (on && playhead === null) seek(0)
              if (!on) setChosen(null)
            }}
            chosen={chosen}
            onChoose={(id, property, time) => {
              if (!selection.includes(id)) setSelection([id])
              seek(time, { id, property, time })
            }}
            onProfileChange={motion.onProfileChange}
            onDirectionChange={(next) => {
              setChosen(null)
              setDirection(next)
            }}
            onSelect={setSelection}
            onMotion={(id, value, burst) =>
              value === null
                ? removeMotion([id], direction)
                : changeMotion([id], (element) => withMotion(element, profile, direction, value), burst)
            }
            onOrder={orderObjects}
            onPlay={play}
          />
        ) : null}

        <footer className="rg-design-foot">
          <button type="button" className="rg-btn" data-tour="canvas-motion" aria-pressed={timeline} onClick={() => setTimeline(!timeline)}>
            <ChartNoAxesGantt className="rg-icon-sm" aria-hidden="true" />
            Animations
          </button>
          {toggle('Magnétisme (Alt pour l’ignorer)', Magnet, snapping, () => setSnapping(!snapping))}
          {toggle('Grille', Grid3x3, grid, () => setGrid(!grid))}
          {toggle('Marges de sécurité', Ruler, margins, () => setMargins(!margins))}
          <span className="rg-canvas-zoom">
            <button type="button" className="rg-btn rg-btn-icon" aria-label="Réduire" data-tip="Ctrl+−" onClick={() => changeZoom(1 / 1.2)}>
              <Minus className="rg-icon-sm" />
            </button>
            <output className="rg-mono">{Math.round(scale * 100)} %</output>
            <button type="button" className="rg-btn rg-btn-icon" aria-label="Agrandir" data-tip="Ctrl++" onClick={() => changeZoom(1.2)}>
              <Plus className="rg-icon-sm" />
            </button>
            {toggle('Ajuster à la fenêtre (Ctrl+0)', Scan, zoom === null, () => setZoom(null))}
          </span>
          <span className="rg-canvas-position rg-mono">
            {selectionBox
              ? `X ${Math.round(selectionBox.x)}  Y ${Math.round(selectionBox.y)}  L ${Math.round(selectionBox.width)}  H ${Math.round(selectionBox.height)}`
              : pointer
                ? `X ${Math.round(pointer.x)}  Y ${Math.round(pointer.y)}`
                : ''}
          </span>
          {status}
        </footer>
      </section>

      <CanvasInspector
        design={shown}
        page={page}
        layout={length}
        selected={selected}
        style={style}
        kind={kind}
        pageSettings={pageSettings}
        transparent={transparent}
        onMakeTransparent={onMakeTransparent}
        onUpdate={updateElements}
        onSetElements={setElements}
        onDuplicate={() => insert(copyOf(selected, 30))}
        onRemove={() => remove(selected.map((element) => element.id))}
        onDesignChange={onChange}
        onPageChange={(next, burst) => {
          setSelection([])
          onPageChange(next, burst)
        }}
        onStyleChange={onStyleChange}
        onPlayTransition={() => play('change')}
        motion={{ ...motion, direction, onDirectionChange: setDirection, onOpenTimeline: () => setTimeline(true), onAnimate: animateProperties, onRemove: (state) => removeMotion(selection, state) }}
        keyframe={
          frame && chosenElements.length === 1 ? (
            <KeyframePanel
              key={chosenElements[0]!.id}
              element={chosenElements[0]!}
              profile={profile}
              instant={frame}
              property={chosen?.id === chosenElements[0]!.id ? chosen.property : null}
              onSeek={(time) => {
                setAutoKey(true)
                seek(time)
              }}
              onTime={(time) => {
                const { id } = chosenElements[0]!
                changeMotion([id], (element) => {
                  const current = tracksOf(element, profile, frame.state)
                  return withMotion(element, profile, frame.state, moveInstant(element, frame.state, current, frame.time, time))
                })
                seek(time, chosen && { ...chosen, time })
              }}
              onValue={(property, value, burst) => changeMotion([chosenElements[0]!.id], (element) => setValueAt(element, profile, frame, property, value), burst && `${burst}:${frame.time}`)}
              onRemove={() => removeKeysNow(chosenElements[0]!)}
              onToggle={(property) => toggleKey(chosenElements[0]!, property)}
              onEasing={(properties, easing, burst) =>
                changeMotion(
                  [chosenElements[0]!.id],
                  (element) => {
                    let current = tracksOf(element, profile, frame.state)
                    for (const property of properties) {
                      current = setTrack(current, property, current.tracks[property]?.map((key) => (key.time === frame.time ? { ...key, easing } : key)) ?? null)
                    }
                    return withMotion(element, profile, frame.state, current)
                  },
                  burst && `${burst}:${frame.time}`,
                )
              }
            />
          ) : null
        }
      />
    </>
  )
}

async function mediaSize(url: string): Promise<{ width: number; height: number }> {
  const src = verseCastAssetUrl(url)!
  if (isVideoUrl(url)) {
    const video = document.createElement('video')
    video.preload = 'metadata'
    return new Promise((resolve, reject) => {
      video.onloadedmetadata = () => resolve({ width: video.videoWidth || 1280, height: video.videoHeight || 720 })
      video.onerror = () => reject(new Error('Cette vidéo est illisible.'))
      video.src = src
    })
  }
  const image = new Image()
  image.src = src
  try {
    await image.decode()
  } catch {
    throw new Error('Cette image est illisible.')
  }
  // Un SVG sans dimensions annonce zéro.
  return { width: image.naturalWidth || 400, height: image.naturalHeight || 400 }
}

/** Règles en pixels de l'image finale ; la zone claire montre la place de la sélection. */
function Rulers({ scale, box }: { scale: number; box: { x: number; y: number; width: number; height: number } | null }) {
  const step = scale < 0.3 ? 200 : 100
  const ticks = (size: number) => Array.from({ length: Math.floor(size / step) + 1 }, (_, index) => index * step)
  return (
    <>
      <div className="rg-canvas-ruler" data-axis="x" aria-hidden="true" style={{ left: GAP_PX, width: CANVAS_WIDTH * scale }}>
        {box ? <i style={{ left: box.x * scale, width: box.width * scale }} /> : null}
        {ticks(CANVAS_WIDTH).map((at) => (
          <span key={at} style={{ left: at * scale }}>
            {at}
          </span>
        ))}
      </div>
      <div className="rg-canvas-ruler" data-axis="y" aria-hidden="true" style={{ top: GAP_PX, height: CANVAS_HEIGHT * scale }}>
        {box ? <i style={{ top: box.y * scale, height: box.height * scale }} /> : null}
        {ticks(CANVAS_HEIGHT).map((at) => (
          <span key={at} style={{ top: at * scale }}>
            {at}
          </span>
        ))}
      </div>
    </>
  )
}

/** Repère de l'éditeur : la sortie, elle, ne dessine rien ici. */
function CameraFrame({ camera, scale }: { camera: CameraSpace; scale: number }) {
  const { x, y, width, height } = cameraArea(camera)
  return (
    <div className="rg-canvas-camera" style={{ left: x * scale, top: y * scale, width: width * scale, height: height * scale }}>
      <Video className="rg-icon" aria-hidden="true" />
      <span>Caméra</span>
    </div>
  )
}

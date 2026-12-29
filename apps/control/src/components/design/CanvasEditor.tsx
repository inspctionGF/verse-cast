import { useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent, type ReactNode } from 'react'
import { Braces, Grid3x3, ImagePlus, Magnet, Minus, Paintbrush, Plus, Ruler, Scan, Shapes, Type } from 'lucide-react'
import {
  boundsOf,
  buildCanvasValues,
  CANVAS_HEIGHT,
  CANVAS_VARIABLES,
  CANVAS_WIDTH,
  canvasId,
  createCanvasElement,
  createCanvasText,
  elementBounds,
  isElementShown,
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
  type CanvasElement,
  type CanvasGuide,
  type CanvasHandle,
  type CanvasShape,
  type ContentKind,
  type ThemeConfig,
} from '@verse-cast/shared'
import { useStableCallback } from '../../hooks/useStableCallback'
import { uploadMedia } from '../../lib/upload-image'
import { PreviewStage } from '../PreviewStage'
import { CanvasInspector } from './CanvasInspector'
import { CanvasLayers } from './CanvasLayers'
import { CANVAS_SHAPES } from './canvas-shapes'
import { downloadBlob } from '../../lib/download'
import { isPageSized, placeDecor, renderPreview, renderTemplate, templateFileName, templateFrames } from './decor'
import { layoutLabel, layoutsFor, SAMPLE_LIVE, sampleState, type SampleLength } from './samples'
import { SegmentField } from './fields'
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
  header: ReactNode
  status: ReactNode
  /** Réglages de la page propres au thème, sous le fond. */
  pageSettings: ReactNode
  alternate: boolean
  onChange: (design: CanvasDesign, burst?: string) => void
  onStyleChange: (patch: Partial<ThemeConfig>, burst?: string) => void
  onPlayTransition: () => void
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
  target instanceof HTMLElement && target.closest('input, [aria-haspopup="listbox"]') !== null

export function CanvasEditor({
  name,
  kind,
  style,
  design: page,
  transparent,
  header,
  status,
  pageSettings,
  alternate,
  onChange: onPageChange,
  onStyleChange,
  onPlayTransition,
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
  const onChange = (next: CanvasDesign, burst?: string) => onPageChange(withLayout({ ...page, background: next.background, longFrom: next.longFrom }, length, next.elements), burst)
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
  const selected = shown.elements.filter((element) => selection.includes(element.id))
  const single = selected.length === 1 ? selected[0]! : null
  const visibleIds = new Set(shown.elements.filter((element) => isElementShown(element, state, values, longFrom)).map((element) => element.id))

  const openLayout = (next: SampleLength) => {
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
  const updateElements = (ids: string[], change: (element: CanvasElement) => CanvasElement, burst?: string) =>
    setElements(
      design.elements.map((element) => (ids.includes(element.id) ? change(element) : element)),
      burst && `${ids.join()}:${burst}`,
    )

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
        const box = elementBounds(element)
        const crosses = box.x < area.x + area.width && box.x + box.width > area.x && box.y < area.y + area.height && box.y + box.height > area.y
        return crosses && !element.locked && visibleIds.has(element.id)
      })
      setSelection([...new Set([...gesture.keep, ...touched.map((element) => element.id)])])
      return
    }

    const { start } = gesture
    const ids = gesture.type === 'resize' || gesture.type === 'rotate' ? [gesture.element.id] : gesture.ids
    const targets = snapTargets(
      start.elements.filter((element) => !ids.includes(element.id) && visibleIds.has(element.id)).map(elementBounds),
    )
    const reach = SNAP_PX / scale
    const replace = (change: (element: CanvasElement) => CanvasElement) =>
      setDraft({ ...start, elements: start.elements.map((element) => (ids.includes(element.id) && !element.locked ? change(element) : element)) })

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
      const box = boundsOf(start.elements.filter((element) => ids.includes(element.id)).map(elementBounds))
      if (!box) return
      const snap = magnet ? snapMove({ ...box, x: box.x + delta.x, y: box.y + delta.y }, targets, reach) : { dx: 0, dy: 0, guides: [] }
      setGuides(snap.guides)
      replace((element) => ({ ...element, x: Math.round(element.x + delta.x + snap.dx), y: Math.round(element.y + delta.y + snap.dy) }))
    }
  }

  const endGesture = (commit: boolean) => {
    const current = gestureRef.current
    gestureRef.current = null
    if (commit && draft) onChange(draft)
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
  const selectionBox = boundsOf(selected.map(elementBounds))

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
          <SegmentField label="Arrangement à dessiner" value={length} options={layoutsFor(kind)} onChange={openLayout} />
        </div>

        <div ref={viewportRef} className="rg-canvas-viewport vc-scroll">
          <div
            ref={surfaceRef}
            className="rg-canvas-surface"
            style={{ width: CANVAS_WIDTH * scale + GAP_PX * 2, height: CANVAS_HEIGHT * scale + GAP_PX * 2 }}
            onPointerDown={(event) => {
              pressedRef.current = null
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
              <PreviewStage state={state} forceTransparent={transparent} />
              {grid ? <div className="rg-canvas-grid" style={{ backgroundSize: `${60 * scale}px ${60 * scale}px` }} /> : null}
              {margins ? <div className="rg-canvas-margins" style={{ inset: `${SAFE_Y * scale}px ${SAFE_X * scale}px` }} /> : null}

              {shown.elements.map((element) => {
                const isSelected = selection.includes(element.id)
                if ((!visibleIds.has(element.id) || element.locked) && !isSelected) return null
                return (
                  <div
                    key={element.id}
                    className="rg-canvas-box"
                    data-selected={isSelected || undefined}
                    data-hidden={!visibleIds.has(element.id) || undefined}
                    data-locked={element.locked || undefined}
                    data-element={element.name}
                    style={placed(element)}
                    onPointerDown={element.locked ? undefined : (event) => pressElement(event, element)}
                  />
                )
              })}

              {single && !single.locked && !edited ? (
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

        <footer className="rg-design-foot">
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
        onPlayTransition={onPlayTransition}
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

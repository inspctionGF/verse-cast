import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { makeRoom, targetIndex, type Arrangement, type Box } from '../lib/reorder'
import { useStableCallback } from './useStableCallback'

const START_PX = 5
const MOVE_MS = 180
const EDGE_PX = 48
const MAX_SCROLL_PX = 14
/** Un nouvel ordre confirmé par le serveur peut tarder : au-delà, la liste reprend sa place. */
const CONFIRM_MS = 2500

const EASE = 'cubic-bezier(0.2, 0, 0, 1)'
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface Drag {
  id: string
  /** Ordre au moment de la prise : un autre ordre met fin au geste. */
  order: string
  from: number
  to: number
  boxes: Box[]
}

interface Press {
  id: string
  node: HTMLElement
  pointerId: number
  x: number
  y: number
  scroll: number
  last: { x: number; y: number }
  drag: Drag | null
  frame: number
}

interface ReorderOptions {
  ids: string[]
  arrangement?: Arrangement
  /** `to` : place finale dans la liste, l'élément compris. */
  onMove: (id: string, to: number) => void
}

/**
 * Réordonner à la souris : l'élément saisi suit le pointeur, ses voisins s'écartent, et la place d'arrivée reste
 * visible. La liste doit défiler elle-même et être positionnée ; chaque élément reçoit `itemProps`.
 */
export function useReorder<List extends HTMLElement>({ ids, arrangement = 'list', onMove }: ReorderOptions) {
  const listRef = useRef<List>(null)
  const pressRef = useRef<Press | null>(null)
  const timersRef = useRef<number[]>([])
  /** Geste posé, en attente du nouvel ordre. */
  const settledRef = useRef<Drag | null>(null)
  const [stored, setStored] = useState<Drag | null>(null)
  const order = ids.join('\n')
  const drag = stored?.order === order ? stored : null
  const room = useMemo(() => (drag ? makeRoom(drag.boxes, drag.from, drag.to, arrangement) : null), [drag, arrangement])

  const show = (next: Drag | null) => {
    if (pressRef.current) pressRef.current.drag = next
    setStored(next)
  }

  const boxAt = (press: Press, drag: Drag): Box => {
    const box = drag.boxes[drag.from]!
    const first = drag.boxes[0]!
    const last = drag.boxes[drag.boxes.length - 1]!
    const list = listRef.current!
    const x = arrangement === 'list' ? box.x : box.x + press.last.x - press.x
    const y = box.y + press.last.y - press.y + list.scrollTop - press.scroll
    // Retenu dans la liste : au-delà, il l'agrandirait et la ferait défiler sans fin.
    return { ...box, x: Math.min(list.clientWidth - box.width, Math.max(0, x)), y: Math.min(last.y + last.height - box.height + 8, Math.max(first.y - 8, y)) }
  }

  const follow = () => {
    const press = pressRef.current
    if (!press?.drag) return
    const at = boxAt(press, press.drag)
    const box = press.drag.boxes[press.drag.from]!
    press.node.style.translate = `${at.x - box.x}px ${at.y - box.y}px`
    const to = targetIndex(press.drag.boxes, press.drag.from, at, arrangement)
    if (to !== press.drag.to) show({ ...press.drag, to })
  }

  const scroll = () => {
    const press = pressRef.current
    const list = listRef.current
    if (!press?.drag || !list) return
    const { top, bottom } = list.getBoundingClientRect()
    const edge = Math.min(EDGE_PX, (bottom - top) / 3)
    const depth = press.last.y < top + edge ? press.last.y - top - edge : press.last.y > bottom - edge ? press.last.y - bottom + edge : 0
    if (depth !== 0) {
      list.scrollTop += Math.max(-1, Math.min(1, depth / edge)) * MAX_SCROLL_PX
      follow()
    }
    press.frame = requestAnimationFrame(scroll)
  }

  const begin = (press: Press) => {
    const list = listRef.current
    if (!list) return
    const nodes = [...list.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.dataset.reorder !== undefined)
    const from = nodes.indexOf(press.node)
    if (from < 0 || nodes.length !== ids.length) return
    const frame = list.getBoundingClientRect()
    const boxes = nodes.map((node) => {
      const { left, top, width, height } = node.getBoundingClientRect()
      return { x: left - frame.left - list.clientLeft + list.scrollLeft, y: top - frame.top - list.clientTop + list.scrollTop, width, height }
    })
    press.scroll = list.scrollTop
    window.getSelection()?.removeAllRanges()
    document.documentElement.dataset.dragging = ''
    show({ id: press.id, order, from, to: from, boxes })
    press.frame = requestAnimationFrame(scroll)
  }

  const release = useStableCallback(() => {
    const press = pressRef.current
    if (press) cancelAnimationFrame(press.frame)
    pressRef.current = null
    window.removeEventListener('pointermove', handleMove)
    window.removeEventListener('pointerup', handleUp)
    window.removeEventListener('pointercancel', handleCancel)
    window.removeEventListener('keydown', handleKey, true)
    delete document.documentElement.dataset.dragging
  })

  const clear = (node: HTMLElement) => {
    node.style.translate = ''
    node.style.transition = ''
  }

  const wait = (ms: number, run: () => void) => timersRef.current.push(window.setTimeout(run, ms))

  /** Pose l'élément à sa place, puis annonce le nouvel ordre : la liste n'a plus rien à rattraper. */
  const settle = (to: number) => {
    const press = pressRef.current
    const held = press?.drag
    release()
    if (!press || !held) return
    const { node } = press
    const box = held.boxes[held.from]!
    const { slot } = makeRoom(held.boxes, held.from, to, arrangement)
    const ms = calm() ? 0 : MOVE_MS
    setStored({ ...held, to })
    node.style.transition = `translate ${ms}ms ${EASE}`
    node.style.translate = `${slot.x - box.x}px ${slot.y - box.y}px`
    settledRef.current = held
    const reset = () => {
      // Un autre geste a pu commencer entre-temps, sur le même élément.
      if (settledRef.current !== held) return
      settledRef.current = null
      clear(node)
      setStored(null)
    }
    wait(ms, () => {
      if (to === held.from) {
        reset()
        return
      }
      onMove(held.id, to)
      wait(CONFIRM_MS, reset)
    })
  }

  const handleMove = useStableCallback((event: PointerEvent) => {
    const press = pressRef.current
    if (!press || event.pointerId !== press.pointerId) return
    press.last = { x: event.clientX, y: event.clientY }
    if (!press.drag) {
      if (Math.hypot(press.last.x - press.x, press.last.y - press.y) < START_PX) return
      begin(press)
    }
    follow()
  })
  const handleUp = useStableCallback((event: PointerEvent) => {
    const press = pressRef.current
    if (!press || event.pointerId !== press.pointerId) return
    if (!press.drag) {
      release()
      return
    }
    // Le clic qui suit un déplacement n'est pas un choix.
    const swallow = (click: MouseEvent) => {
      click.preventDefault()
      click.stopImmediatePropagation()
    }
    window.addEventListener('click', swallow, { capture: true, once: true })
    window.setTimeout(() => window.removeEventListener('click', swallow, true))
    settle(press.drag.to)
  })
  const handleCancel = useStableCallback(() => {
    const from = pressRef.current?.drag?.from
    if (from === undefined) release()
    else settle(from)
  })
  const handleKey = useStableCallback((event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !pressRef.current?.drag) return
    event.preventDefault()
    event.stopImmediatePropagation()
    handleCancel()
  })

  // Le nouvel ordre est affiché : l'élément est déjà à sa place, son décalage n'a plus lieu d'être.
  useLayoutEffect(() => {
    if (!stored || stored.order === order) return
    release()
    settledRef.current = null
    for (const child of listRef.current?.children ?? []) if (child instanceof HTMLElement && child.dataset.reorder === stored.id) clear(child)
    setStored(null)
  }, [stored, order, release])

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      release()
    }
  }, [release])

  const press = (event: ReactPointerEvent<HTMLElement>, id: string) => {
    // Au doigt, le même geste fait défiler la liste.
    if (event.button !== 0 || event.pointerType === 'touch' || drag || ids.length < 2) return
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [data-no-drag]')) return
    const at = { x: event.clientX, y: event.clientY }
    pressRef.current = { id, node: event.currentTarget, pointerId: event.pointerId, ...at, scroll: 0, last: at, drag: null, frame: 0 }
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    window.addEventListener('pointercancel', handleCancel)
    window.addEventListener('keydown', handleKey, true)
  }

  const itemProps = (id: string) => {
    const shift = drag && room && drag.id !== id ? room.shifts[ids.indexOf(id)] : undefined
    const style: CSSProperties | undefined = shift ? { translate: `${shift.x}px ${shift.y}px`, transition: calm() ? undefined : `translate ${MOVE_MS}ms ${EASE}` } : undefined
    return { 'data-reorder': id, 'data-lifted': drag?.id === id || undefined, onPointerDown: (event: ReactPointerEvent<HTMLElement>) => press(event, id), style }
  }

  return { listRef, itemProps, slot: room?.slot ?? null }
}

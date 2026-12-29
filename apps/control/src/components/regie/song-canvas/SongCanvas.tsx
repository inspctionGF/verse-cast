import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import { ArrowDown, ArrowUp, Captions, GripVertical, Languages, Plus, Repeat, Scissors, StickyNote, Trash2, type LucideIcon } from 'lucide-react'
import { useStableCallback } from '../../../hooks/useStableCallback'
import {
  freeSectionName,
  isBlankRow,
  moveSection,
  moveSlide,
  removeSection,
  removeSlide,
  repeatSection,
  sectionNames,
  startSection,
  writtenSections,
  type DraftChange,
  type DraftRow,
  type SongOutput,
} from '@verse-cast/shared'
import { applyRows, caretRow, orderOf, readDocument, rowOf, setRow, shiftUnit, SONG_NODES, songDocument, unitAt, type EditorLike, type Unit } from './canvas-model'
import { SongBehaviour } from './canvas-plugin'

const NEW_SECTIONS = ['Couplet', 'Refrain', 'Pré-refrain', 'Pont', 'Final']
const MENU_QUERY = /^\/([\p{L}\d «»-]{0,24})$/u
const DRAG_START_PX = 4
const SCROLL_EDGE_PX = 48

const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

interface MenuItem {
  label: string
  hint?: string
  Icon: LucideIcon
  run: (view: EditorLike, row: number) => void
}

/** Le titre prend la place de la ligne ; le curseur attend les paroles en dessous. */
function placeSection(view: EditorLike, at: number, name: string) {
  const { rows } = readDocument(view.state.doc)
  const next: DraftRow[] = [...rows.slice(0, at), { kind: 'section', text: name }, { kind: 'line', text: '' }, ...rows.slice(at + 1)]
  applyRows(view, { rows: next, focus: at + 1 })
}

function menuItems(rows: DraftRow[], row: number): MenuItem[] {
  const names = sectionNames(rows)
  const above = rows[row - 1]
  const follows = above !== undefined && above.kind !== 'section' && !isBlankRow(above)
  return [
    ...NEW_SECTIONS.map((base) => {
      const name = freeSectionName(names, base)
      return { label: name, Icon: Captions, run: (view: EditorLike, at: number) => placeSection(view, at, name) }
    }),
    ...writtenSections(rows).map((name) => ({ label: `Répéter « ${name} »`, hint: 'sans recopier', Icon: Repeat, run: (view: EditorLike, at: number) => placeSection(view, at, name) })),
    ...(follows
      ? [
          { label: 'Nouvelle diapositive', hint: 'ligne vide', Icon: Plus, run: (view: EditorLike, at: number) => applyRows(view, { rows: [...rows.slice(0, at), { kind: 'line', text: '' }, { kind: 'line', text: '' }, ...rows.slice(at + 1)], focus: at + 1 }) },
          { label: 'Traduction de la ligne', hint: '>', Icon: Languages, run: (view: EditorLike, at: number) => setRow(view, at, 'translation', '') },
        ]
      : []),
    { label: 'Note masquée', hint: '//', Icon: StickyNote, run: (view, at) => setRow(view, at, 'note', '') },
  ]
}

export function useSongCanvas(initial: DraftRow[], order: string[], outputs: SongOutput[], onPaste: (text: string) => void) {
  const pasteRef = useRef(onPaste)
  const outputsRef = useRef(outputs)
  const menuRef = useRef<(event: globalThis.KeyboardEvent) => boolean>(() => false)
  useEffect(() => {
    pasteRef.current = onPaste
    outputsRef.current = outputs
  })
  const [content] = useState(() => songDocument(initial, order))
  const editor = useEditor({
    extensions: [
      ...SONG_NODES,
      SongBehaviour.configure({ handlers: () => ({ onPaste: (text) => pasteRef.current(text), onMenuKey: (event) => menuRef.current(event), outputs: outputsRef.current }) }),
    ],
    content,
    enableCoreExtensions: { clipboardTextSerializer: false },
    enableInputRules: false,
    enablePasteRules: false,
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { class: 'rg-song-page', 'aria-label': 'Paroles du chant', 'aria-multiline': 'true', role: 'textbox', spellcheck: 'true' } },
  })
  const { rows, sections } = readDocument(editor.state.doc)
  return { editor, menuRef, rows, sections, order: orderOf(editor.state.doc), caret: editor.state.selection.$from.index(0) }
}

interface SongCanvasProps {
  editor: Editor
  menuRef: RefObject<(event: globalThis.KeyboardEvent) => boolean>
}

/** Une seule page pour tout le chant : sections, diapositives, traductions et notes. */
export function SongCanvas({ editor, menuRef }: SongCanvasProps) {
  const { rows } = readDocument(editor.state.doc)
  const pageRef = useRef<HTMLDivElement>(null)
  // La poignée et le menu mesurent la page : ils attendent qu'elle existe.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const addSection = (base: string) => {
    const name = freeSectionName(sectionNames(rows), base)
    let end = rows.length
    while (end > 0 && isBlankRow(rows[end - 1]!)) end -= 1
    const next: DraftRow[] = [...rows.slice(0, end), ...(end > 0 ? [{ kind: 'line' as const, text: '' }] : []), { kind: 'section', text: name }, { kind: 'line', text: '' }]
    applyRows(editor.view, { rows: next, focus: next.length - 1 })
    editor.view.focus()
  }

  return (
    <div className="rg-song-canvas vc-scroll">
      <div ref={pageRef} className="rg-song-sheet">
        <EditorContent editor={editor} />
        {mounted ? (
          <>
            <BlockHandle editor={editor} pageRef={pageRef} />
            <SlashMenu editor={editor} menuRef={menuRef} pageRef={pageRef} />
          </>
        ) : null}
      </div>
      <div className="rg-song-add">
        {NEW_SECTIONS.map((base) => (
          <button key={base} type="button" className="rg-btn" onClick={() => addSection(base)}>
            <Plus className="rg-icon-sm" aria-hidden="true" />
            {base}
          </button>
        ))}
      </div>
      <p className="rg-hint">
        Écrivez <kbd>[Refrain]</kbd> ou <kbd>[2]</kbd> pour une section, <kbd>/</kbd> pour le menu. Une ligne vide sépare deux diapositives.
      </p>
    </div>
  )
}

// --- Menu « / » ---------------------------------------------------------------------------------

function SlashMenu({ editor, menuRef, pageRef }: SongCanvasProps & { pageRef: RefObject<HTMLDivElement | null> }) {
  const { state } = editor
  const { index: row, node, offset, size, kind } = caretRow(state)
  const text = node.textContent
  const query = editor.isFocused && state.selection.empty && kind === 'line' && offset === size ? MENU_QUERY.exec(text)?.[1] : undefined
  const [closedFor, setClosedFor] = useState<string | null>(null)
  const [active, setActive] = useState({ query: '', index: 0 })
  const [place, setPlace] = useState({ top: 0, left: 0 })
  const listRef = useRef<HTMLDivElement>(null)
  const items = query === undefined || closedFor === `${row}` ? [] : menuItems(readDocument(state.doc).rows, row).filter((item) => fold(item.label).includes(fold(query)))
  const open = items.length > 0
  const index = active.query === query ? Math.min(active.index, items.length - 1) : 0

  if (query === undefined && closedFor !== null) setClosedFor(null)

  const run = (item: MenuItem) => {
    item.run(editor.view, row)
    editor.view.focus()
  }

  useLayoutEffect(() => {
    menuRef.current = (event) => {
      if (!open || event.ctrlKey || event.metaKey || event.altKey) return false
      const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
      if (step) setActive({ query: query ?? '', index: (index + step + items.length) % items.length })
      else if (event.key === 'Enter' || event.key === 'Tab') run(items[index]!)
      else if (event.key === 'Escape') setClosedFor(`${row}`)
      else return false
      return true
    }
  })

  useLayoutEffect(() => {
    if (!open || !pageRef.current) return
    const caret = editor.view.coordsAtPos(state.selection.from)
    const page = pageRef.current.getBoundingClientRect()
    const scroller = pageRef.current.parentElement!.getBoundingClientRect()
    const height = listRef.current?.offsetHeight ?? 0
    const above = caret.bottom + height + 8 > scroller.bottom && caret.top - height - 8 > scroller.top
    const next = { top: (above ? caret.top - height - 4 : caret.bottom + 4) - page.top, left: caret.left - page.left }
    setPlace((current) => (Math.abs(current.top - next.top) < 1 && Math.abs(current.left - next.left) < 1 ? current : next))
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  })

  useEffect(() => {
    const field = editor.view.dom
    if (open) field.setAttribute('aria-activedescendant', `rg-song-menu-${index}`)
    else field.removeAttribute('aria-activedescendant')
  }, [editor, open, index])

  if (!open) return null
  return (
    <div ref={listRef} className="rg-song-menu vc-scroll" role="listbox" aria-label="Insérer" style={place}>
      {items.map((item, at) => (
        <button
          key={item.label}
          id={`rg-song-menu-${at}`}
          type="button"
          role="option"
          tabIndex={-1}
          aria-selected={at === index}
          onPointerDown={(event) => event.preventDefault()}
          onPointerMove={() => at !== index && setActive({ query: query ?? '', index: at })}
          onClick={() => run(item)}
        >
          <item.Icon className="rg-icon-sm" aria-hidden="true" />
          <span>{item.label}</span>
          {item.hint ? <small>{item.hint}</small> : null}
        </button>
      ))}
    </div>
  )
}

// --- Poignée ------------------------------------------------------------------------------------

interface Gap {
  y: number
  section: number
  at: number
  /** Rangée devant laquelle le bloc se pose. */
  row: number
}

/** Bloc saisi, mesuré avant que la page ne bouge. */
interface Lift {
  from: number
  to: number
  top: number
  height: number
  /** Hauteur que le bloc libère en partant. */
  room: number
  gaps: Gap[]
  grabbedAt: number
}

const SETTLE_MS = 180

const sameUnit = (a: Unit | null, b: Unit | null) =>
  a === b || (a !== null && b !== null && a.kind === b.kind && a.section === b.section && (a.kind === 'section' || a.at === (b as Extract<Unit, { kind: 'slide' }>).at))

/** Déplace, répète ou supprime la diapositive ou la section survolée ; sans souris, celle du curseur. */
function BlockHandle({ editor, pageRef }: { editor: Editor; pageRef: RefObject<HTMLDivElement | null> }) {
  const { rows, sections } = readDocument(editor.state.doc)
  const [hovered, setHovered] = useState<Unit | null>(null)
  const [open, setOpen] = useState(false)
  const [top, setTop] = useState(0)
  const [gap, setGap] = useState<Gap | null>(null)
  const pressRef = useRef<{ y: number; dragging: boolean; lift?: Lift } | null>(null)
  const [motion, setMotion] = useState<{ lift: Lift; shift: number; settling?: boolean } | null>(null)
  const settleRef = useRef(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const exists = (unit: Unit | null) => unit !== null && sections[unit.section] !== undefined && (unit.kind === 'section' ? sections[unit.section]!.name !== null : sections[unit.section]!.slides[unit.at] !== undefined)
  const unit = exists(hovered) ? hovered : unitAt(sections, caretRow(editor.state).index)

  const rowElement = (index: number) => editor.view.dom.children[index] as HTMLElement | undefined
  const yOf = (clientY: number) => clientY - pageRef.current!.getBoundingClientRect().top

  useLayoutEffect(() => {
    const element = unit && rowElement(rowOf(sections, unit))
    if (!element) return
    const lineHeight = Number.parseFloat(getComputedStyle(element).lineHeight)
    const next = yOf(element.getBoundingClientRect().top) + Number.parseFloat(getComputedStyle(element).paddingTop) + (lineHeight - 24) / 2
    setTop((current) => (Math.abs(current - next) < 1 ? current : next))
  })

  useEffect(() => {
    const page = pageRef.current
    if (!page) return
    const follow = (event: globalThis.PointerEvent) => {
      if (pressRef.current || rootRef.current?.contains(event.target as globalThis.Node)) return
      const children = [...editor.view.dom.children]
      const row = children.findIndex((child) => {
        const { top: from, bottom: to } = child.getBoundingClientRect()
        return event.clientY >= from && event.clientY < to
      })
      const next = row < 0 ? null : unitAt(readDocument(editor.state.doc).sections, row)
      if (next) setHovered((current) => (sameUnit(current, next) ? current : next))
    }
    const leave = () => !pressRef.current && setHovered(null)
    page.addEventListener('pointermove', follow)
    page.addEventListener('pointerleave', leave)
    return () => {
      page.removeEventListener('pointermove', follow)
      page.removeEventListener('pointerleave', leave)
    }
  }, [editor, pageRef])

  useEffect(() => {
    if (!open) return
    rootRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const close = (event: globalThis.PointerEvent) => !rootRef.current?.contains(event.target as globalThis.Node) && setOpen(false)
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  const endDrag = useStableCallback(() => {
    window.clearTimeout(settleRef.current)
    delete document.documentElement.dataset.dragging
    setGap(null)
    setMotion(null)
  })
  useEffect(() => endDrag, [endDrag])

  // Échap annule le glisser sans fermer la fenêtre.
  const dragging = gap !== null
  useEffect(() => {
    if (!dragging) return
    const cancel = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      pressRef.current = null
      endDrag()
    }
    window.addEventListener('keydown', cancel, true)
    return () => window.removeEventListener('keydown', cancel, true)
  }, [dragging, endDrag])

  if (!unit) return null

  const gaps = (): Gap[] => {
    const edge = (row: number, side: 'top' | 'bottom') => yOf(rowElement(row)!.getBoundingClientRect()[side])
    if (unit.kind === 'section') {
      const last = rows.length - 1
      return [...sections.map(({ from }, section) => ({ y: edge(from, 'top'), section, at: 0, row: from })), { y: edge(last, 'bottom'), section: sections.length, at: 0, row: rows.length }]
    }
    return sections.flatMap(({ slides }, section) => [
      ...slides.map(({ from }, at) => ({ y: edge(from, 'top'), section, at, row: from })),
      ...(slides.length > 0 ? [{ y: edge(slides[slides.length - 1]!.to - 1, 'bottom'), section, at: slides.length, row: slides[slides.length - 1]!.to }] : []),
    ])
  }

  function handleMove(event: PointerEvent) {
    const press = pressRef.current
    if (!press || (!press.dragging && Math.abs(event.clientY - press.y) < DRAG_START_PX)) return
    if (!press.dragging) {
      // Mesuré une fois, avant que les blocs ne s'écartent.
      const { from, to } = blockOf()
      const top = yOf(rowElement(from)!.getBoundingClientRect().top)
      const bottom = yOf(rowElement(to - 1)!.getBoundingClientRect().bottom)
      const following = rowElement(to)
      press.lift = { from, to, top, height: bottom - top, room: (following ? yOf(following.getBoundingClientRect().top) : bottom) - top, gaps: gaps(), grabbedAt: yOf(press.y) }
      document.documentElement.dataset.dragging = ''
    }
    press.dragging = true
    const scroller = pageRef.current!.parentElement!
    const { top: from, bottom: to } = scroller.getBoundingClientRect()
    if (event.clientY < from + SCROLL_EDGE_PX) scroller.scrollBy(0, -12)
    else if (event.clientY > to - SCROLL_EDGE_PX) scroller.scrollBy(0, 12)
    const y = yOf(event.clientY)
    const lift = press.lift!
    const shift = y - lift.grabbedAt
    // Le bord qui avance décide : le bloc prend la place qu'il touche, quelle que soit sa hauteur.
    const edge = shift > 0 ? lift.top + lift.height + shift : lift.top + shift
    const nearest = lift.gaps.reduce((best, item) => (Math.abs(item.y - edge) < Math.abs(best.y - edge) ? item : best))
    setGap(nearest)
    setMotion({ lift, shift })
  }

  /** Rangées du bloc saisi. */
  function blockOf(): { from: number; to: number } {
    const section = sections[unit!.section]!
    if (unit!.kind === 'slide') return section.slides[unit!.at]!
    return { from: section.from, to: sections[unit!.section + 1]?.from ?? rows.length }
  }

  function handleUp() {
    const press = pressRef.current
    pressRef.current = null
    if (!press) return
    if (!press.dragging) return
    const { lift } = press
    if (!gap || !lift) return
    const next = unit!.kind === 'section' ? moveSection(rows, unit!.section, gap.section) : moveSlide(rows, unit!, gap)
    // Le bloc rejoint sa place, puis le texte change : rien ne saute.
    const { doc } = editor.state
    delete document.documentElement.dataset.dragging
    setMotion({ lift, shift: next ? slotTop(lift, gap) - lift.top : 0, settling: true })
    settleRef.current = window.setTimeout(() => {
      endDrag()
      if (next && editor.state.doc === doc) commit(next)
    }, SETTLE_MS)
  }

  function slotTop(lift: Lift, { row, y }: Gap): number {
    return row >= lift.to ? y - lift.room : row <= lift.from ? y : lift.top
  }

  /** Le texte appartient à l'éditeur : ses rangées se déplacent par une feuille de style, sans toucher à son contenu. */
  function motionCss({ lift, shift, settling }: NonNullable<typeof motion>, { row }: Gap): string {
    const range = (from: number, to: number) => `.rg-song-page > :nth-child(n+${from + 1}):nth-child(-n+${to})`
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ease = still ? '' : `transition: translate ${SETTLE_MS}ms cubic-bezier(0.2, 0, 0, 1);`
    const passed = row > lift.to ? `${range(lift.to, row)} { translate: 0 ${-lift.room}px; }` : row < lift.from ? `${range(row, lift.from)} { translate: 0 ${lift.room}px; }` : ''
    return `.rg-song-page > * { ${ease} } ${passed} ${range(lift.from, lift.to)} { z-index: 2; background: var(--rg-raised); translate: 0 ${shift}px; ${settling ? '' : 'transition: none;'} }`
  }

  function commit(next: DraftChange) {
    setOpen(false)
    setHovered(null)
    applyRows(editor.view, next)
    editor.view.focus()
  }

  const name = sections[unit.section]!.name?.trim() ?? ''
  const isRepeat = unit.kind === 'section' && sections[unit.section]!.slides.length === 0
  const label = unit.kind === 'section' ? `la section ${name || 'sans nom'}` : `la diapositive ${sections.slice(0, unit.section).reduce((sum, { slides }) => sum + slides.length, 0) + unit.at + 1}`
  const shift = (step: 1 | -1) => () => {
    setOpen(false)
    setHovered(null)
    shiftUnit(editor.view, unit, step)
    editor.view.focus()
  }
  const actions: Array<{ label: string; Icon: LucideIcon; keys?: string; run: () => void }> = [
    { label: 'Monter', Icon: ArrowUp, keys: 'Alt+↑', run: shift(-1) },
    { label: 'Descendre', Icon: ArrowDown, keys: 'Alt+↓', run: shift(1) },
    ...(unit.kind === 'slide' ? [{ label: 'Commencer une section ici', Icon: Scissors, run: () => commit(startSection(rows, unit, freeSectionName(sectionNames(rows), 'Couplet'))) }] : []),
    ...(name && !isRepeat ? [{ label: `Répéter « ${name} » à la fin`, Icon: Repeat, run: () => commit(repeatSection(rows, name)) }] : []),
    { label: unit.kind === 'section' ? 'Supprimer la section' : 'Supprimer la diapositive', Icon: Trash2, run: () => commit(unit.kind === 'section' ? removeSection(rows, unit.section) : removeSlide(rows, unit)) },
  ]

  function handleMenuKeys(event: KeyboardEvent<HTMLDivElement>) {
    const options = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    const at = options.indexOf(document.activeElement as HTMLElement)
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (event.key === 'Escape') {
      setOpen(false)
      editor.view.focus()
    } else if (step) options[(at + step + options.length) % options.length]?.focus()
    else return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <>
      <div ref={rootRef} className="rg-song-handle" style={{ top }} data-open={open || undefined}>
        <button
          type="button"
          aria-label={`Déplacer ou modifier ${label}`}
          aria-haspopup="menu"
          aria-expanded={open}
          data-tip={dragging || open ? undefined : 'Glisser pour déplacer, cliquer pour le menu'}
          onPointerDown={(event) => {
            if (event.button !== 0 || motion) return
            pressRef.current = { y: event.clientY, dragging: false }
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={handleMove}
          onPointerUp={(event) => {
            // Le clic qui suit un glisser ne doit pas ouvrir le menu.
            if (pressRef.current?.dragging) event.currentTarget.addEventListener('click', (click) => click.stopImmediatePropagation(), { capture: true, once: true })
            handleUp()
          }}
          onPointerCancel={() => {
            pressRef.current = null
            endDrag()
          }}
          onClick={() => setOpen(!open)}
        >
          <GripVertical className="rg-icon-sm" aria-hidden="true" />
        </button>
        {open ? (
          <div className="rg-song-menu" role="menu" aria-label={`Actions sur ${label}`} onKeyDown={handleMenuKeys}>
            {actions.map((action) => (
              <button key={action.label} type="button" role="menuitem" onClick={action.run}>
                <action.Icon className="rg-icon-sm" aria-hidden="true" />
                <span>{action.label}</span>
                {action.keys ? <small>{action.keys}</small> : null}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {gap && motion ? (
        <>
          <style>{motionCss(motion, gap)}</style>
          <span className="rg-song-drop" style={{ height: motion.lift.height, translate: `0 ${slotTop(motion.lift, gap)}px` }} aria-hidden="true" />
        </>
      ) : null}
    </>
  )
}

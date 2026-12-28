import { getSchema, Node } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import { Fragment, type Node as DocNode } from '@tiptap/pm/model'
import { TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state'
import { afterAttached, isBlankRow, outlineRows, shiftSlide, moveSection, typedHeading, sectionNames, type DraftChange, type DraftKind, type DraftRow, type DraftSection } from '@verse-cast/shared'

// --- Document -----------------------------------------------------------------------------------
// Un seul type de paragraphe, dont le genre est un attribut : aucune mise en forme n'existe, l'aspect vient du thème.

const Song = Node.create({
  name: 'doc',
  topNode: true,
  content: 'row+',
  // Dans le document pour que « Annuler » le rétablisse avec les paroles.
  addAttributes: () => ({ order: { default: [], rendered: false } }),
})

const Row = Node.create({
  name: 'row',
  content: 'text*',
  addAttributes: () => ({
    kind: {
      default: 'line',
      parseHTML: (element) => element.getAttribute('data-row') ?? 'line',
      renderHTML: ({ kind }) => ({ 'data-row': kind }),
    },
  }),
  parseHTML: () => [{ tag: 'p', preserveWhitespace: 'full' }],
  renderHTML: ({ HTMLAttributes }) => ['p', HTMLAttributes, 0],
})

const Text = Node.create({ name: 'text' })

export const SONG_NODES = [Song, Row, Text]
export const songSchema = () => getSchema(SONG_NODES)

export const songDocument = (rows: DraftRow[], order: string[]) => ({
  type: 'doc',
  attrs: { order },
  content: rows.map(({ kind, text }) => ({ type: 'row', attrs: { kind }, ...(text ? { content: [{ type: 'text', text }] } : {}) })),
})

const cache = new WeakMap<DocNode, { rows: DraftRow[]; sections: DraftSection[] }>()

/** Rangées et plan du document ; recalculés seulement quand il change. */
export function readDocument(doc: DocNode) {
  let read = cache.get(doc)
  if (!read) {
    const rows = doc.children.map((node): DraftRow => ({ kind: node.attrs.kind as DraftKind, text: node.textContent }))
    read = { rows, sections: outlineRows(rows) }
    cache.set(doc, read)
  }
  return read
}

export const orderOf = (doc: DocNode) => doc.attrs.order as string[]

export type Unit = { kind: 'section'; section: number } | { kind: 'slide'; section: number; at: number }

/** Section ou diapositive qui contient cette rangée ; `null` sur une ligne vide. */
export function unitAt(sections: DraftSection[], row: number): Unit | null {
  const section = sections.findIndex(({ from, to }) => row >= from && row < to)
  if (section < 0) return null
  if (sections[section]!.name !== null && sections[section]!.from === row) return { kind: 'section', section }
  const at = sections[section]!.slides.findIndex(({ from, to }) => row >= from && row < to)
  return at < 0 ? null : { kind: 'slide', section, at }
}

export const rowOf = (sections: DraftSection[], unit: Unit) =>
  unit.kind === 'section' ? sections[unit.section]!.from : sections[unit.section]!.slides[unit.at]!.from

// --- Modifications ------------------------------------------------------------------------------

export interface EditorLike {
  state: EditorState
  dispatch: (tr: Transaction) => void
}

const rowNode = (state: EditorState, { kind, text }: DraftRow) => state.schema.node('row', { kind }, text ? state.schema.text(text) : undefined)

function startOf(doc: DocNode, index: number): number {
  let position = 0
  for (let at = 0; at < index; at += 1) position += doc.child(at).nodeSize
  return position
}

const select = (tr: Transaction, row: number, offset = 0) => {
  const index = Math.min(row, tr.doc.childCount - 1)
  return tr.setSelection(TextSelection.create(tr.doc, startOf(tr.doc, index) + 1 + Math.min(offset, tr.doc.child(index).content.size)))
}

/** Écrit de nouvelles rangées en ne touchant que celles qui changent. */
export function applyRows(view: EditorLike, { rows, focus }: DraftChange, order?: string[], atEnd = false): void {
  const { state } = view
  const old = state.doc.children
  const next = rows.map((item) => rowNode(state, item))
  let start = 0
  while (start < old.length && start < next.length && old[start]!.eq(next[start]!)) start += 1
  let tail = 0
  while (tail < old.length - start && tail < next.length - start && old[old.length - 1 - tail]!.eq(next[next.length - 1 - tail]!)) tail += 1
  const tr = closeHistory(state.tr)
  if (start + tail < Math.max(old.length, next.length)) {
    tr.replaceWith(startOf(state.doc, start), startOf(state.doc, old.length - tail), Fragment.from(next.slice(start, next.length - tail)))
  }
  if (order) tr.setDocAttribute('order', order)
  view.dispatch(select(tr, focus, atEnd ? Infinity : 0).scrollIntoView())
}

export const setOrder = (view: EditorLike, order: string[]) => view.dispatch(closeHistory(view.state.tr).setDocAttribute('order', order))

export function caretRow({ selection }: EditorState) {
  const { $from } = selection
  const index = $from.index(0)
  return { index, node: $from.parent, offset: $from.parentOffset, size: $from.parent.content.size, start: $from.before(1), kind: $from.parent.attrs.kind as DraftKind }
}

export function setRow(view: EditorLike, index: number, kind: DraftKind, text?: string): void {
  const { state } = view
  const node = state.doc.child(index)
  const start = startOf(state.doc, index)
  const { selection } = state
  const tr = closeHistory(state.tr).replaceWith(start, start + node.nodeSize, rowNode(state, { kind, text: text ?? node.textContent }))
  const inside = selection.$from.index(0) === index
  view.dispatch(select(tr, selection.$from.index(0), inside && text !== undefined ? Infinity : selection.$from.parentOffset))
}

const nextIs = (state: EditorState, index: number, test: (row: DraftRow) => boolean) => {
  const next = readDocument(state.doc).rows[index]
  return next !== undefined && test(next)
}

/** Entrée. Un mot-clé seul sur sa ligne devient un titre, en une étape que « Annuler » défait à part. */
export function pressEnter(view: EditorLike): void {
  if (!view.state.selection.empty) view.dispatch(view.state.tr.deleteSelection())
  const { state } = view
  const { index, node, offset, size, start, kind } = caretRow(state)
  const { rows } = readDocument(state.doc)
  const blank = () => state.schema.node('row', { kind: 'line' })
  const text = node.textContent

  if (kind === 'translation' && offset === size) {
    // On traduit à la suite : la ligne chantée suivante reçoit sa traduction.
    const next = rows.findIndex((item, at) => at > index && item.kind === 'line' && !isBlankRow(item))
    const section = rows.findIndex((item, at) => at > index && item.kind === 'section')
    if (next > 0 && (section < 0 || next < section)) {
      if (rows[next + 1]?.kind === 'translation') view.dispatch(select(state.tr, next + 1, Infinity).scrollIntoView())
      else view.dispatch(select(state.tr.insert(startOf(state.doc, next + 1), state.schema.node('row', { kind: 'translation' })), next + 1).scrollIntoView())
      return
    }
  }

  if (kind === 'line' && !text.trim()) {
    // Une ligne vide suffit à séparer deux diapositives.
    if (index > 0 && isBlankRow(rows[index - 1]!)) return
    view.dispatch(select(state.tr.insert(start + node.nodeSize, blank()), index + 1).scrollIntoView())
    return
  }

  if (offset === 0 && text) {
    view.dispatch(select(state.tr.insert(start, blank()), index + 1).scrollIntoView())
    return
  }

  if (offset === size) {
    const at = afterAttached(rows, index)
    const reuse = kind === 'section' && nextIs(state, at, isBlankRow)
    const tr = reuse ? state.tr : state.tr.insert(startOf(state.doc, at), blank())
    view.dispatch(select(tr, at).scrollIntoView())
    const title = kind === 'line' ? typedHeading(text, sectionNames(rows)) : null
    if (title) setRow(view, index, 'section', title)
    return
  }

  // Au milieu : la traduction et les notes restent avec le début de la ligne.
  const at = afterAttached(rows, index)
  const tail = state.schema.node('row', { kind: kind === 'section' ? 'line' : kind }, node.slice(offset).content)
  view.dispatch(select(state.tr.insert(startOf(state.doc, at), tail).delete(start + 1 + offset, start + 1 + size), at).scrollIntoView())
}

/** Ctrl+Entrée : ce qui suit le curseur passe sur une nouvelle diapositive. */
export function splitSlide(view: EditorLike): void {
  if (!view.state.selection.empty) view.dispatch(view.state.tr.deleteSelection())
  const { state } = view
  const { index, node, offset, kind } = caretRow(state)
  const { rows } = readDocument(state.doc)
  const text = node.textContent
  if (kind === 'section' || isBlankRow(rows[index]!)) return pressEnter(view)
  const at = offset === 0 ? index : afterAttached(rows, index)
  const [head, tail] = [text.slice(0, offset).trimEnd(), text.slice(offset).trimStart()]
  const next = rows.map((item, row) => (row === index && offset > 0 ? { ...item, text: head } : item))
  const rest = offset > 0 && tail ? [{ kind, text: tail }] : []
  const open = offset > 0 && !tail && (at >= rows.length || rows[at]!.kind === 'section' || isBlankRow(rows[at]!))
  next.splice(at, 0, { kind: 'line', text: '' }, ...rest, ...(open ? [{ kind: 'line' as const, text: '' }] : []))
  applyRows(view, { rows: next, focus: at + 1 })
}

/** Retour arrière en début de rangée. `false` : le comportement ordinaire convient. */
export function joinBackward(view: EditorLike): boolean {
  const { state } = view
  if (!state.selection.empty || state.selection.$from.parentOffset > 0) return false
  const { index, node, size, start, kind } = caretRow(state)
  const { rows } = readDocument(state.doc)
  const previous = rows[index - 1]
  if (kind !== 'line' && (size > 0 || kind === 'section' || !previous)) {
    setRow(view, index, 'line')
    return true
  }
  if (!previous) return true
  if (size === 0) {
    view.dispatch(select(state.tr.delete(start, start + node.nodeSize), index - 1, Infinity).scrollIntoView())
    return true
  }
  if (previous.kind === 'line') return false
  if (previous.text) view.dispatch(select(state.tr, index - 1, Infinity))
  else view.dispatch(state.tr.delete(startOf(state.doc, index - 1), start))
  return true
}

/** Suppr en fin de rangée : deux genres différents ne se soudent pas. */
export function joinForward(view: EditorLike): boolean {
  const { state } = view
  const { index, node, offset, size, start, kind } = caretRow(state)
  const next = readDocument(state.doc).rows[index + 1]
  if (!state.selection.empty || offset < size || !next || (next.kind === kind && size > 0)) return false
  if (size === 0) view.dispatch(select(state.tr.delete(start, start + node.nodeSize), index))
  else if (!next.text) view.dispatch(state.tr.delete(start + node.nodeSize, start + node.nodeSize + 2))
  return true
}

const PREFIXES: Record<string, DraftKind> = { '#': 'section', '>': 'translation', '//': 'note' }

/** Raccourcis de saisie : « ] » ferme un titre ; « # », « > » et « // » suivis d'une espace changent le genre. */
export function typeShortcut(view: EditorLike, text: string): boolean {
  const { state } = view
  const { index, node, offset, size, kind } = caretRow(state)
  if (!state.selection.empty || kind !== 'line') return false
  const before = node.textContent.slice(0, offset)
  const { rows } = readDocument(state.doc)
  if (text === ']' && offset === size) {
    const title = before.startsWith('[') ? typedHeading(`${before}]`, sectionNames(rows)) : null
    if (!title) return false
    view.dispatch(state.tr.insertText(']'))
    setRow(view, index, 'section', title)
    return true
  }
  const target = text === ' ' ? PREFIXES[before] : undefined
  if (!target || (target === 'translation' && (index === 0 || rows[index - 1]!.kind === 'section' || isBlankRow(rows[index - 1]!)))) return false
  view.dispatch(state.tr.insertText(' '))
  setRow(view, index, target, node.textContent.slice(offset))
  if (offset < size) view.dispatch(select(view.state.tr, index))
  return true
}

/** Ouvre la traduction de la ligne du curseur. */
export function openTranslation(view: EditorLike): void {
  const { state } = view
  const { rows } = readDocument(state.doc)
  let line = caretRow(state).index
  while (line > 0 && rows[line]!.kind !== 'line') line -= 1
  if (isBlankRow(rows[line]!) || rows[line]!.kind !== 'line') line = rows.findIndex((item, at) => at > line && item.kind === 'line' && !isBlankRow(item))
  if (line < 0) return
  const tr = rows[line + 1]?.kind === 'translation' ? state.tr : closeHistory(state.tr).insert(startOf(state.doc, line + 1), state.schema.node('row', { kind: 'translation' }))
  view.dispatch(select(tr, line + 1, Infinity).scrollIntoView())
}

/** Alt+↑ et Alt+↓. */
export function shiftUnit(view: EditorLike, unit: Unit, step: 1 | -1): void {
  const { rows } = readDocument(view.state.doc)
  const next = unit.kind === 'section' ? moveSection(rows, unit.section, step < 0 ? unit.section - 1 : unit.section + 2) : shiftSlide(rows, unit, step)
  if (next) applyRows(view, next)
}

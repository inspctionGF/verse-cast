import { Extension } from '@tiptap/core'
import { history } from '@tiptap/pm/history'
import type { Slice } from '@tiptap/pm/model'
import { Plugin, TextSelection, type EditorState } from '@tiptap/pm/state'
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view'
import { fillTranslations, followRename, isBlankRow, outputsCuttingAt, reviewSlide, sameSection, summarizeCuts, writeRows, writtenSections, type DraftKind, type SongOutput } from '@verse-cast/shared'
import { applyRows, caretRow, joinBackward, joinForward, orderOf, pressEnter, readDocument, shiftUnit, splitSlide, typeShortcut, unitAt } from './canvas-model'

export interface CanvasHandlers {
  /** Paroles venues d'ailleurs, à ranger puis à insérer au curseur. */
  onPaste: (text: string) => void
  /** Touches prises par le menu « / » quand il est ouvert. */
  onMenuKey: (event: KeyboardEvent) => boolean
  /** Sorties en service : la page montre où chacune change d'écran. */
  outputs: SongOutput[]
}

const EMPTY_LABELS: Record<DraftKind, string> = { section: 'Nom de la section', translation: 'Traduction', note: 'Note, jamais projetée', line: '' }

function decorate(state: EditorState, outputs: SongOutput[]): DecorationSet {
  const { rows, sections } = readDocument(state.doc)
  const written = writtenSections(rows)
  const caret = state.selection.$from.index(0)
  const current = unitAt(sections, caret)
  const attributes: Array<Record<string, string>> = rows.map(() => ({}))
  const untouched = rows.every(({ kind, text }) => kind === 'section' || !text)
  let number = 0

  sections.forEach(({ name, from, to, slides }, section) => {
    if (name !== null && slides.length === 0 && written.some((item) => sameSection(item, name))) attributes[from]!['data-repeat'] = 'Répétition'
    slides.forEach((slide, at) => {
      number += 1
      attributes[slide.from]!['data-slide'] = String(number)
      const own = rows.slice(slide.from, slide.to)
      const isCurrent = current?.kind === 'slide' && current.section === section && current.at === at
      const remark = [reviewSlide(own, outputs), isCurrent ? summarizeCuts(own, outputs) : null].filter(Boolean).join(' ')
      if (remark) attributes[slide.to - 1]!['data-remark'] = remark
      let line = 0
      own.forEach((item, index) => {
        if (item.kind !== 'line') return
        const cutting = outputsCuttingAt(line, outputs)
        if (cutting.length > 0) attributes[slide.from + index]!['data-cut'] = isCurrent ? cutting.map(({ name }) => name).join(', ') : ''
        line += 1
      })
      if (isCurrent) {
        for (let row = slide.from; row < slide.to; row += 1) attributes[row]!['data-current'] = ''
      }
      if (at > 0) attributes[slides[at - 1]!.to]!['data-break'] = ''
    })
    const last = to - 1
    if (section < sections.length - 1 && last > from && isBlankRow(rows[last]!)) attributes[last]!['data-gap'] = ''
  })
  rows.forEach(({ kind, text }, row) => {
    if (text) return
    if (kind !== 'line') attributes[row]!['data-label'] = EMPTY_LABELS[kind]
    else if (untouched ? row === rows.findIndex((item) => item.kind === 'line') : row === caret) {
      attributes[row]!['data-label'] = untouched ? 'Écrivez ou collez les paroles. « / » ouvre le menu.' : 'Paroles, ou « / » pour une section'
    }
  })

  const decorations: Decoration[] = []
  state.doc.forEach((node, offset, row) => {
    if (Object.keys(attributes[row]!).length > 0) decorations.push(Decoration.node(offset, offset + node.nodeSize, attributes[row]!))
  })
  return DecorationSet.create(state.doc, decorations)
}

/** Copie en texte : le format des chants, relu tel quel par « Coller ». */
function sliceToText(slice: Slice): string {
  if (slice.content.childCount < 2) return slice.content.textBetween(0, slice.content.size)
  return writeRows(slice.content.content.map((node) => ({ kind: node.attrs.kind as DraftKind, text: node.textContent })))
}

export const SongBehaviour = Extension.create<{ handlers: () => CanvasHandlers }>({
  name: 'songBehaviour',
  priority: 1000,
  addOptions: () => ({ handlers: () => ({ onPaste: () => undefined, onMenuKey: () => false, outputs: [] }) }),

  addProseMirrorPlugins() {
    const { handlers } = this.options

    const paste = (view: EditorView, text: string): boolean => {
      const clean = text.replace(/\r\n?/g, '\n').replace(/^\n+|\s+$/g, '')
      if (!clean) return false
      if (!clean.includes('\n')) {
        view.dispatch(view.state.tr.insertText(clean).scrollIntoView())
        return true
      }
      const { index, kind } = caretRow(view.state)
      if (kind === 'translation') applyRows(view, fillTranslations(readDocument(view.state.doc).rows, index, clean.split('\n')), undefined, true)
      else handlers().onPaste(clean)
      return true
    }

    return [
      history(),
      new Plugin({
        // Répétitions et ordre de passage suivent le nom de leur section, dans la même étape d'annulation.
        appendTransaction(transactions, before, after) {
          if (before.doc.eq(after.doc) || transactions.some((tr) => tr.getMeta('history$'))) return null
          const followed = followRename(readDocument(before.doc).rows, readDocument(after.doc).rows, orderOf(after.doc))
          if (!followed) return null
          const tr = after.tr
          for (const row of [...followed.repeats].reverse()) {
            let start = 1
            for (let at = 0; at < row; at += 1) start += tr.doc.child(at).nodeSize
            tr.insertText(followed.name, start, start + tr.doc.child(row).content.size)
          }
          if (followed.order.join('\n') !== orderOf(after.doc).join('\n')) tr.setDocAttribute('order', followed.order)
          return tr.docChanged ? tr : null
        },
        props: {
          decorations: (state) => decorate(state, handlers().outputs),
          clipboardTextSerializer: sliceToText,
          handleTextInput: (view, _from, _to, text) => typeShortcut(view, text),
          handleKeyDown(view, event) {
            if (event.isComposing) return false
            if (handlers().onMenuKey(event)) {
              event.preventDefault()
              return true
            }
            const command = event.ctrlKey || event.metaKey
            if (event.key === 'Enter') {
              if (command) splitSlide(view)
              else pressEnter(view)
              return true
            }
            if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
              const unit = unitAt(readDocument(view.state.doc).sections, caretRow(view.state).index)
              if (unit) shiftUnit(view, unit, event.key === 'ArrowUp' ? -1 : 1)
              return true
            }
            if (event.key === 'Backspace' && !command && !event.altKey) return joinBackward(view)
            if (event.key === 'Delete' && !command && !event.altKey) return joinForward(view)
            return false
          },
          handlePaste(view, event) {
            const data = event.clipboardData
            // Copié depuis cette page : les rangées gardent leur genre et leur découpage.
            if (!data || data.getData('text/html').includes('data-row=')) return false
            return paste(view, data.getData('text/plain'))
          },
          handleDrop(view, event, _slice, moved) {
            const text = moved ? '' : (event.dataTransfer?.getData('text/plain') ?? '')
            const at = view.posAtCoords({ left: event.clientX, top: event.clientY })
            if (!text || !at) return false
            event.preventDefault()
            view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(at.pos))))
            return paste(view, text)
          },
        },
      }),
    ]
  },
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { history, undo } from '@tiptap/pm/history'
import { EditorState, TextSelection, type Transaction } from '@tiptap/pm/state'
import { readRows, writeRows } from '@verse-cast/shared'
import {
  applyRows,
  joinBackward,
  joinForward,
  openTranslation,
  orderOf,
  pressEnter,
  readDocument,
  shiftUnit,
  songDocument,
  songSchema,
  splitSlide,
  typeShortcut,
} from '../src/components/regie/song-canvas/canvas-model.js'

const schema = songSchema()

/** Éditeur sans écran. Le curseur est au « | » du texte. */
function open(marked: string, order: string[] = []) {
  const rows = readRows({ lyrics: marked, linesPerSlide: 0 })
  const at = rows.findIndex(({ text }) => text.includes('|'))
  const offset = rows[at]!.text.indexOf('|')
  rows[at]!.text = rows[at]!.text.replace('|', '')
  const doc = schema.nodeFromJSON(songDocument(rows, order))
  let start = 1
  for (let index = 0; index < at; index += 1) start += doc.child(index).nodeSize
  const view = {
    state: EditorState.create({ doc, plugins: [history()], selection: TextSelection.create(doc, start + offset) }),
    dispatch(tr: Transaction) {
      view.state = view.state.apply(tr)
    },
    type(text: string) {
      for (const letter of text) if (!typeShortcut(view, letter)) view.dispatch(view.state.tr.insertText(letter))
      return view
    },
    enter() {
      pressEnter(view)
      return view
    },
    undo: () => undo(view.state, view.dispatch),
    text: () => writeRows(readDocument(view.state.doc).rows),
    kinds: () => readDocument(view.state.doc).rows.map(({ kind, text }) => `${kind}:${text}`),
    row: () => view.state.selection.$from.index(0),
  }
  return view
}

test('on écrit un chant d’une traite, avec les mots-clés', () => {
  const view = open('|')
  view.type('[1]').enter().type('A').enter().type('B').enter().enter().type('C').enter().type('Refrain').enter().type('R').enter().enter().type('[#]').enter().type('D')
  assert.equal(view.text(), '[Couplet 1]\nA\nB\n\nC\n\n[Refrain]\nR\n\n[Couplet 2]\nD')
})

test('« Annuler » rend un mot-clé chanté, et il le reste à l’enregistrement', () => {
  const view = open('A\n\nx|')
  view.dispatch(view.state.tr.delete(view.state.selection.from - 1, view.state.selection.from))
  view.type('Pont').enter()
  assert.ok(view.kinds().includes('section:Pont'))
  view.undo()
  assert.ok(view.kinds().includes('line:Pont'))
  view.type('B')
  assert.equal(view.text(), 'A\n\n\\Pont\nB')
  assert.equal(writeRows(readRows({ lyrics: view.text(), linesPerSlide: 0 })), view.text())
})

test('Entrée garde la traduction avec le début de sa ligne', () => {
  assert.equal(open('Un deux|\n> a\nB').enter().type('N').text(), 'Un deux\n> a\nN\nB')
  assert.equal(open('Un |deux\n> a\nB').enter().text(), 'Un\n> a\ndeux\nB')
  assert.equal(open('A\n\n|B').enter().text(), 'A\n\nB')
  assert.equal(open('A\n|B').enter().text(), 'A\n\nB')
})

test('Entrée dans une traduction passe à la ligne chantée suivante', () => {
  const view = open('A|\nB\n\nC\n\n[Refrain]\nR')
  openTranslation(view)
  view.type('a').enter().type('b').enter().type('c').enter()
  assert.equal(view.text(), 'A\n> a\nB\n> b\n\nC\n> c\n\n[Refrain]\nR')
})

test('Ctrl+Entrée coupe la diapositive, Retour arrière la recolle', () => {
  const view = open('A\n> a\n|B\nC')
  splitSlide(view)
  assert.equal(view.text(), 'A\n> a\n\nB\nC')
  const end = open('A\n> a|')
  splitSlide(end)
  assert.equal(end.type('B').text(), 'A\n> a\n\nB')
  const middle = open('Un| deux')
  splitSlide(middle)
  assert.equal(middle.text(), 'Un\n\ndeux')
})

test('Retour arrière et Suppr ne soudent jamais un titre ou une traduction aux paroles', () => {
  const underTitle = open('[X]\n|A')
  assert.equal(joinBackward(underTitle), true)
  assert.equal(underTitle.text(), '[X]\nA')
  const underTranslation = open('A\n> a\n|B')
  assert.equal(joinBackward(underTranslation), true)
  assert.equal(underTranslation.text(), 'A\n> a\nB')
  const beforeTitle = open('A|').enter().type('[X]').enter().type('B')
  beforeTitle.dispatch(beforeTitle.state.tr.setSelection(TextSelection.create(beforeTitle.state.doc, 2)))
  assert.equal(joinForward(beforeTitle), true)
  assert.equal(beforeTitle.text(), 'A\n\n[X]\nB')
  assert.equal(joinBackward(open('A\n|B')), false)
  const title = open('A\n\n[|Pont]\nB')
  joinBackward(title)
  assert.deepEqual(title.kinds().filter((row) => row.startsWith('section')), [])
})

test('« > » et « // » suivis d’une espace changent le genre de la ligne', () => {
  assert.equal(open('A|').enter().type('> a').text(), 'A\n> a')
  assert.equal(open('A|').enter().type('// doux').text(), 'A\n// doux')
  assert.equal(open('A|').enter().enter().type('# Solo').enter().type('B').text(), 'A\n\n[Solo]\nB')
})

test('déplacer garde le curseur sur la diapositive et s’annule d’un coup', () => {
  const view = open('[X]\nA\n\nB|\n\n[Y]\nC')
  const before = view.text()
  shiftUnit(view, { kind: 'slide', section: 0, at: 1 }, 1)
  assert.equal(view.text(), '[X]\nA\n\n[Y]\nB\n\nC')
  assert.equal(readDocument(view.state.doc).rows[view.row()]!.text, 'B')
  view.undo()
  assert.equal(view.text(), before)
})

test('l’ordre de passage s’annule avec les paroles', () => {
  const view = open('A|', ['Refrain'])
  applyRows(view, { rows: [{ kind: 'line', text: 'B' }], focus: 0 }, ['Pont'])
  assert.deepEqual(orderOf(view.state.doc), ['Pont'])
  view.undo()
  assert.deepEqual([view.text(), orderOf(view.state.doc)], ['A', ['Refrain']])
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseReference } from '../src/reference-parser.js'

const target = (bookOrder: number, chapter: number, verseStart: number, verseEnd = verseStart) => ({
  bookOrder,
  chapter,
  verseStart,
  verseEnd,
})

test('une référence est reconnue en français, en anglais et en créole', () => {
  for (const input of ['Jean 3:16', 'John 3:16', 'Jan 3:16']) {
    assert.deepEqual(parseReference(input), target(43, 3, 16), input)
  }
})

test('les accents, la casse et les espaces ne comptent pas', () => {
  assert.deepEqual(parseReference('  genese 1 : 1 '), target(1, 1, 1))
  assert.deepEqual(parseReference('GENÈSE 1:1'), target(1, 1, 1))
})

test('une plage de versets garde son début et sa fin', () => {
  assert.deepEqual(parseReference('Jean 3:16-18'), target(43, 3, 16, 18))
})

test('les références impossibles sont refusées', () => {
  for (const input of ['', 'Jean', 'Jean 3', 'Jean 99:1', 'Jean 3:18-16', 'Inconnu 1:1', 'Jean 0:1']) {
    assert.equal(parseReference(input), null, input)
  }
})

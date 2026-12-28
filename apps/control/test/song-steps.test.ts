import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Song, VersePayload } from '@verse-cast/shared'
import { activeLines } from '../src/hooks/useStepHighlight.js'
import { songToSlides } from '../src/lib/verse-utils.js'

const song = { id: 'x', title: 'Essai', lyrics: '[Couplet]\nA\nB\nC\nD\nE\nF\n\n[Refrain]\nR', arrangement: [], linesPerSlide: 0 } as unknown as Song

test('une carte montre l’écran de la sortie suivie et les lignes de son étape', () => {
  const slides = songToSlides(song, [2, 4], 4)
  assert.deepEqual(
    slides.map(({ text, screen }) => [text, screen?.text, screen?.step.line, screen?.step.count]),
    [['A\nB', 'A\nB\nC\nD', 0, 2], ['C\nD', 'A\nB\nC\nD', 2, 2], ['E\nF', undefined, undefined, undefined], ['R', undefined, undefined, undefined]],
  )
  assert.equal(new Set(slides.map(({ screenId }) => screenId)).size, 3)
  assert.ok(songToSlides(song, [2, 4], 2).every(({ screen }) => !screen))
  // Sans nombre imposé, la sortie montre le couplet entier.
  assert.equal(songToSlides(song, [null, 2], null)[2]!.screen!.step.line, 4)
})

test('les lignes en cours se repèrent dans les deux langues, si elles se répondent', () => {
  const verse = (text: string, step?: object) => ({ text, song: { id: 'x', slide: 0, label: '', step } }) as unknown as VersePayload
  const step = { line: 1, count: 1 }
  assert.deepEqual(activeLines({ mode: 'verse', verses: [verse('Un\nDeux', step), verse('Yon\nDe', step)] }).map(({ text, from, to }) => text.slice(from, to)), ['Deux', 'De'])
  assert.equal(activeLines({ mode: 'verse', verses: [verse('Un\nDeux', step), verse('Yon', step)] }).length, 1)
  assert.deepEqual(activeLines({ mode: 'verse', verses: [verse('Un\nDeux')] }), [])
  assert.deepEqual(activeLines({ mode: 'black', verses: [verse('Un\nDeux', step)] }), [])
})

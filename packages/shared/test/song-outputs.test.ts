import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readRows, reviewSlide, screenRows, summarizeCuts, writeRows } from '../src/song-draft.js'
import { cutSong } from '../src/song-lyrics.js'
import { outputsCuttingAt, screenCount, songLinesDrift, type SongOutput } from '../src/song-outputs.js'

const output = (id: string, lines: number | null, isPublic = true): SongOutput => ({ id, name: id, lines, isPublic })
const lyrics = Array.from({ length: 8 }, (_, index) => `L${index + 1}`).join('\n')

test('les repères de l’éditeur sont ceux du vrai découpage', () => {
  for (const [a, b] of [[4, 2], [4, 3], [6, 2], [null, 2]] as const) {
    const outputs = [output('Salle', a), output('OBS', b)]
    const real = cutSong({ lyrics, arrangement: [], linesPerSlide: 0 }, [a, b]).map(({ passage }) => passage.from)
    const shown = [0, 1, 2, 3, 4, 5, 6, 7].filter((line) => line === 0 || outputsCuttingAt(line, outputs).length > 0)
    assert.deepEqual(shown, real)
  }
  assert.deepEqual([screenCount(8, output('x', 3)), screenCount(8, output('x', null))], [3, 1])
})

test('deux nombres qui ne se divisent pas se décalent', () => {
  const drift = songLinesDrift([output('Salle', 4), output('OBS', 3)], 'Salle')!
  assert.deepEqual([drift.others.map(({ name }) => name), drift.suggestions], [['OBS'], [3, 6]])
  assert.equal(songLinesDrift([output('Salle', 4), output('OBS', 2)], 'Salle'), null)
  assert.equal(songLinesDrift([output('Salle', null), output('OBS', 3)], 'Salle'), null)
  assert.equal(songLinesDrift([output('Salle', null), output('OBS', 3)], 'OBS'), null)
  assert.deepEqual(songLinesDrift([output('a', 5), output('b', 4), output('c', 3)], 'a')!.suggestions, [12])
})

test('l’aperçu suit le curseur et montre l’écran de la sortie', () => {
  const rows = readRows({ lyrics: 'A\n> a\nB\n> b\nC', linesPerSlide: 0 })
  assert.equal(writeRows(screenRows(rows, 2, 3)), 'A\n> a\nB\n> b')
  assert.equal(writeRows(screenRows(rows, 2, 4)), 'C')
  assert.equal(writeRows(screenRows(rows, 1, 99)), 'C')
  assert.equal(screenRows(rows, null, 0), rows)
})

test('l’avertissement de taille tient compte du découpage des sorties', () => {
  const rows = readRows({ lyrics, linesPerSlide: 0 })
  assert.match(reviewSlide(rows)!, /^8 lignes : /)
  assert.match(reviewSlide(rows, [output('Salle', null), output('OBS', 2)])!, /8 lignes d’un coup sur Salle/)
  assert.match(reviewSlide(rows, [output('Salle', null), output('OBS', 6)])!, /^8 lignes : /)
  assert.equal(reviewSlide(rows, [output('Salle', 4), output('OBS', 2)]), null)
  assert.equal(reviewSlide(rows, [output('Salle', 4), output('Scène', null, false)]), null)
  assert.equal(summarizeCuts(rows, [output('Salle', 4), output('OBS', 2)]), 'Salle en 2 fois, OBS en 4 fois.')
  assert.equal(summarizeCuts(rows, [output('Salle', 4), output('OBS', 4)]), 'Toutes les sorties en 2 fois.')
  assert.equal(summarizeCuts(rows, [output('Salle', null)]), null)
})

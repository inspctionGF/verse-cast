import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  fillTranslations,
  followRename,
  freeSectionName,
  insertRows,
  moveSection,
  moveSlide,
  outlineRows,
  readRows,
  removeSection,
  removeSlide,
  repeatSection,
  reviewDraft,
  reviewSlide,
  shiftSlide,
  startSection,
  typedHeading,
  writeRows,
} from '../src/song-draft.js'
import { buildSongSlides } from '../src/song-lyrics.js'

const open = (lyrics: string, linesPerSlide = 0) => readRows({ lyrics, linesPerSlide })
const play = (lyrics: string, linesPerSlide = 0) => buildSongSlides({ lyrics, arrangement: [], linesPerSlide })
const SONG = '[Couplet 1]\nA\n> a\nB\n> b\n\nC\n// Doucement\n\n[Refrain]\nR\n\n[Refrain]'
const PLAN = '[X]\nA\n\nB\n\n[Y]\nC'

test('ouvrir et enregistrer sans rien changer laisse le chant identique', () => {
  for (const lyrics of [SONG, 'A\nB\n> b\nC', '\\Refrain\n\\[Amen]\n\\> Oui', 'A\n// note\n> a\n> bis\n\nB', '[Pont]\nA\n\n[Final]']) {
    const saved = writeRows(open(lyrics))
    assert.equal(writeRows(open(saved)), saved)
    assert.deepEqual(play(saved), play(lyrics))
  }
  assert.equal(writeRows(open(SONG)), SONG)
  assert.equal(writeRows(open('\\Refrain\n\\[Amen]\n\\> Oui')), '\\Refrain\n\\[Amen]\n\\> Oui')
  assert.equal(writeRows(open('')), '')
})

test('le découpage automatique donne les mêmes diapositives une fois enregistré', () => {
  const lyrics = [1, 2, 3, 4, 5, 6].map((n) => `f${n}\n> h${n}`).join('\n')
  assert.deepEqual(play(writeRows(open(lyrics, 4))), play(lyrics, 4))
})

test('une traduction sans paroles au-dessus devient le texte à montrer', () => {
  assert.equal(writeRows([{ kind: 'translation', text: 'a' }, { kind: 'line', text: 'B' }]), 'a\nB')
  assert.equal(writeRows([{ kind: 'section', text: 'Couplet 1' }, { kind: 'line', text: '' }]), '')
})

test('une diapositive déplacée traverse les sections', () => {
  const rows = open(PLAN)
  const [b, c] = [{ section: 0, at: 1 }, { section: 1, at: 0 }]
  assert.equal(writeRows(shiftSlide(rows, b, -1)!.rows), '[X]\nB\n\nA\n\n[Y]\nC')
  assert.equal(writeRows(shiftSlide(rows, b, 1)!.rows), '[X]\nA\n\n[Y]\nB\n\nC')
  assert.equal(writeRows(shiftSlide(rows, c, -1)!.rows), '[X]\nA\n\nB\n\nC')
  assert.equal(shiftSlide(rows, { section: 0, at: 0 }, -1), null)
  const moved = moveSlide(rows, { section: 0, at: 0 }, { section: 1, at: 1 })!
  assert.equal(writeRows(moved.rows), '[X]\nB\n\n[Y]\nC\n\nA')
  assert.equal(moved.rows[moved.focus]!.text, 'A')
  assert.equal(moveSlide(rows, b, { section: 0, at: 2 }), null)
})

test('sections : déplacer, commencer à une diapositive, répéter, supprimer', () => {
  const rows = open(PLAN)
  assert.equal(writeRows(moveSection(rows, 1, 0)!.rows), '[Y]\nC\n\n[X]\nA\n\nB')
  assert.equal(writeRows(moveSection(rows, 0, 2)!.rows), '[Y]\nC\n\n[X]\nA\n\nB')
  assert.equal(moveSection(open('A\n\n[Y]\nC'), 1, 0), null)
  assert.equal(writeRows(startSection(rows, { section: 0, at: 1 }, 'Pont').rows), '[X]\nA\n\n[Pont]\nB\n\n[Y]\nC')
  assert.equal(writeRows(startSection(rows, { section: 0, at: 0 }, 'Pont').rows), '[Pont]\nA\n\nB\n\n[Y]\nC')
  assert.equal(writeRows(repeatSection(rows, 'X').rows), `${PLAN}\n\n[X]`)
  assert.equal(writeRows(removeSlide(rows, { section: 1, at: 0 }).rows), '[X]\nA\n\nB')
  assert.equal(writeRows(removeSection(rows, 0).rows), '[Y]\nC')
})

test('coller : sur une page vide, au curseur, ou après la section', () => {
  const at = (rows: ReturnType<typeof open>, text: string) => rows.findIndex((item) => item.text === text)
  assert.equal(writeRows(insertRows(open('[Couplet 1]'), 0, open('A\n\nB')).rows), '[Couplet 1]\nA\n\nB')
  assert.equal(writeRows(insertRows(open('[Couplet 1]'), 0, open('[Refrain]\nR')).rows), '[Refrain]\nR')
  const song = open('[X]\nA\n> a\nB\n\n[Y]\nC')
  assert.equal(writeRows(insertRows(song, at(song, 'A'), open('N')).rows), '[X]\nA\n> a\nN\nB\n\n[Y]\nC')
  assert.equal(writeRows(insertRows(song, at(song, 'A'), open('[Z]\nN')).rows), '[X]\nA\n> a\nB\n\n[Z]\nN\n\n[Y]\nC')
})

test('une traduction collée se répartit sous les paroles, à travers les diapositives', () => {
  const rows = open('A\n> vieux\nB\n\nC')
  assert.equal(writeRows(fillTranslations(rows, 1, ['a', '', 'b', 'c', 'd']).rows), 'A\n> a\nB\n> b\n\nC\n> c\n> d')
  assert.equal(writeRows(fillTranslations(rows, 2, ['b']).rows), 'A\n> vieux\nB\n> b\n\nC')
})

test('renommer une section suit ses répétitions et l’ordre de passage', () => {
  const before = open(SONG)
  const refrain = before.findIndex((item) => item.text === 'Refrain')
  const rename = (text: string) => before.map((item, index) => (index === refrain ? { ...item, text } : item))
  const followed = followRename(before, rename('Chœur'), ['refrain', 'Couplet 1'])!
  assert.deepEqual(followed.order, ['Chœur', 'Couplet 1'])
  assert.deepEqual(followed.repeats, [before.length - 1])
  assert.equal(followRename(before, before, []), null)
})

test('titres au clavier : mots-clés, crochets et raccourcis', () => {
  const names = ['Couplet 1', 'Refrain']
  const typed = ['Couplet 2', '[Solo]', '[3]', '[#]', '[r]', '[PR]', 'Pont :', 'Un pont', 'R'].map((line) => typedHeading(line, names))
  assert.deepEqual(typed, ['Couplet 2', 'Solo', 'Couplet 3', 'Couplet 2', 'Refrain', 'Pré-refrain', 'Pont', null, null])
  assert.deepEqual(['Couplet', 'Refrain', 'Pont'].map((base) => freeSectionName(names, base)), ['Couplet 2', 'Refrain 2', 'Pont'])
})

test('la vérification signale ce que la salle verrait mal', () => {
  assert.equal(reviewSlide(open('A\nB')), null)
  assert.match(reviewSlide(open('1\n2\n3\n4\n5'))!, /5 lignes/)
  assert.match(reviewSlide(open('A\n> a\nB'))!, /traduction/)
  assert.deepEqual(reviewDraft(open(SONG), ['refrain']), [])
  assert.equal(reviewDraft(open('A\n\n[Pont]'), ['Final']).length, 2)
  assert.deepEqual(outlineRows(open(PLAN)).map(({ slides }) => slides.length), [2, 1])
})

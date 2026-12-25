import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cutAtBlankLines,
  cutAtCaret,
  freeSectionName,
  joinWithPrevious,
  readDraft,
  renameSection,
  replaceSlide,
  reviewDraft,
  reviewSlide,
  sectionFrom,
  shiftSection,
  shiftSlide,
  writeDraft,
} from '../src/song-draft.js'
import { buildSongSlides } from '../src/song-lyrics.js'

const open = (lyrics: string, linesPerSlide = 0) => readDraft({ lyrics, linesPerSlide })
const slide = (draft: ReturnType<typeof open>, start: string) =>
  draft.flatMap((section) => section.slides).find((item) => item.lyrics.startsWith(start))!
const play = (lyrics: string, linesPerSlide = 0) => buildSongSlides({ lyrics, arrangement: [], linesPerSlide })

const SONG = '[Couplet 1]\nA\n> a\nB\n> b\n\nC\n// Doucement\n\n[Refrain]\nR\n\n[Refrain]'

test('ouvrir et enregistrer sans rien changer laisse le chant identique', () => {
  assert.equal(writeDraft(open(SONG)), SONG)
})

test('la traduction reste en face de sa ligne, même s’il en manque', () => {
  const lyrics = 'A\nB\n> b\nC'
  assert.equal(slide(open(lyrics), 'A').translation, '\nb')
  assert.equal(writeDraft(open(lyrics)), lyrics)
})

test('les caractères spéciaux des paroles sont protégés', () => {
  const lyrics = '\\Refrain\n\\[Amen]\n\\> Oui'
  assert.equal(slide(open(lyrics), 'Refrain').lyrics, 'Refrain\n[Amen]\n> Oui')
  assert.equal(writeDraft(open(lyrics)), lyrics)
})

test('le découpage automatique donne les mêmes diapositives une fois enregistré', () => {
  const lyrics = [1, 2, 3, 4, 5, 6].map((n) => `f${n}\n> h${n}`).join('\n')
  assert.deepEqual(play(writeDraft(open(lyrics, 4))), play(lyrics, 4))
})

test('une ligne vide coupe la diapositive et répartit la traduction', () => {
  const [first, second, ...rest] = cutAtBlankLines({ id: 'x', lyrics: 'A\nB\n\nC', translation: 'a\nb\nc', notes: 'n' })
  assert.deepEqual([first!.id, first!.lyrics, first!.translation], ['x', 'A\nB', 'a\nb'])
  assert.deepEqual([second!.lyrics, second!.translation, rest.length], ['C', 'c', 0])
  assert.deepEqual(cutAtBlankLines({ ...first!, lyrics: 'A\n\n' }).map((item) => item.lyrics), ['A', ''])
})

test('couper au curseur puis réunir revient au point de départ', () => {
  const draft = open('A\n> a\nB\n> b')
  const cut = replaceSlide(draft, slide(draft, 'A').id, (item) => cutAtCaret(item, 2))
  assert.equal(writeDraft(cut), 'A\n> a\n\nB\n> b')
  const joined = joinWithPrevious(cut, slide(cut, 'B').id)!
  assert.equal(writeDraft(joined.sections), 'A\n> a\nB\n> b')
  assert.equal(joined.caret, 2)
  assert.equal(joinWithPrevious(draft, slide(draft, 'A').id), null)
})

test('réunir garde la traduction du bas en face de ses paroles', () => {
  const draft = open('A\nB\n\nC\n> c')
  assert.equal(writeDraft(joinWithPrevious(draft, slide(draft, 'C').id)!.sections), 'A\nB\nC\n> c')
})

test('une diapositive déplacée traverse les sections', () => {
  const draft = open('[X]\nA\n\nB\n\n[Y]\nC')
  const id = slide(draft, 'B').id
  assert.equal(writeDraft(shiftSlide(draft, id, -1)), '[X]\nB\n\nA\n\n[Y]\nC')
  assert.equal(writeDraft(shiftSlide(draft, id, 1)), '[X]\nA\n\n[Y]\nB\n\nC')
  assert.equal(writeDraft(shiftSlide(draft, slide(draft, 'C').id, -1)), '[X]\nA\n\nB\n\nC')
  assert.equal(shiftSlide(draft, slide(draft, 'A').id, -1), draft)
})

test('sections : déplacer, commencer à une diapositive, nommer', () => {
  const draft = open('[Couplet 1]\nA\n\nB\n\n[Refrain]\nR')
  assert.equal(writeDraft(shiftSection(draft, draft[1]!.id, -1)), '[Refrain]\nR\n\n[Couplet 1]\nA\n\nB')
  assert.equal(writeDraft(sectionFrom(draft, slide(draft, 'B').id, 'Pont')), '[Couplet 1]\nA\n\n[Pont]\nB\n\n[Refrain]\nR')
  assert.deepEqual(['Couplet', 'Refrain', 'Pont'].map((base) => freeSectionName(draft, base)), ['Couplet 2', 'Refrain 1', 'Pont'])
})

test('renommer une section suit ses rappels et l’ordre de passage', () => {
  const draft = open(SONG)
  const next = renameSection(draft, ['refrain', 'Couplet 1'], draft[1]!.id, 'Chœur')
  assert.deepEqual(next.sections.map((section) => section.name), ['Couplet 1', 'Chœur', 'Chœur'])
  assert.deepEqual(next.order, ['Chœur', 'Couplet 1'])
})

test('la vérification signale ce que la salle verrait mal', () => {
  assert.equal(reviewSlide(slide(open('A\nB'), 'A')), null)
  assert.match(reviewSlide(slide(open('1\n2\n3\n4\n5'), '1'))!, /5 lignes/)
  assert.match(reviewSlide(slide(open('A\n> a\nB'), 'A'))!, /traduction/)
  assert.deepEqual(reviewDraft(open(SONG), ['refrain']), [])
  assert.equal(reviewDraft(open('[Pont]'), ['Final']).length, 2)
})

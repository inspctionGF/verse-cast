import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSongFile } from '../src/song-import.js'
import { buildSongSlides } from '../src/song-lyrics.js'

const slides = (lyrics: string, options: { arrangement?: string[]; linesPerSlide?: number } = {}) =>
  buildSongSlides({ lyrics, arrangement: [], linesPerSlide: 4, ...options })

test('les lignes vides séparent les diapositives et les crochets nomment les sections', () => {
  assert.deepEqual(slides('[Couplet 1]\r\nLigne A\r\nLigne B\r\n\r\nLigne C\r\n\r\n[Refrain]\r\nGloire'), [
    { label: 'Couplet 1 (1/2)', text: 'Ligne A\nLigne B' },
    { label: 'Couplet 1 (2/2)', text: 'Ligne C' },
    { label: 'Refrain', text: 'Gloire' },
  ])
})

test('des paroles collées sans crochets sont structurées, en français, anglais et créole', () => {
  const labels = slides('Couplet 1 :\na\n\nRefrain\nb\n\nChorus 2\nc\n\nKouplè 2\nd\n\nPré-refrain\ne').map(
    (slide) => slide.label,
  )
  assert.deepEqual(labels, ['Couplet 1', 'Refrain', 'Chorus 2', 'Kouplè 2', 'Pré-refrain'])
})

test('une parole qui contient un nom de section reste une parole', () => {
  assert.equal(slides('Refrain de mon cœur\nPont vers le ciel')[0]?.text, 'Refrain de mon cœur\nPont vers le ciel')
})

test('un titre de section répété sans paroles rejoue la section', () => {
  assert.deepEqual(
    slides('[Refrain]\nGloire\n\n[Couplet 1]\nA\n\n[refrain]').map((slide) => slide.text),
    ['Gloire', 'A', 'Gloire'],
  )
})

test("l'ordre de passage remplace l'ordre d'écriture et ignore les sections inconnues", () => {
  const song = { lyrics: '[Couplet 1]\nA\n\n[Refrain]\nB', arrangement: ['Refrain', 'couplet 1', 'Refrain', 'Pont'] }
  assert.deepEqual(
    slides(song.lyrics, song).map((slide) => slide.text),
    ['B', 'A', 'B'],
  )
})

test('un bloc long est réparti sans séparer une ligne de sa traduction', () => {
  const lyrics = ['1', '2', '3', '4', '5', '6'].map((n) => `fr${n}\n> ht${n}`).join('\n')
  assert.deepEqual(slides(lyrics), [
    { label: 'Paroles (1/2)', text: 'fr1\nfr2\nfr3', translation: 'ht1\nht2\nht3' },
    { label: 'Paroles (2/2)', text: 'fr4\nfr5\nfr6', translation: 'ht4\nht5\nht6' },
  ])
  assert.equal(slides(lyrics, { linesPerSlide: 0 }).length, 1)
})

test('un nombre de lignes imposé par une sortie se remplit dans l’ordre, celui du chant reste équilibré', () => {
  const song = { lyrics: 'a\nb\nc\nd\ne\nf', arrangement: [], linesPerSlide: 4 }
  const sizes = (limits: Array<number | null>) => buildSongSlides(song, limits).map(({ text }) => text.split('\n').length)
  assert.deepEqual(sizes([null]), [3, 3])
  assert.deepEqual(sizes([4]), [4, 2])
  assert.deepEqual(sizes([0]), [6])
})

test('les notes sont masquées et la barre oblique inversée protège un caractère spécial', () => {
  assert.equal(slides('// Tenir l’accord\n\\[Amen]\n\\> Oui')[0]?.text, '[Amen]\n> Oui')
})

test('un fichier texte prend son titre dans le nom du fichier', () => {
  const song = parseSongFile('À_toi_la_gloire.txt', '\uFEFFÀ toi la gloire\r\nÔ Ressuscité')
  assert.equal(song.title, 'À toi la gloire')
  assert.equal(song.lyrics, 'À toi la gloire\nÔ Ressuscité')
})

test('un fichier .ldsong garde ses informations, son ordre et ses diapositives', () => {
  const song = parseSongFile(
    'x.ldsong',
    [
      '#LDSONG 1',
      '# Title: Grâce',
      '# Author: A, B',
      '# CCLI Song Number: 123',
      '# Arrangement: Refrain, Couplet',
      '',
      '[Couplet]',
      'Refrain',
      'bis',
      '',
      '[Refrain]',
      'R',
      '> T',
      '',
    ].join('\n'),
  )
  assert.deepEqual([song.title, song.author, song.ccli], ['Grâce', 'A, B', '123'])
  assert.deepEqual(buildSongSlides(song), [
    { label: 'Refrain', text: 'R', translation: 'T' },
    { label: 'Couplet', text: 'Refrain\nbis' },
  ])
  assert.throws(() => parseSongFile('x.ldsong', '#LDSONG 2\n'), /version plus récente/)
})

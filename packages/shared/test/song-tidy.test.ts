import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSongFile } from '../src/song-import.js'
import { readLrc, readRtf, tidyLyrics } from '../src/song-tidy.js'

test('un texte simple ressort inchangé', () => {
  for (const text of ['Grand Dieu\nSaint\n\nGloire', '10 000 raisons de bénir\n1 seul nom', 'La La La\nSi La']) {
    assert.deepEqual(tidyLyrics(text), { lyrics: text, details: {}, notes: [] })
  }
})

test('un recueil numéroté avec rappels du refrain est structuré', () => {
  const { lyrics, notes } = tidyLyrics(
    '1. Grand Dieu\nSaint (Refrain)\n\nRefrain\nGloire\n\n2. Seigneur\nRoi [au refrain]\n\n3 Amen',
  )
  assert.equal(
    lyrics,
    '[Couplet 1]\nGrand Dieu\nSaint\n\n[Refrain]\n\nRefrain\nGloire\n\n[Couplet 2]\nSeigneur\nRoi\n\n[Refrain]\n\n[Couplet 3]\nAmen',
  )
  assert.deepEqual(notes, ['strophes numérotées', 'rappels du refrain'])
})

test('les strophes sans numéro sont nommées autour des rappels', () => {
  assert.equal(
    tidyLyrics('A\nB R/\n\nC\n\nD (refrain)').lyrics,
    '[Couplet 1]\nA\nB\n\n[Refrain]\n\n[Couplet 2]\nC\n\nD\n\n[Refrain]',
  )
})

test('les accords anglais et français sont retirés', () => {
  assert.equal(tidyLyrics('G  C/G  D7\nGrâce infinie\nEm   D\nDe Dieu').lyrics, 'Grâce infinie\nDe Dieu')
  assert.equal(tidyLyrics('Do  Sol7  Lam\nGrâce infinie').lyrics, 'Grâce infinie')
})

test('les crédits deviennent des informations du chant', () => {
  const { lyrics, details } = tidyLyrics(
    'Titre : Grâce\nParoles et musique : John Newton\nChantez\n\nCCLI # 22025\n© 1990 Exemple\nCCLI License # 999',
  )
  assert.equal(lyrics, 'Chantez')
  assert.deepEqual(details, { title: 'Grâce', author: 'John Newton', ccli: '22025', copyright: '1990 Exemple' })
})

test('RTF : accents, strophes et groupes masqués', () => {
  const rtf = String.raw`{\rtf1\ansi{\fonttbl{\f0 Arial;}}{\*\generator X;}\uc1 \'c0 toi\par \'f4 Ressuscit\'e9\par\par p\u232?p la \{oui\} l\'92ange\par}`
  assert.equal(readRtf(rtf), 'À toi\nô Ressuscité\n\npèp la {oui} l’ange')
  assert.equal(parseSongFile('Gloire.rtf', rtf).title, 'Gloire')
})

test('LRC : ordre chanté, minutage à part', () => {
  const lrc = '[ti:Gloire]\n[ar:Budry]\n[00:05.00][00:20.00]Refrain chanté\n[00:01.50]Début <00:02.00>doux\n[00:10.00]Suite'
  const { timings, ...read } = readLrc(lrc)
  assert.deepEqual(timings.map((timing) => timing.at), [1.5, 5, 10, 20])
  assert.deepEqual(read, {
    text: 'Début doux\nRefrain chanté\nSuite\nRefrain chanté',
    details: { title: 'Gloire', author: 'Budry' },
  })
  assert.equal(parseSongFile('x.lrc', lrc).title, 'Gloire')
})

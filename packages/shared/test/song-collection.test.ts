import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildSongPrompt, parseSongCollection, SONG_TEXT_TEMPLATE, songJsonTemplate } from '../src/song-collection.js'
import { parseSongFile } from '../src/song-import.js'
import { buildSongSlides } from '../src/song-lyrics.js'

const one = (song: object) => parseSongCollection({ chants: [song] })!.songs[0]!

test('le modèle JSON s’importe tel quel, avec reprises, diapositives et traduction', () => {
  const { songbook, songs, skipped } = parseSongCollection(JSON.parse(songJsonTemplate('Mon recueil')))!
  assert.equal(songbook?.name, 'Mon recueil')
  assert.deepEqual(skipped, [])
  const slides = buildSongSlides(songs[0]!)
  assert.deepEqual(
    slides.map((slide) => slide.label),
    ['Couplet 1 (1/2)', 'Couplet 1 (2/2)', 'Refrain', 'Couplet 2', 'Refrain'],
  )
  assert.equal(slides[2]!.translation, 'Traduction de la première ligne\nTraduction de la deuxième ligne')
})

test('le modèle texte s’importe tel quel', () => {
  const song = parseSongFile('modele-chant.txt', `\uFEFF${SONG_TEXT_TEMPLATE}`)
  assert.deepEqual([song.title, song.author, song.copyright], ['Titre du chant', 'Nom de l’auteur', 'Nom de l’éditeur'])
  assert.deepEqual(
    buildSongSlides(song).map((slide) => slide.label),
    ['Couplet 1', 'Refrain', 'Couplet 2', 'Refrain'],
  )
})

test('le prompt impose le recueil demandé', () => {
  assert.match(buildSongPrompt(' Chants "de" joie '), /vaut toujours "Chants \\"de\\" joie"/)
  assert.match(buildSongPrompt(), /retire le champ « recueil »/)
})

test('les paroles qui ressemblent à une syntaxe restent des paroles', () => {
  const song = one({ titre: 'A', sections: [{ nom: 'Couplet 1', paroles: ['Refrain', '[Amen]', '> Oui', '// Non'] }] })
  assert.equal(buildSongSlides(song)[0]!.text, 'Refrain\n[Amen]\n> Oui\n// Non')
})

test('une section répétée est rejouée, une section homonyme différente est gardée', () => {
  const song = one({
    titre: 'A',
    sections: [
      { nom: 'Refrain', paroles: 'R' },
      { nom: 'Couplet', paroles: 'C1' },
      { nom: 'refrain', paroles: 'R' },
      { nom: 'Couplet', paroles: 'C2' },
      { nom: 'Refrain' },
    ],
  })
  assert.deepEqual(
    buildSongSlides(song).map((slide) => slide.text),
    ['R', 'C1', 'R', 'C2', 'R'],
  )
})

test('un chant fautif est écarté avec sa raison, sans bloquer les autres', () => {
  const good = { titre: 'Bon', sections: [{ nom: 'Couplet 1', paroles: ['A'] }] }
  const result = parseSongCollection({ chants: [good, { ...good, titre: 'Mauvais', ordre: ['Pont'] }, { sections: [] }] })!
  assert.equal(result.songs.length, 1)
  assert.deepEqual(result.skipped, [
    { title: 'Mauvais', error: '« ordre » cite « Pont », absent des sections.' },
    { title: 'Chant 3', error: 'Le champ « titre » manque.' },
  ])
  assert.throws(() => parseSongCollection({ chants: [{}] }), /Aucun chant lisible/)
  assert.throws(() => parseSongCollection({ version: 2, chants: [good] }), /version plus récente/)
  assert.equal(parseSongCollection({ Songs: [] }), null)
})

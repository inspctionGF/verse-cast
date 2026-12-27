import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describeBible, describeNdi, describeOutputs, describeSongs } from '../src/splash-status.js'

const codes = (...list: string[]) => list.map((code) => ({ code }))

test('les phrases du démarrage disent ce qui a été trouvé', () => {
  assert.equal(describeBible(codes('LSG')), '1 traduction : LSG')
  assert.equal(describeBible(codes('LSG', 'KJV', 'KWK', 'TOB')), '4 traductions : LSG, KJV, KWK…')
  assert.equal(describeSongs({ songbooks: [1, 2], unfiled: 1 }), '2 recueils, 1 chant sans recueil')
  assert.equal(describeSongs({ songbooks: [], unfiled: 12 }), '12 chants')
  assert.equal(describeNdi({ installed: true, moduleVersion: '1.2.0' }, true), 'Module NDI 1.2.0 activé')
  assert.equal(describeOutputs([{ enabled: true }, { enabled: false }], 3), '1 sortie en service, 3 écrans détectés')
})

test('une étape sans résultat le dit au lieu d’annoncer un succès', () => {
  assert.equal(describeBible(null), 'Base biblique injoignable')
  assert.equal(describeBible([]), 'Aucune traduction installée')
  assert.equal(describeSongs(null), 'Bibliothèque de chants injoignable')
  assert.equal(describeSongs({ songbooks: [], unfiled: 0 }), 'Aucun chant enregistré')
  assert.equal(describeNdi({ installed: false, moduleVersion: null }, false), 'Module NDI absent')
  assert.equal(describeOutputs(null, 1), 'Sorties injoignables')
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canvasFromTheme, createCanvasElement, createTemplateCanvas, DEFAULT_THEME } from '@verse-cast/shared'
import { isPageSized, placeDecor, templateFileName, templateFrames } from '../src/components/design/decor.ts'

const design = createTemplateCanvas('classique')

test('un décor se pose pleine page, verrouillé, derrière les textes', () => {
  const [decor, ...rest] = placeDecor(design.elements, '/uploads/a.png', false)
  assert.deepEqual([decor!.x, decor!.y, decor!.width, decor!.height, decor!.locked, decor!.when], [0, 0, 1920, 1080, true, 'always'])
  assert.deepEqual(rest, design.elements)
})

test('un décor passe au-dessus du fond d’un thème classique, et sous son texte', () => {
  const { elements } = canvasFromTheme({ ...DEFAULT_THEME, backgroundVariants: undefined, backgroundImage: '/fonds/nuit.webp' })
  assert.equal(elements[0]!.name, 'Image de fond')
  assert.deepEqual(placeDecor(elements, '/uploads/a.png', false).slice(0, 2).map((element) => element.name), ['Image de fond', 'Décor'])
})

test('réimporter un décor le remplace et garde ses réglages', () => {
  const first = placeDecor(design.elements, '/uploads/a.png', false).map((element, index) => (index === 0 ? { ...element, opacity: 0.5 } : element))
  const second = placeDecor(first, '/uploads/b.png', false)
  assert.equal(second.length, first.length)
  assert.equal(second[0]!.opacity, 0.5)
  assert.deepEqual(second[0]!.fill, { type: 'image', url: '/uploads/b.png', fit: 'cover', opacity: 1 })
})

test('sur une sortie transparente, le décor attend un texte', () => {
  assert.equal(placeDecor([], '/uploads/a.png', true)[0]!.when, 'content')
})

test('le gabarit distingue une et deux langues sans répéter les cadres communs', () => {
  const frames = templateFrames(design, DEFAULT_THEME, 'verse')
  const names = (language: string) => frames.filter((frame) => frame.language === language).map((frame) => frame.element.name)
  assert.deepEqual(names('single'), ['Texte'])
  assert.deepEqual(names('dual'), ['Texte, langue 1', 'Texte, langue 2'])
  assert.ok(names('both').includes('Référence'))
})

test('le gabarit ignore les objets masqués et les formes', () => {
  const elements = [createCanvasElement({ name: 'Forme' }), ...design.elements.map((element) => ({ ...element, visible: element.name === 'Texte' }))]
  assert.deepEqual(templateFrames({ ...design, elements }, DEFAULT_THEME, 'verse').map((frame) => frame.element.name), ['Texte'])
})

test('formats et noms de fichier', () => {
  const sized = (width: number, height: number) => isPageSized({ width, height })
  assert.deepEqual([sized(1920, 1080), sized(3840, 2160), sized(1280, 720), sized(1920, 1081)], [true, true, false, false])
  assert.equal(templateFileName('zones', 'Lumière d’été', 'song'), 'gabarit-zones-lumiere-d-ete-chants.png')
})

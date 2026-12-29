import assert from 'node:assert/strict'
import { test } from 'node:test'
import { copyLayout, hasEmptyLayout, layoutElements, matchElements, splitLayouts, withLayout } from '../src/canvas-layouts.js'
import {
  buildCanvasValues,
  CANVAS_LAYOUTS,
  CANVAS_TEMPLATES,
  canvasFromTheme,
  createCanvasElement,
  createCanvasText,
  createTemplateCanvas,
  isElementShown,
  textWeight,
  type CanvasDesign,
  type CanvasLayout,
} from '../src/canvas.js'
import { DEFAULT_THEME } from '../src/themes.js'
import type { DisplayState, VersePayload } from '../src/types.js'

const verse = (text: string, song = false): VersePayload =>
  ({ reference: song ? 'Chant' : 'Jean 3:16', text, translationCode: song ? '' : text === 'One' ? 'KJV' : 'LSG', bookId: 1, chapter: 3, verse: 16, ...(song ? { song: { id: 'x', slide: 0, label: '', credits: { text: 'Crédits', first: true, last: false } } } : {}) }) as VersePayload
const LONG = 'mot '.repeat(90)
const state = (verses: VersePayload[]): DisplayState => ({ mode: verses.length ? 'verse' : 'empty', layout: verses.length > 1 ? 'dual' : 'single', verses, theme: DEFAULT_THEME })
const SAMPLES: Record<CanvasLayout, DisplayState[]> = {
  short: [state([verse('Un')]), state([verse('Un\nDeux', true)])],
  long: [state([verse(LONG)]), state([verse('a\nb\nc\nd\ne\nf\ng', true)])],
  dual: [state([verse('Un'), verse('One')]), state([verse(LONG), verse('One')])],
  empty: [state([])],
}
/** Ce qui se voit, sans l'identité des calques. */
const shown = (design: CanvasDesign, at: DisplayState) => {
  const values = buildCanvasValues(at, { heure: '10:30', date: 'dimanche' })
  return design.elements.filter((element) => isElementShown(element, at, values, design.longFrom)).map(({ id: _id, layout: _layout, ...element }) => element)
}
const text = (content: string, patch = {}) => createCanvasElement({ name: content, text: createCanvasText({ content }), ...patch })

test('répartir un ancien dessin ne change rien à l’écran', () => {
  const designs = [...CANVAS_TEMPLATES.map((template) => template.create()), canvasFromTheme({ ...DEFAULT_THEME, songCredits: { show: 'first', align: 'left', size: 20 } })]
  for (const design of designs) {
    const split = splitLayouts(design)
    for (const layout of CANVAS_LAYOUTS) for (const sample of SAMPLES[layout]) assert.deepEqual(shown(split, sample), shown(design, sample))
    assert.equal(splitLayouts(split), split)
    assert.equal(new Set(split.elements.map(({ id }) => id)).size, split.elements.length)
  }
})

test('un objet ajouté ou déplacé dans un arrangement ne touche pas les autres', () => {
  const start = createTemplateCanvas('classique')
  for (const layout of CANVAS_LAYOUTS) {
    const moved = layoutElements(start, layout).map((element) => ({ ...element, x: element.x + 50 }))
    const next = withLayout(start, layout, [...moved, text('Nouveau')])
    for (const other of CANVAS_LAYOUTS.filter((item) => item !== layout)) {
      assert.deepEqual(layoutElements(next, other), layoutElements(start, other))
      for (const sample of SAMPLES[other]) assert.ok(!shown(next, sample).some(({ name }) => name === 'Nouveau'))
    }
    for (const sample of SAMPLES[layout]) assert.ok(shown(next, sample).some(({ name }) => name === 'Nouveau'), layout)
  }
})

test('court ou long : le seuil se règle, et une ligne de chant courte occupe quand même une ligne', () => {
  assert.equal(textWeight('Un'), 40)
  assert.equal(textWeight('a\nb\n\nc'), 120)
  const design = withLayout(withLayout({ background: { type: 'none' }, elements: [] }, 'short', [text('Court')]), 'long', [text('Long')])
  const name = (longFrom: number | undefined, value: string) => shown({ ...design, longFrom }, state([verse(value)]))[0]!.name
  assert.deepEqual([name(undefined, 'x'.repeat(219)), name(undefined, 'x'.repeat(220)), name(100, 'x'.repeat(120))], ['Court', 'Long', 'Long'])
})

test('reprendre un autre arrangement en fait une copie indépendante', () => {
  const start = withLayout(createTemplateCanvas('classique'), 'long', [text('Mien')])
  const next = copyLayout(start, 'long', 'short')
  assert.deepEqual(layoutElements(next, 'short').map(({ name }) => name), ['Mien'])
  assert.notEqual(layoutElements(next, 'short')[0]!.id, layoutElements(next, 'long')[0]!.id)
})

test('un objet identique de part et d’autre reste fixe', () => {
  const logo = createCanvasElement({ name: 'Logo', when: 'always' })
  const split = splitLayouts({ background: { type: 'none' }, elements: [logo, text('{{texte}}')] })
  const [short, long] = [layoutElements(split, 'short'), layoutElements(split, 'long')]
  assert.equal(matchElements(short, long).size, 2)
  const moved = long.map((element) => (element.name === 'Logo' ? { ...element, x: 0 } : element))
  assert.deepEqual([...matchElements(short, moved).values()].map(({ name }) => name), ['{{texte}}'])
})

test('un dessin d’écran vide est reconnu', () => {
  assert.equal(hasEmptyLayout(null), false)
  assert.equal(hasEmptyLayout(createTemplateCanvas('classique')), false)
  assert.equal(hasEmptyLayout(createTemplateCanvas('accueil')), true)
})

import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import {
  alignElements,
  buildCanvasValues,
  CANVAS_TEMPLATES,
  CANVAS_LAYOUTS,
  CANVAS_VARIABLES,
  type CanvasElement,
  type CanvasLayout,
  canvasFromTheme,
  createCanvasElement,
  createCanvasText,
  DEFAULT_CANVAS_FOLLOW,
  DEFAULT_THEME,
  distributeElements,
  elementBounds,
  isElementShown,
  renderCanvasText,
  reorderElements,
  resizeElement,
  resolveCanvasTextZones,
  resolveContentTheme,
  snapMove,
  snapTargets,
  unknownVariables,
  withContentTheme,
  type CanvasDesign,
  type ThemeConfig,
  type VersePayload,
} from '@verse-cast/shared'
import { startTestServer } from './harness.js'

const verse = (reference: string, text: string, translationCode = 'LSG'): VersePayload => ({
  reference,
  text,
  translationCode,
  bookId: 43,
  chapter: 3,
  verse: 16,
})
const shown = (verses: VersePayload[]) => ({ mode: verses.length ? ('verse' as const) : ('empty' as const), layout: 'single' as const, verses })
const say = (content: string, verses: VersePayload[]) => renderCanvasText(createCanvasText({ content }), buildCanvasValues({ verses }))

test('les variables reçoivent le vrai verset', () => {
  const verses = [verse('1 Corinthiens 13:4-7', 'La charité est patiente'), verse('1 Corinthians 13:4-7', 'Charity suffereth long', 'KJV')]
  assert.equal(say('{{livre}} / {{chapitre}} / {{ Verset }}', verses), '1 Corinthiens / 13 / 4-7')
  assert.equal(say('{{texte}} | {{texte2}} | {{traduction}}+{{traduction2}}', verses), 'La charité est patiente | Charity suffereth long | LSG+KJV')
  assert.equal(say('[{{inconnue}}]', verses), '[]')
  assert.deepEqual(unknownVariables('{{texte}} {{verse}}'), ['verse'])
})

test('une plage de versets dans une seule langue se lit d’un seul tenant', () => {
  const values = buildCanvasValues({ verses: [verse('Jean 3:16-17', 'Un'), verse('Jean 3:17', 'Deux')] })
  assert.deepEqual([values.texte, values.texte2], ['Un Deux', ''])
})

test('un objet se montre au bon moment', () => {
  const single = [verse('Jean 3:16', 'Un')]
  const dual = [...single, verse('John 3:16', 'One', 'KJV')]
  const when = (moment: Parameters<typeof createCanvasElement>[0], verses: VersePayload[]) =>
    isElementShown(createCanvasElement(moment), shown(verses), buildCanvasValues({ verses }))
  assert.deepEqual([when({ when: 'dual' }, single), when({ when: 'dual' }, dual), when({ when: 'single' }, dual)], [false, true, false])
  assert.deepEqual([when({ when: 'empty' }, []), when({ when: 'content' }, []), when({ when: 'always' }, [])], [true, false, true])
  const second = { text: createCanvasText({ content: '{{texte2}}' }) }
  assert.equal(when(second, single), false)
  assert.equal(when({ ...second, hideWhenEmpty: false }, single), true)
  assert.equal(when({ visible: false }, single), false)
})

test('le texte d’un verset s’arrête sous une référence posée dans son cadre', () => {
  const verses = [verse('Lévitique 2:2', 'Il l’apportera aux sacrificateurs')]
  const values = buildCanvasValues({ verses })
  const box = (name: string, content: string, y: number, height: number) =>
    createCanvasElement({ name, x: 212, y, width: 1496, height, text: createCanvasText({ content }) })
  const body = box('Texte', '{{texte}}', 678, 342)
  const reference = box('Référence', '{{reference}}', 678, 58)
  const badge = box('Traduction', '{{traduction}}', 1000, 48)
  const zones = resolveCanvasTextZones([body, reference, badge], shown(verses), values)
  assert.deepEqual(zones, { [body.id]: { top: 736, height: 284 } })

  // Une référence posée au-dessus du cadre ne change rien.
  const above = box('Référence', '{{reference}}', 620, 58)
  assert.deepEqual(resolveCanvasTextZones([body, above, badge], shown(verses), values), {})

  // Un titre posé sur le bas retire sa hauteur.
  const below = box('Référence', '{{reference}}', 960, 58)
  assert.deepEqual(resolveCanvasTextZones([body, below, badge], shown(verses), values), { [body.id]: { top: 678, height: 282 } })

  // En deux langues, seule la langue que la référence recouvre est réduite.
  const first = box('Texte, langue 1', '{{texte}}', 678, 159)
  const second = box('Texte, langue 2', '{{texte2}}', 861, 159)
  const dual = [...verses, verse('Leviticus 2:2', 'He shall bring it', 'KJV')]
  const dualZones = resolveCanvasTextZones([first, second, reference], shown(dual), buildCanvasValues({ verses: dual }))
  assert.deepEqual(dualZones, { [first.id]: { top: 736, height: 101 } })
})

test('chaque modèle n’emploie que des variables connues', () => {
  for (const template of CANVAS_TEMPLATES) {
    for (const element of template.create().elements) {
      assert.deepEqual(unknownVariables(element.text?.content ?? ''), [], template.name)
    }
  }
  assert.equal(new Set(CANVAS_VARIABLES.map((variable) => variable.name)).size, CANVAS_VARIABLES.length)
})

test('un thème classique passe au canevas avec ses couleurs, son cadre et ses crédits', () => {
  const design = canvasFromTheme({
    ...DEFAULT_THEME,
    textColor: '#112233',
    versePlacement: 'lower-bar',
    verseContainer: { enabled: true, backgroundColor: '#445566' },
    songCredits: { show: 'last', align: 'left', size: 22, license: '99' },
  })
  const named = (name: string) => design.elements.find((element) => element.name === name)!
  assert.equal(named('Texte').text!.color, '#112233')
  assert.ok(named('Bandeau') && named('Cadre'))
  assert.equal(named('Crédits').when, 'last')
  assert.match(named('Crédits').text!.content, /99$/)
})

test('redimensionner garde le bord opposé en place, même tourné', () => {
  const box = { x: 100, y: 100, width: 200, height: 100 }
  const straight = resizeElement({ ...box, rotation: 0 }, { x: -1, y: 0 }, { x: -50, y: 999 })
  assert.deepEqual([straight.x, straight.width, straight.height], [50, 250, 100])
  // Tourné de 90°, le bord droit local regarde vers le bas.
  const turned = resizeElement({ ...box, rotation: 90 }, { x: 1, y: 0 }, { x: 0, y: 40 })
  assert.deepEqual([Math.round(turned.width), Math.round(turned.height)], [240, 100])
  const bounds = elementBounds({ ...turned, rotation: 90 })
  assert.deepEqual([Math.round(bounds.y), Math.round(bounds.height)], [50, 240])
  const ratio = resizeElement({ ...box, rotation: 0 }, { x: 1, y: 1 }, { x: 200, y: 0 }, { keepRatio: true })
  assert.deepEqual([ratio.width, ratio.height], [400, 200])
})

test('le magnétisme, l’alignement et l’espacement donnent des positions exactes', () => {
  const snap = snapMove({ x: 655, y: 300, width: 600, height: 100 }, snapTargets([]), 8)
  assert.deepEqual([snap.dx, snap.guides], [5, [{ axis: 'x', at: 960 }]])
  const [a, b, c] = [0, 130, 500].map((x) => createCanvasElement({ x, y: x, width: 100, height: 100 }))
  assert.equal(alignElements([a!], 'center')[a!.id]!.x, 910)
  assert.equal(alignElements([a!, b!, c!], 'right')[a!.id]!.x, 500)
  assert.equal(distributeElements([c!, a!, b!], 'x')[b!.id]!.x, 250)
  assert.deepEqual(reorderElements([a!, b!, c!], [a!.id], 'forward'), [b, a, c])
  assert.deepEqual(reorderElements([a!, b!, c!], [b!.id, c!.id], 'forward'), [a, b, c])
})

let server: Awaited<ReturnType<typeof startTestServer>>
before(async () => {
  server = await startTestServer()
})
after(() => server.close())

const live = async () => (await server.call('GET', '/api/monitor/state?stage=main')).body.state
const push = (theme: ThemeConfig) => server.call('POST', '/api/stages/main/theme/preview', { theme, themeId: 'default' })
const design = (): CanvasDesign => CANVAS_TEMPLATES.find((template) => template.id === 'accueil')!.create()

test('le canevas des chants et celui des versets restent séparés jusqu’à la sortie', async () => {
  const verses = { ...DEFAULT_THEME, canvas: design() }
  const song = withContentTheme(verses, 'song', { ...resolveContentTheme(verses, 'song'), canvas: { background: { type: 'none' }, elements: [] } })
  assert.equal((await push(song)).status, 200)
  const { theme } = await live()
  assert.equal(resolveContentTheme(theme, 'song').canvas!.elements.length, 0)
  assert.equal(resolveContentTheme(theme, 'verse').canvas!.elements.length, design().elements.length)
})

test('le minuteur n’est envoyé que si le canevas l’affiche', async () => {
  await server.call('POST', '/api/timer', { type: 'start', label: 'Louange', minutes: 5 })
  assert.equal((await live()).clock.run.label, 'Louange')
  await push({ ...DEFAULT_THEME, canvas: null, song: null })
  assert.equal((await live()).clock, undefined)
  await server.call('POST', '/api/timer', { type: 'stop' })
})

test('un chant fournit auteur, partie et nombre de diapositives', async () => {
  const lyrics = '[Couplet]\nA\n\nB\n\n[Refrain]\nC'
  const { song } = (await server.call('POST', '/api/songs', { title: 'Gloire', author: 'Budry', ccli: '7', lyrics })).body
  await server.call('POST', '/api/display', { song: { id: song.id, slide: 1 } })
  const values = buildCanvasValues(await live())
  assert.deepEqual(
    [values.titre, values.auteur, values.section, values.ccli, values.diapo, values.diapos, values.suivant],
    ['Gloire', 'Budry', 'Couplet', '7', '2', '3', 'C'],
  )
})

test('un chant fournit son recueil, son numéro et ses droits', async () => {
  const { song } = (await server.call('POST', '/api/songs', { title: 'Rangé', copyright: 'Domaine public', lyrics: 'A' })).body
  const values = async () => {
    await server.call('POST', '/api/display', { song: { id: song.id, slide: 0 } })
    return buildCanvasValues(await live())
  }
  const loose = await values()
  assert.deepEqual([loose.recueil, loose.recueil_abrege, loose.numero, loose.recueil_numero, loose.recueils, loose.droits], ['', '', '', '', '', 'Domaine public'])
  for (const book of [{ name: 'Chants d’espérance', abbreviation: 'CE' }, { name: 'Ailes de la Foi' }]) {
    const { songbook } = (await server.call('POST', '/api/songbooks', book)).body
    await server.call('POST', `/api/songbooks/${songbook.id}/songs`, { songIds: [song.id] })
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
  const filed = await values()
  assert.deepEqual(
    [filed.recueil, filed.recueil_abrege, filed.numero, filed.recueil_numero, filed.recueils],
    ['Chants d’espérance', 'CE', '1', 'Chants d’espérance n° 1', 'Chants d’espérance n° 1 · Ailes de la Foi n° 1'],
  )
})

test('un verset fournit le nom de ses traductions et sa deuxième référence', async () => {
  const translations: Array<{ code: string; name: string }> = (await server.call('GET', '/api/translations')).body
  const [first, second] = translations
  await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: first!.code, dual: true, secondaryTranslation: second!.code })
  const dual = buildCanvasValues(await live())
  assert.deepEqual([dual.traduction_nom, dual.traduction2_nom, dual.reference2], [first!.name, second!.name, 'Jean 3:16'])
  await server.call('POST', '/api/display', { ref: 'Jean 3:16', translation: first!.code })
  const single = buildCanvasValues(await live())
  assert.deepEqual([single.traduction_nom, single.traduction2_nom, single.reference2], [first!.name, '', ''])
})

test('chaque arrangement garde ses objets, et la sortie montre le bon', async () => {
  const element = (layout: CanvasLayout) => createCanvasElement({ name: layout, layout, text: createCanvasText({ content: 'Fixe' }) })
  const canvas = { background: CANVAS_TEMPLATES[0]!.create().background, longFrom: 150, elements: CANVAS_LAYOUTS.map(element) }
  await push({ ...DEFAULT_THEME, canvas, song: { ...DEFAULT_THEME, canvas } })
  const names = async () => {
    const state = await live()
    const { elements, longFrom } = state.theme.canvas
    return elements.filter((item: CanvasElement) => isElementShown(item, state, buildCanvasValues(state), longFrom)).map((item: CanvasElement) => item.name)
  }
  const { song } = (await server.call('POST', '/api/songs', { title: 'Long', lyrics: '[Couplet]\nA\nB\n\n[Refrain]\n1\n2\n3\n4\n5\n6\n7\n8' })).body
  await server.call('POST', '/api/display', { song: { id: song.id, slide: 0 } })
  assert.deepEqual(await names(), ['short'])
  await server.call('POST', '/api/display', { song: { id: song.id, slide: 1 } })
  assert.deepEqual(await names(), ['long'])
  await server.call('POST', '/api/reset', {})
  assert.deepEqual(await names(), ['empty'])
})

test('le nom de la sortie et du service ne sont envoyés que si le canevas les affiche', async () => {
  const canvas = { background: CANVAS_TEMPLATES[0]!.create().background, elements: [createCanvasElement({ when: 'always', text: createCanvasText({ content: '{{sortie}} {{service}}' }) })] }
  const { agenda } = (await server.call('POST', '/api/agendas', { name: 'Culte de Noël', items: [{ reference: 'Jean 3:16', translation: 'LSG', dual: false }] })).body
  await server.call('POST', `/api/agendas/${agenda.id}/load`, {})
  assert.deepEqual([(await live()).stageName, (await live()).serviceName], [undefined, undefined])
  await push({ ...DEFAULT_THEME, canvas })
  const values = buildCanvasValues(await live())
  assert.deepEqual([values.sortie, values.service], ['Grand écran', 'Culte de Noël'])
  await server.call('DELETE', '/api/queue')
  assert.equal((await live()).serviceName, undefined)
})

test('la suite annoncée sous le texte arrive jusqu’à la sortie', async () => {
  const canvas = CANVAS_TEMPLATES.find((template) => template.id === 'scene')!.create()
  assert.equal((await push({ ...DEFAULT_THEME, canvas })).status, 200)
  const { follow } = (await live()).theme.canvas.elements.find((element: { name: string }) => element.name === 'Texte et suite').text
  assert.deepEqual(follow, DEFAULT_CANVAS_FOLLOW)
})

test('un dessin invalide est refusé', async () => {
  const broken = createCanvasElement({ fill: { type: 'solid', color: 'url(evil)', opacity: 1 } })
  assert.equal((await push({ ...DEFAULT_THEME, canvas: { background: { type: 'none' }, elements: [broken] } })).status, 400)
  // Un ancien thème aux couleurs écrites autrement doit pouvoir passer au canevas.
  const canvas = canvasFromTheme({ ...DEFAULT_THEME, textColor: '#fff', referenceColor: 'rgba(10, 20, 30, 0.5)', backgroundColor: 'white' })
  assert.equal(canvas.elements.find((element) => element.name === 'Référence')!.text!.color, '#0a141e')
  assert.equal((await push({ ...DEFAULT_THEME, canvas })).status, 200)
})

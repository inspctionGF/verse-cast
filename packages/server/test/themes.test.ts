import assert from 'node:assert/strict'
import { after, before, beforeEach, test } from 'node:test'
import {
  canvasFromTheme,
  createEmptyContentPane,
  createImageBlur,
  DEFAULT_THEME,
  findTextFit,
  formatSongCredits,
  createCanvasElement,
  createEdgeFade,
  edgeFadeCss,
  hasImageBlur,
  imageAdjustCss,
  NEUTRAL_ADJUST,
  resolveBackdrop,
  resolveContentTheme,
  resolvePaneRenderItems,
  songCreditsLine,
  updateActiveVariantField,
  withContentTheme,
  type ImageBlur,
  type SongCreditsStyle,
  type ThemeConfig,
} from '@verse-cast/shared'
import { startTestServer } from './harness.js'

test('les chants suivent les versets tant qu’on ne les modifie pas', () => {
  const edited = withContentTheme(DEFAULT_THEME, 'verse', { ...DEFAULT_THEME, fontSize: 40 })
  assert.equal(resolveContentTheme(edited, 'song').fontSize, 40)
})

test('modifier un style ne touche jamais l’autre', () => {
  const song = { ...resolveContentTheme(DEFAULT_THEME, 'song'), fontSize: 90, backgroundColor: '#123456' }
  const split = withContentTheme(DEFAULT_THEME, 'song', song)
  assert.equal(resolveContentTheme(split, 'verse').fontSize, DEFAULT_THEME.fontSize)
  const both = withContentTheme(split, 'verse', { ...resolveContentTheme(split, 'verse'), fontSize: 30 })
  assert.equal(resolveContentTheme(both, 'song').fontSize, 90)
  assert.equal(resolveContentTheme(both, 'song').backgroundColor, '#123456')
  assert.equal(resolveContentTheme(both, 'verse').fontSize, 30)
  // Un réglage absent du style des chants ne vient pas des versets.
  const boxed = withContentTheme(both, 'verse', { ...DEFAULT_THEME, referenceBox: { enabled: true } })
  assert.equal(resolveContentTheme(boxed, 'song').referenceBox, undefined)
})

test('la transparence de la sortie vaut pour les deux styles', () => {
  const split = withContentTheme(DEFAULT_THEME, 'song', resolveContentTheme(DEFAULT_THEME, 'song'))
  assert.equal(resolveContentTheme({ ...split, outputTransparent: true }, 'song').outputTransparent, true)
})

test('les crédits s’affichent sur les diapositives choisies', () => {
  const text = formatSongCredits({ title: 'Grâce', author: 'John Newton', copyright: 'Domaine public', ccli: '22025' })
  assert.equal(text, 'Grâce — John Newton · Domaine public · CCLI n° 22025')
  const line = (show: SongCreditsStyle['show'], first: boolean, last: boolean) =>
    songCreditsLine(
      {
        verses: [
          {
            reference: '',
            text: '',
            translationCode: '',
            bookId: 0,
            chapter: 0,
            verse: 1,
            song: { id: 'a', slide: 0, label: '', credits: { text, first, last } },
          },
        ],
      },
      { ...DEFAULT_THEME, songCredits: { show, align: 'center', size: 20, license: '777' } },
    )
  assert.equal(line('first', true, false), `${text} · Licence CCLI n° 777`)
  assert.equal(line('first', false, true), null)
  assert.ok(line('last', false, true))
  assert.equal(line('both', false, false), null)
  assert.ok(line('both', false, true))
  assert.ok(line('always', false, false))
  assert.equal(line('off', true, true), null)
})

test('le texte ne rétrécit que s’il dépasse', () => {
  assert.equal(findTextFit(() => false), 1)
  const fit = findTextFit((value) => value > 0.6)
  assert.ok(fit <= 0.6 && fit >= 0.58)
})

test('un élément sans cadre respecte la place et la taille choisies', () => {
  const context = { verses: [], layout: 'single' as const, isDual: false, compact: false }
  const theme = { ...DEFAULT_THEME, watermarkUrl: '/uploads/logo.png' }
  const layout = { top: 5, left: 4, width: 12, height: 14 }
  const logo = resolvePaneRenderItems({ ...createEmptyContentPane('watermark', 0), layout }, theme, context)[0]!
  assert.deepEqual([logo.style.left, logo.style.width, logo.style.height], ['4%', '12%', '14%'])
  const text = { ...createEmptyContentPane('static-text', 0), layout }
  const plain = resolvePaneRenderItems({ ...text, box: undefined }, theme, context)[0]!
  assert.deepEqual([plain.style.left, plain.style.maxWidth, plain.style.width], ['4%', '12%', 'fit-content'])
})

let server: Awaited<ReturnType<typeof startTestServer>>
before(async () => {
  server = await startTestServer()
})
after(() => server.close())
beforeEach(() => server.call('DELETE', '/api/stages/main/theme/draft'))

const liveTheme = async () => (await server.call('GET', '/api/monitor/state?stage=main')).body.state.theme as ThemeConfig
const draft = (theme: ThemeConfig, themeId: string) =>
  server.call('POST', '/api/stages/main/theme/preview', { theme, themeId })
const separate = withContentTheme(DEFAULT_THEME, 'song', { ...DEFAULT_THEME, fontSize: 88 })

test('un thème enregistré garde le style des chants et remplace l’ancien fond de la sortie', async () => {
  const themeOverrides = { backgroundColor: '#ff0000' }
  assert.equal((await server.call('PATCH', '/api/stages/main', { themeOverrides })).status, 200)
  assert.equal((await liveTheme()).backgroundColor, '#ff0000')
  const { preset } = (await server.call('POST', '/api/themes', { name: 'Culte', theme: separate })).body
  assert.equal((await server.call('POST', '/api/stages/main/theme', { themeId: preset.id })).status, 200)
  const theme = await liveTheme()
  assert.equal(resolveContentTheme(theme, 'song').fontSize, 88)
  assert.equal(theme.backgroundColor, DEFAULT_THEME.backgroundColor)

  // Le fond propre à la sortie revient avec son thème.
  await server.call('PATCH', '/api/stages/main', { themeId: 'default' })
  assert.equal((await liveTheme()).backgroundColor, '#ff0000')
  await server.call('PATCH', '/api/stages/main', { themeId: preset.id })
  assert.equal((await liveTheme()).backgroundColor, DEFAULT_THEME.backgroundColor)

  // Rattacher les chants aux versets doit effacer le style enregistré, pas le laisser revenir.
  await draft({ ...theme, song: null }, preset.id)
  assert.equal(resolveContentTheme(await liveTheme(), 'song').fontSize, DEFAULT_THEME.fontSize)
  await server.call('DELETE', '/api/stages/main/theme/draft')
  assert.equal(resolveContentTheme(await liveTheme(), 'song').fontSize, 88)

  assert.equal((await server.call('DELETE', `/api/themes/${preset.id}`)).status, 200)
  assert.equal((await liveTheme()).song, null)
  assert.equal((await server.call('DELETE', '/api/themes/default')).status, 404)
})

test('un réglage non diffusé reste dans Design jusqu’à l’enregistrement', async () => {
  const { themeId, theme } = (await server.call('GET', '/api/stages/main/theme')).body
  const send = (live: boolean) =>
    server.call('POST', '/api/stages/main/theme/preview', { theme: { ...theme, fontSize: 33 }, themeId, live })
  await send(false)
  assert.equal((await liveTheme()).fontSize, theme.fontSize)
  assert.equal((await server.call('GET', '/api/stages/main/theme')).body.theme.fontSize, 33)
  await send(true)
  assert.equal((await liveTheme()).fontSize, 33)
  await send(false)
  assert.equal((await liveTheme()).fontSize, theme.fontSize)
})

test('renommer un thème comme un autre est refusé sans rien effacer', async () => {
  const a = (await server.call('POST', '/api/themes', { name: 'A', theme: DEFAULT_THEME })).body.preset
  await server.call('POST', '/api/themes', { name: 'B', theme: DEFAULT_THEME })
  assert.equal((await server.call('PUT', `/api/themes/${a.id}`, { name: 'b', theme: DEFAULT_THEME })).status, 409)
  const names = (await server.call('GET', '/api/themes')).body.presets.map((item: { name: string }) => item.name)
  assert.ok(names.includes('A') && names.includes('B'))
})

test('fusion et réglages d’image sont gardés par le serveur, et une valeur inconnue est refusée', async () => {
  const server = await startTestServer()
  try {
    const adjust = { brightness: 0.6, contrast: 1.2, saturation: 0 }
    const fill = { type: 'image' as const, url: '/fonds/aube.jpg', fit: 'cover' as const, opacity: 1, adjust }
    const save = (name: string, blend: string) =>
      server.call('POST', '/api/themes', { name, theme: { ...DEFAULT_THEME, canvas: { background: fill, elements: [{ ...createCanvasElement({ fill }), blend }] } } })
    assert.equal((await save('Fusion', 'multiply')).status, 200)
    const { canvas } = (await server.call('GET', '/api/themes')).body.presets.find((preset: { name: string }) => preset.name === 'Fusion').theme
    assert.deepEqual([canvas.background.adjust, canvas.elements[0].fill.adjust, canvas.elements[0].blend], [adjust, adjust, 'multiply'])
    assert.equal((await save('Fausse', 'url(x)')).status, 400)
  } finally {
    await server.close()
  }
  const classic = updateActiveVariantField({ ...DEFAULT_THEME, backgroundImage: '/fonds/aube.jpg' }, 'backgroundImageAdjust', { ...NEUTRAL_ADJUST, saturation: 0 })
  assert.equal(resolveBackdrop({ mode: 'empty', layout: 'single', verses: [], theme: classic }, 'verse', false).media?.adjust?.saturation, 0)
  const converted = canvasFromTheme(classic).elements[0]!.fill
  assert.equal(converted.type === 'image' && converted.adjust?.saturation, 0)
  assert.equal(imageAdjustCss(NEUTRAL_ADJUST), undefined)
  assert.equal(imageAdjustCss({ brightness: 0.6, contrast: 1, saturation: 0 }), 'brightness(0.6) contrast(1) saturate(0)')
})

test('le fondu des bords est gardé par le serveur et borné', async () => {
  const server = await startTestServer()
  try {
    const save = (name: string, edgeFade: object) =>
      server.call('POST', '/api/themes', { name, theme: { ...DEFAULT_THEME, canvas: { background: { type: 'none' }, elements: [{ ...createCanvasElement(), edgeFade }] } } })
    for (const type of ['sides', 'oval'] as const) {
      const fade = createEdgeFade(type)
      assert.equal((await save(type, fade)).status, 200)
      const stored = (await server.call('GET', '/api/themes')).body.presets.find((preset: { name: string }) => preset.name === type).theme
      assert.deepEqual(stored.canvas.elements[0].edgeFade, fade)
    }
    assert.equal((await save('Trop', { type: 'oval', clear: 2 })).status, 400)
  } finally {
    await server.close()
  }
  assert.equal(edgeFadeCss({ type: 'sides', top: 0, right: 0, bottom: 0, left: 0 }), undefined)
  assert.equal(edgeFadeCss({ type: 'sides', top: 0, right: 0.5, bottom: 0, left: 1 })!.match(/linear-gradient/g)!.length, 2)
})

test('le flou d’une image de fond est gardé par le serveur, le changement de variante et le canevas', async () => {
  const blurs: ImageBlur[] = (['gaussian', 'motion', 'field', 'tilt'] as const).map(createImageBlur)
  const server = await startTestServer()
  try {
    for (const blur of blurs) {
      const classic = updateActiveVariantField({ ...DEFAULT_THEME, backgroundImage: '/fonds/aube.jpg' }, 'backgroundImageBlur', blur)
      const canvas = canvasFromTheme(classic)
      const element = canvas.elements[0]!.fill
      assert.deepEqual(element.type === 'image' && element.imageBlur, blur)
      const theme = { ...classic, canvas: { ...canvas, background: element } }
      const saved = await server.call('POST', '/api/themes', { name: `Flou ${blur.type}`, theme })
      assert.equal(saved.status, 200, JSON.stringify(saved.body))
      const stored = (await server.call('GET', '/api/themes')).body.presets.find((preset: { name: string }) => preset.name === `Flou ${blur.type}`).theme
      assert.deepEqual(stored.backgroundImageBlur, blur)
      assert.deepEqual(stored.canvas.background.imageBlur, blur)
    }
  } finally {
    await server.close()
  }
  assert.equal(hasImageBlur({ type: 'gaussian', amount: 0 }), false)
  assert.equal(hasImageBlur(blurs[2]), true)
})

import {
  buildCanvasValues,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  createCanvasElement,
  layoutElements,
  resolveCanvasTextZones,
  SAFE_X,
  SAFE_Y,
  variablesIn,
  type Box,
  type CanvasDesign,
  type CanvasElement,
  type CanvasLayout,
  type CanvasVariable,
  type ContentKind,
  type ThemeConfig,
} from '@verse-cast/shared'
import { SAMPLE_LIVE, sampleState } from './samples'

const DECOR_NAME = 'Décor'

// --- Import -----------------------------------------------------------------------------------

const coversPage = (element: CanvasElement) =>
  !element.text && !element.rotation && element.x <= 0 && element.y <= 0 && element.x + element.width >= CANVAS_WIDTH && element.y + element.height >= CANVAS_HEIGHT

const isDecor = (element: CanvasElement) => element.name === DECOR_NAME && element.fill.type === 'image' && coversPage(element)

/** Image au format exact de la page, telle qu'un gabarit la fait exporter. */
export const isPageSized = ({ width, height }: { width: number; height: number }) => width >= CANVAS_WIDTH && width * CANVAS_HEIGHT === height * CANVAS_WIDTH

/**
 * Pose un décor pleine page derrière les textes, au-dessus des fonds déjà présents.
 * Un décor importé plus tôt est remplacé sur place : on peut corriger l'image et la réimporter.
 */
export function placeDecor(elements: CanvasElement[], url: string, transparent: boolean): CanvasElement[] {
  if (elements.some(isDecor)) {
    return elements.map((element) => (isDecor(element) && element.fill.type === 'image' ? { ...element, fill: { ...element.fill, url } } : element))
  }
  const decor = createCanvasElement({
    name: DECOR_NAME,
    x: 0,
    y: 0,
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    locked: true,
    // Sur une vidéo, un bandeau sans texte resterait affiché tout le culte.
    when: transparent ? 'content' : 'always',
    fill: { type: 'image', url, fit: 'cover', opacity: 1 },
  })
  const above = elements.findIndex((element) => !coversPage(element))
  const index = above === -1 ? elements.length : above
  return [...elements.slice(0, index), decor, ...elements.slice(index)]
}

// --- Gabarit ----------------------------------------------------------------------------------

export interface TemplateFrame {
  element: CanvasElement
  /** Place réelle du texte, titre posé dans le cadre déduit. */
  box: Box
}

/** Cadres de texte à respecter dans un onglet. */
export function templateFrames(design: CanvasDesign, style: ThemeConfig, kind: ContentKind, layout: CanvasLayout): TemplateFrame[] {
  const elements = layoutElements(design, layout)
  const longFrom = layout === 'long' ? 0 : Infinity
  const state = sampleState({ ...style, canvas: design }, kind, layout)
  const values = buildCanvasValues({ ...state, next: 'Suite' }, SAMPLE_LIVE)
  const zones = resolveCanvasTextZones(elements, state, values, longFrom)
  return elements.flatMap((element): TemplateFrame[] => {
    const { text, x, y, width, height } = element
    if (!element.visible || !text) return []
    const names = variablesIn(text.content)
    if (element.hideWhenEmpty && names.length > 0 && !names.some((name) => values[name as CanvasVariable])) return []
    const zone = zones[element.id]
    return [{ element, box: { x, y: zone?.top ?? y, width, height: zone?.height ?? height } }]
  })
}

const FRAME_COLOR = '#22d3ee'
const INK = '#0b1220'
const FONT = "'Instrument Sans Variable', system-ui, sans-serif"

/** Trait doublé de sombre : il reste lisible sur un décor clair comme sur un décor foncé. */
function strokeTwice(context: CanvasRenderingContext2D, color: string, width: number, dash: number[]): void {
  context.setLineDash([])
  context.strokeStyle = 'rgb(11 18 32 / 0.7)'
  context.lineWidth = width + 2
  context.stroke()
  context.setLineDash(dash)
  context.strokeStyle = color
  context.lineWidth = width
  context.stroke()
}

function drawTag(context: CanvasRenderingContext2D, label: string, color: string, x: number, y: number, side: 'left' | 'right', maxWidth: number): number {
  const width = Math.min(maxWidth, context.measureText(label).width + 20)
  const left = side === 'right' ? x - width : x
  context.fillStyle = INK
  context.fillRect(left, y, width, 30)
  context.fillStyle = color
  context.fillText(label, left + 10, y + 15, Math.max(1, width - 20))
  return width
}

const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Création de l’image impossible.'))), 'image/png'))

/** Image transparente à la taille de la page : marges, centre et cadres de texte. */
export function renderTemplate(frames: TemplateFrame[], layout: string): Promise<Blob> {
  const canvas = Object.assign(document.createElement('canvas'), { width: CANVAS_WIDTH, height: CANVAS_HEIGHT })
  const context = canvas.getContext('2d')!
  context.font = `600 18px ${FONT}`
  context.textBaseline = 'middle'

  context.beginPath()
  context.rect(SAFE_X, SAFE_Y, CANVAS_WIDTH - SAFE_X * 2, CANVAS_HEIGHT - SAFE_Y * 2)
  strokeTwice(context, '#94a3b8', 1, [4, 8])
  context.beginPath()
  context.moveTo(CANVAS_WIDTH / 2 - 30, CANVAS_HEIGHT / 2)
  context.lineTo(CANVAS_WIDTH / 2 + 30, CANVAS_HEIGHT / 2)
  context.moveTo(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 30)
  context.lineTo(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 30)
  strokeTwice(context, '#94a3b8', 2, [])

  for (const { element, box } of frames) {
    const centerX = element.x + element.width / 2
    const centerY = element.y + element.height / 2
    context.save()
    context.translate(centerX, centerY)
    context.rotate((element.rotation * Math.PI) / 180)
    context.translate(-centerX, -centerY)
    context.beginPath()
    context.rect(box.x, box.y, box.width, box.height)
    strokeTwice(context, FRAME_COLOR, 3, [14, 14])
    const names = [...new Set(variablesIn(element.text!.content))].map((name) => `{{${name}}}`).join(' ')
    drawTag(context, names ? `${element.name}  ${names}` : element.name, FRAME_COLOR, box.x, box.y, 'left', box.width)
    context.restore()
  }

  const y = 12
  drawTag(context, `Onglet « ${layout} »`, FRAME_COLOR, SAFE_X, y, 'left', 600)
  drawTag(context, 'Masquez ce calque avant d’exporter votre décor en PNG', '#ffffff', CANVAS_WIDTH - SAFE_X, y, 'right', 800)
  return toPng(canvas)
}

// --- Aperçu -----------------------------------------------------------------------------------

const readAsDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('Fichier du thème illisible.'))
    reader.readAsDataURL(blob)
  })

async function embed(address: string): Promise<string> {
  if (address.startsWith('data:')) return address
  const url = new URL(address, window.location.href)
  // En développement, les médias viennent d'un autre port : l'adresse de la page les relaie.
  const response = await fetch(/^\/(uploads|fonds)\//.test(url.pathname) ? url.pathname : url)
  if (!response.ok) throw new Error('Un média du thème est introuvable.')
  return readAsDataUrl(await response.blob())
}

const faceKey = (family: string, weight: string, style: string, range: string) =>
  [family.replace(/["']/g, ''), weight || '400', style || 'normal', range || 'U+0-10FFFF'].join('|').replace(/\s/g, '').toLowerCase()

/** Polices web réellement affichées : une image SVG n'a pas accès à celles de la page. */
async function embedFonts(): Promise<string> {
  const loaded = new Set([...document.fonts].filter((face) => face.status === 'loaded').map((face) => faceKey(face.family, face.weight, face.style, face.unicodeRange)))
  const files = new Map<string, Promise<string>>()
  const sheets = await Promise.all(
    [...document.styleSheets].map(async (sheet) => {
      const base = sheet.href ?? window.location.href
      try {
        return { base, rules: [...sheet.cssRules] }
      } catch {
        // Feuille d'un autre site : ses règles se lisent seulement après un nouveau téléchargement.
        const copy = new CSSStyleSheet()
        const text = await fetch(base).then((response) => (response.ok ? response.text() : ''), () => '')
        copy.replaceSync(text)
        return { base, rules: [...copy.cssRules] }
      }
    }),
  )
  const faces = sheets.flatMap(({ base, rules }) =>
    rules.flatMap((rule) => {
      if (!(rule instanceof CSSFontFaceRule)) return []
      const read = (name: string) => rule.style.getPropertyValue(name)
      const source = /url\(["']?([^"')]+)["']?\)/.exec(read('src'))?.[1]
      if (!source || !loaded.has(faceKey(read('font-family'), read('font-weight'), read('font-style'), read('unicode-range')))) return []
      const url = new URL(source, base).href
      if (!files.has(url)) files.set(url, embed(url))
      return [
        files.get(url)!.then(
          (data) =>
            `@font-face{font-family:${read('font-family')};font-weight:${read('font-weight') || 400};font-style:${read('font-style') || 'normal'};${read('unicode-range') ? `unicode-range:${read('unicode-range')};` : ''}src:url(${data})}`,
          () => '',
        ),
      ]
    }),
  )
  return (await Promise.all(faces)).join('')
}

/** Photographie la page affichée dans l'éditeur, à sa taille réelle et sans les poignées. */
export async function renderPreview(page: HTMLElement): Promise<Blob> {
  const scene = page.querySelector<HTMLElement>('.vc-preview-stage-scaler')
  if (!scene) throw new Error('L’aperçu n’est pas encore affiché.')
  const copy = scene.cloneNode(true) as HTMLElement
  Object.assign(copy.style, { transform: 'none', visibility: 'visible' })

  const originals = scene.querySelectorAll<HTMLElement>('*')
  await Promise.all(
    [...copy.querySelectorAll<HTMLElement>('*')].map(async (node, index) => {
      const original = originals[index]!
      if (original instanceof HTMLCanvasElement) {
        const picture = document.createElement('img')
        picture.style.cssText = original.style.cssText
        picture.src = original.toDataURL()
        node.replaceWith(picture)
      } else if (original instanceof HTMLImageElement) {
        node.setAttribute('src', await embed(original.src))
      } else {
        const address = /^url\("(.+)"\)$/.exec(original.style.backgroundImage)?.[1]
        if (address) node.style.backgroundImage = `url("${await embed(address)}")`
      }
    }),
  )

  const style = document.createElement('style')
  style.textContent = `*{box-sizing:border-box}${await embedFonts()}`
  copy.prepend(style)
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS_WIDTH}" height="${CANVAS_HEIGHT}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(copy)}</foreignObject></svg>`
  const image = new Image()
  // Une adresse « blob: » interdirait de relire les pixels.
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
  await image.decode()
  const canvas = Object.assign(document.createElement('canvas'), { width: CANVAS_WIDTH, height: CANVAS_HEIGHT })
  canvas.getContext('2d')!.drawImage(image, 0, 0)
  return toPng(canvas)
}

// --- Fichiers ---------------------------------------------------------------------------------

const FILE_LAYOUT: Record<CanvasLayout, string> = { short: 'court', long: 'long', dual: 'deux-langues', empty: 'vide' }

export const templateFileName = (part: 'zones' | 'apercu', theme: string, kind: ContentKind, layout: CanvasLayout) => {
  const slug = theme.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `gabarit-${part}-${slug || 'theme'}-${kind === 'song' ? 'chants' : 'versets'}-${FILE_LAYOUT[layout]}.png`
}

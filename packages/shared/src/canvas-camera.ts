import { CANVAS_HEIGHT, CANVAS_LAYOUTS, CANVAS_WIDTH, canvasId, createCanvasElement, type CameraSpace, type CanvasDesign, type CanvasElement, type CanvasFill } from './canvas.js'

/** Espace caméra : une part de la page reste vide, donc transparente dans OBS ou vMix, et les objets se serrent dans l'autre. */

export const CAMERA_SHARES = [
  { id: 'third', label: 'Un tiers', width: 640 },
  { id: 'half', label: 'Moitié', width: 960 },
  { id: 'twoThirds', label: 'Deux tiers', width: 1280 },
] as const
export const DEFAULT_CAMERA_SPACE: CameraSpace = { side: 'right', share: 'half' }

const PANEL_NAME = 'Panneau'

interface Area {
  x: number
  y: number
  width: number
  height: number
}

/** Une fonction : `canvas.ts` et ce fichier s'importent l'un l'autre. */
const fullPage = (): Area => ({ x: 0, y: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT })

/** Où placer la caméra dans le logiciel vidéo, en pixels 1920 × 1080. */
export function cameraArea({ side, share }: CameraSpace): Area {
  const { width } = CAMERA_SHARES.find(({ id }) => id === share)!
  return { ...fullPage(), x: side === 'left' ? 0 : CANVAS_WIDTH - width, width }
}

/** Part de la page qui garde les objets. */
export function contentArea(camera: CameraSpace | null | undefined): Area {
  if (!camera) return fullPage()
  const { x, width } = cameraArea(camera)
  return { ...fullPage(), x: x === 0 ? width : 0, width: CANVAS_WIDTH - width }
}

const isPanel = (element: CanvasElement, camera: CameraSpace | null | undefined) => {
  const area = contentArea(camera)
  return Boolean(camera) && element.name === PANEL_NAME && !element.text && element.x === area.x && element.width === area.width && element.height === area.height
}

const panel = (area: Area, fill: CanvasFill, patch: Partial<CanvasElement>) =>
  createCanvasElement({ id: canvasId(), name: PANEL_NAME, ...area, fill: structuredClone(fill), when: 'always', locked: true, ...patch })

/** Ouvre, déplace ou retire l'espace caméra, dans tous les onglets. Les objets gardent leur place relative. */
export function withCameraSpace(design: CanvasDesign, camera: CameraSpace | null): CanvasDesign {
  const from = contentArea(design.camera)
  const to = contentArea(camera)
  const ratio = to.width / from.width
  const old = design.elements.find((element) => isPanel(element, design.camera))
  const moved = design.elements
    .filter((element) => !isPanel(element, design.camera))
    .map((element) => ({
      ...element,
      x: Math.round(to.x + (element.x - from.x) * ratio),
      width: Math.max(1, Math.round(element.width * ratio)),
      // Une taille fixe sortirait du cadre rétréci.
      text: element.text && camera && element.text.fit === 'none' ? { ...element.text, fit: 'shrink' as const } : element.text,
    }))
  // Un ancien dessin, commun à tous les moments, n'a pas encore d'onglets.
  const layouts = moved.length > 0 && moved.every((element) => !element.layout) ? [undefined] : CANVAS_LAYOUTS
  const fill = old?.fill ?? design.background
  return { ...design, camera, elements: [...(camera ? layouts.map((layout) => panel(to, fill, layout ? { layout } : {})) : []), ...moved] }
}

/** Change le fond de la page, et celui du panneau tant qu'il lui ressemble. */
export function withPageBackground(design: CanvasDesign, background: CanvasFill): CanvasDesign {
  const before = JSON.stringify(design.background)
  return {
    ...design,
    background,
    elements: design.elements.map((element) => (isPanel(element, design.camera) && JSON.stringify(element.fill) === before ? { ...element, fill: structuredClone(background) } : element)),
  }
}

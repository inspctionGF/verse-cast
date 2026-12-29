import type { WelcomeMode } from './welcome-screen.js'
import { CANVAS_HEIGHT, CANVAS_WIDTH, type CanvasElement, type CanvasFill } from './canvas.js'
import type { ImageAdjust } from './image-adjust.js'
import type { ImageBlur } from './image-blur.js'
import { applyBackgroundVariant, getActiveBackgroundVariant } from './theme-background-variants.js'
import type { SongStyle, ThemeConfig } from './types.js'

export const OVERLAY_POSITIONS = [
  { id: 'top-left', label: 'En haut à gauche' },
  { id: 'top', label: 'En haut' },
  { id: 'top-right', label: 'En haut à droite' },
  { id: 'left', label: 'À gauche' },
  { id: 'center', label: 'Centre' },
  { id: 'right', label: 'À droite' },
  { id: 'bottom-left', label: 'En bas à gauche' },
  { id: 'bottom', label: 'En bas' },
  { id: 'bottom-right', label: 'En bas à droite' },
] as const

export type OverlayPosition = (typeof OVERLAY_POSITIONS)[number]['id']

/** Image posée entre le fond et le texte. */
export interface ScreenOverlay {
  enabled: boolean
  url: string | null
  position: OverlayPosition
  /** Largeur, en pourcentage de l'écran. */
  scale: number
  opacity: number
  blur: number
  marginX: number
  marginY: number
}

/** Réglages d'écran propres à une sortie : ils restent quand on change de thème, sauf une couleur de fond. */
export interface StageScreen {
  background: { mode: 'theme' | 'color' | 'image'; color: string; url: string | null; opacity: number }
  /** `false` : le fond disparaît quand rien n'est à l'antenne. */
  alwaysBackground: boolean
  overlay: ScreenOverlay
  /** Écran d'accueil VerseCast ; absent : voir `welcomeMode`. */
  welcome?: WelcomeMode
}

export const DEFAULT_STAGE_SCREEN: StageScreen = {
  background: { mode: 'theme', color: '#000000', url: null, opacity: 1 },
  alwaysBackground: true,
  overlay: { enabled: false, url: null, position: 'center', scale: 25, opacity: 1, blur: 0, marginX: 0, marginY: 0 },
}

/** Le fond du thème reprend sa place ; la couleur et le média de la sortie restent en mémoire. */
export const withThemeBackground = (screen: StageScreen): StageScreen => ({ ...screen, background: { ...screen.background, mode: 'theme' } })

/** Choisir un thème montre son fond à la place d'une couleur ; un média choisi reste, et prend les effets du thème. */
export const screenForTheme = (screen: StageScreen): StageScreen => (screen.background.mode === 'color' ? withThemeBackground(screen) : screen)

export const activeOverlay = (screen: StageScreen | undefined): ScreenOverlay | undefined =>
  screen?.overlay.enabled && screen.overlay.url ? screen.overlay : undefined

/** Couleur posée sur du noir : une sortie opaque n'a rien d'autre derrière elle. */
function overBlack(hex: string, opacity: number): string {
  const channel = (at: number) =>
    Math.round(Number.parseInt(hex.slice(at, at + 2), 16) * opacity)
      .toString(16)
      .padStart(2, '0')
  return `#${channel(1)}${channel(3)}${channel(5)}`
}

/** Image de fond d'un canevas : elle recouvre toute la page. */
const isBackdrop = ({ fill, text, x, y, width, height }: CanvasElement) =>
  fill.type === 'image' && !text && x <= 0 && y <= 0 && x + width >= CANVAS_WIDTH && y + height >= CANVAS_HEIGHT

/** Effets posés sur l'image de fond dans Design : ils valent pour tout média qui la remplace. */
export interface BackdropLook {
  opacity: number
  blur: ImageBlur | null
  adjust: ImageAdjust | null
}

export function backdropLookOf(style: SongStyle): BackdropLook {
  if (style.canvas) {
    const fill = style.canvas.background
    return fill.type === 'image' ? { opacity: fill.opacity, blur: fill.imageBlur ?? null, adjust: fill.adjust ?? null } : { opacity: 1, blur: null, adjust: null }
  }
  const flat = applyBackgroundVariant(style as ThemeConfig, getActiveBackgroundVariant(style as ThemeConfig))
  return { opacity: flat.backgroundImage ? (flat.backgroundImageOpacity ?? 1) : 1, blur: flat.backgroundImageBlur ?? null, adjust: flat.backgroundImageAdjust ?? null }
}

function paint<T extends SongStyle>(style: T, color: string, image: { url: string; opacity: number } | null): T {
  const flat = applyBackgroundVariant(style as ThemeConfig, getActiveBackgroundVariant(style as ThemeConfig))
  const look = backdropLookOf(style)
  const opacity = (image?.opacity ?? 1) * look.opacity
  const fill: CanvasFill = image
    ? { type: 'image', url: image.url, fit: 'cover', opacity, imageBlur: look.blur, adjust: look.adjust }
    : { type: 'solid', color, opacity: 1 }
  return {
    ...style,
    ...flat,
    backgroundColor: color,
    backgroundGradient: null,
    backgroundImage: image?.url ?? null,
    backgroundImageFit: 'cover',
    backgroundImageOpacity: image ? opacity : 1,
    backgroundImageBlur: image ? look.blur : null,
    backgroundImageAdjust: image ? look.adjust : null,
    backgroundVariants: undefined,
    activeBackgroundVariantId: undefined,
    canvas: style.canvas && { background: fill, elements: style.canvas.elements.filter((element) => !isBackdrop(element)) },
  }
}

const paintAll = (theme: ThemeConfig, color: string, image: { url: string; opacity: number } | null = null): ThemeConfig => ({
  ...paint(theme, color, image),
  song: theme.song && paint(theme.song, color, image),
})

/** Remplace le fond du thème, versets et chants, par celui de la sortie. */
export function applyScreenBackground(theme: ThemeConfig, screen: StageScreen | undefined): ThemeConfig {
  const background = screen?.background
  if (background?.mode === 'color') return paintAll(theme, overBlack(background.color, background.opacity))
  if (background?.mode === 'image' && background.url) {
    return paintAll(theme, '#000000', { url: background.url, opacity: background.opacity })
  }
  return theme
}

export const withoutBackground = (theme: ThemeConfig): ThemeConfig => paintAll(theme, '#000000')

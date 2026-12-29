import { hexToRgba } from './content-panes.js'
import type { CanvasFill } from './canvas.js'
import type { ImageAdjust } from './image-adjust.js'
import type { ImageBlur } from './image-blur.js'
import { stageRole, type StageConfig } from './stage-types.js'
import { resolveContentTheme, type SceneKind } from './theme-content.js'
import { backdropLookOf, withoutBackground } from './stage-screen.js'
import { isVideoUrl } from './urls.js'
import { resolveThemeForRender } from './theme-normalize.js'
import type { DisplayState, ThemeConfig } from './types.js'

/** Média envoyé seul : il remplace le fond du thème, et le texte continue par-dessus. */
export interface MediaLayer {
  url: string
  fit: 'cover' | 'contain'
  /** Sur du noir : moins de 1 assombrit l'image pour laisser le texte lisible. */
  opacity: number
}

/** Tout ce qui se trouve derrière le texte. */
export interface Backdrop {
  /** Un changement de clé fond d'un fond à l'autre ; à clé égale, le fond est mis à jour sur place. */
  key: string
  /** Média envoyé par l'opérateur, et non fond du thème. */
  own: boolean
  /** Valeur CSS `background`. */
  background: string
  media: { url: string; fit: 'cover' | 'contain' | 'fill' | 'none'; opacity: number; blur?: ImageBlur | null; adjust?: ImageAdjust | null } | null
}

/**
 * Sortie qui reçoit un média. Sans choix de l'opérateur, une sortie transparente est épargnée
 * (le média cacherait la caméra), ainsi que le retour scène, qui doit rester lisible.
 */
export function acceptsMedia(stage: StageConfig, transparent: boolean, targets: string[] | null | undefined): boolean {
  const role = stageRole(stage).id
  if (role === 'horloge') return false
  return targets ? targets.includes(stage.id) : role === 'public' && !transparent
}

/** Style de la scène. À vide, l'accueil ne doit pas dépendre du dernier contenu passé à l'antenne. */
export function resolveSceneTheme(state: Pick<DisplayState, 'theme' | 'mode'>, kind: SceneKind): ThemeConfig {
  const verses = resolveContentTheme(state.theme ?? {}, 'verse')
  return state.mode === 'empty' && verses.canvas ? verses : resolveContentTheme(state.theme ?? {}, kind)
}

function fillLayer(fill: CanvasFill): string {
  if (fill.type === 'solid') {
    const color = hexToRgba(fill.color, fill.opacity)
    return `linear-gradient(${color}, ${color}), #000`
  }
  if (fill.type === 'gradient') return `linear-gradient(${fill.angle}deg, ${hexToRgba(fill.from, fill.opacity)}, ${hexToRgba(fill.to, fill.opacity)}), #000`
  return '#000'
}

/** Le fond des versets ou des chants n'est pas le même dans ces deux thèmes. */
export function backdropDiffers(before: ThemeConfig, after: ThemeConfig): boolean {
  const backdrops = (theme: ThemeConfig) => JSON.stringify((['verse', 'song'] as const).map((kind) => resolveBackdrop({ mode: 'verse', layout: 'single', verses: [], theme }, kind, false)))
  return backdrops(before) !== backdrops(after)
}

export const backdropLooksOf = (theme: ThemeConfig) => ({ verse: backdropLookOf(resolveContentTheme(theme, 'verse')), song: backdropLookOf(resolveContentTheme(theme, 'song')) })

export function resolveBackdrop(state: DisplayState, kind: SceneKind, transparent: boolean): Backdrop {
  if (state.media) {
    const { url, fit, opacity } = state.media
    const looks = state.backdropLooks ?? backdropLooksOf(state.theme ?? {})
    // À vide, la scène est celle des versets : voir `resolveSceneTheme`.
    const look = kind === 'song' && !(state.mode === 'empty' && state.theme?.canvas) ? looks.song : looks.verse
    // Des effets différents pour les versets et les chants se fondent l'un dans l'autre ; une vidéo, elle, ne doit pas repartir du début.
    const key = isVideoUrl(url) || JSON.stringify(look) === JSON.stringify(looks.verse) ? url : `${url}:chant`
    return { key, own: true, background: '#000', media: { url, fit, opacity: opacity * look.opacity, ...(look.blur ? { blur: look.blur } : {}), ...(look.adjust ? { adjust: look.adjust } : {}) } }
  }
  const theme = resolveSceneTheme(state.noBackground ? { ...state, theme: withoutBackground(state.theme) } : state, kind)
  const plain = `fond:${kind === 'song' && state.theme?.song ? 'song' : 'verse'}`
  if (theme.canvas) {
    const fill = theme.canvas.background
    if (transparent) return { key: 'transparent', own: false, background: 'transparent', media: null }
    const media = fill.type === 'image' && fill.url ? { url: fill.url, fit: fill.fit, opacity: fill.opacity, blur: fill.imageBlur, adjust: fill.adjust } : null
    return { key: media?.url ?? plain, own: false, background: fillLayer(fill), media }
  }
  const style = resolveThemeForRender(theme)
  const media = style.backgroundImage ? { url: style.backgroundImage, fit: style.backgroundImageFit ?? 'cover', opacity: style.backgroundImageOpacity ?? 1, blur: style.backgroundImageBlur, adjust: style.backgroundImageAdjust } : null
  const background = transparent ? 'transparent' : style.backgroundGradient || style.backgroundColor
  return { key: media?.url ?? (transparent ? 'transparent' : plain), own: false, background, media }
}

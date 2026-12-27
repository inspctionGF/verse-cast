import { createTemplateCanvas } from './canvas.js'
import type { SongStyle, ThemeConfig } from './types.js'

export interface ThemePreset {
  id: string
  name: string
  theme: ThemeConfig
  builtin?: boolean
}

export const DEFAULT_THEME: ThemeConfig = {
  fontFamily: "'Segoe UI', system-ui, sans-serif",
  fontSize: 56,
  fontWeight: 400,
  lineHeight: 1.35,
  textColor: '#ffffff',
  referenceColor: '#c4b5fd',
  backgroundColor: '#0f0f14',
  textShadow: '0 2px 24px rgba(0,0,0,0.6)',
  transitionMs: 300,
  transitionType: 'fade',
  backgroundGradient: null,
  backgroundImage: null,
  backgroundImageFit: 'cover',
  backgroundImageOpacity: 1,
  backgroundImageBlur: null,
  backgroundImageAdjust: null,
  watermarkUrl: null,
  watermarkOpacity: 0.35,
  textAlign: 'center',
  watermarkPosition: 'bottom-left',
  outputTransparent: false,
  fontPreset: 'dm-sans',
  versePlacement: 'center',
  contentMaxWidth: 88,
  safePaddingX: 80,
  safePaddingY: 96,
  lowerThirdBar: false,
  lowerThirdBarOpacity: 0.55,
  lowerThirdBarColor: '#000000',
  referenceScale: 1,
  letterSpacing: 0,
  textShadowOffsetX: 0,
  textShadowOffsetY: 2,
  textShadowBlur: 24,
  textShadowOpacity: 0.6,
  textShadowColor: '#000000',
  showTranslationBadge: true,
  italic: false,
  uppercase: false,
  outlineWidth: 0,
  outlineColor: '#000000',
  secondaryColor: null,
  secondaryScale: 1,
  showReference: true,
  autoFit: true,
  canvas: null,
  song: null,
}

/** Style de chant d'un thème intégré : grand texte, sans titre, à partir du style des versets. */
function songStyle(verse: ThemeConfig, patch: Partial<SongStyle>): SongStyle {
  const { song: _song, outputTransparent: _transparent, ...style } = verse
  return { ...style, showReference: false, fontWeight: 700, lineHeight: 1.25, ...patch }
}

const WORSHIP: ThemeConfig = {
  ...DEFAULT_THEME,
  backgroundColor: '#0b1b2b',
  backgroundGradient: 'linear-gradient(160deg, #0b1b2b 0%, #143a4f 100%)',
  referenceColor: '#8fd3e8',
}

const BANNER: ThemeConfig = {
  ...DEFAULT_THEME,
  versePlacement: 'lower-bar',
  lowerThirdBar: true,
  lowerThirdBarOpacity: 0.72,
  fontSize: 42,
  textAlign: 'left',
  safePaddingY: 40,
}

const DAYLIGHT: ThemeConfig = {
  ...DEFAULT_THEME,
  backgroundColor: '#f4f1ea',
  textColor: '#1b1d22',
  referenceColor: '#8a3b1f',
  textShadowOpacity: 0,
  textShadow: '0px 0px 0px rgba(0, 0, 0, 0)',
}

export const BUILTIN_THEME_PRESETS: ThemePreset[] = [
  {
    id: 'default',
    name: 'Classique',
    builtin: true,
    theme: DEFAULT_THEME,
  },
  {
    id: 'midnight',
    name: 'Minuit',
    builtin: true,
    theme: {
      ...DEFAULT_THEME,
      backgroundColor: '#000000',
      referenceColor: '#a78bfa',
      textColor: '#f8fafc',
    },
  },
  {
    id: 'royal',
    name: 'Royal',
    builtin: true,
    theme: {
      ...DEFAULT_THEME,
      backgroundColor: '#1e1033',
      referenceColor: '#fcd34d',
      textColor: '#ffffff',
      fontSize: 54,
    },
  },
  {
    id: 'lent',
    name: 'Recueillement',
    builtin: true,
    theme: {
      ...DEFAULT_THEME,
      backgroundColor: '#17140f',
      referenceColor: '#d6bcfa',
      textColor: '#f5f0e8',
      fontSize: 50,
      lineHeight: 1.45,
    },
  },
  {
    id: 'chromakey',
    name: 'Chromakey OBS',
    builtin: true,
    theme: {
      ...DEFAULT_THEME,
      backgroundColor: '#00ff00',
      backgroundGradient: null,
      backgroundImage: null,
      textColor: '#ffffff',
      referenceColor: '#fef08a',
      textShadow: '0 2px 16px rgba(0,0,0,0.85)',
      fontSize: 54,
      outputTransparent: false,
    },
  },
  {
    id: 'louange',
    name: 'Louange',
    builtin: true,
    theme: {
      ...WORSHIP,
      song: songStyle(WORSHIP, {
        fontSize: 78,
        secondaryScale: 0.75,
        secondaryColor: '#a9dcec',
        backgroundGradient: 'linear-gradient(200deg, #3a1c4a 0%, #0f1c33 70%)',
      }),
    },
  },
  {
    id: 'bandeau',
    name: 'Bandeau vidéo',
    builtin: true,
    theme: {
      ...BANNER,
      song: songStyle(BANNER, {
        versePlacement: 'lower-third',
        lowerThirdBar: false,
        textAlign: 'center',
        fontSize: 60,
        outlineWidth: 3,
      }),
    },
  },
  {
    id: 'lumiere',
    name: 'Lumière',
    builtin: true,
    theme: { ...DAYLIGHT, song: songStyle(DAYLIGHT, { fontSize: 74, secondaryColor: '#8a3b1f', secondaryScale: 0.8 }) },
  },
  {
    id: 'retour-scene',
    name: 'Retour scène',
    builtin: true,
    theme: { ...DEFAULT_THEME, transitionMs: 0, canvas: createTemplateCanvas('scene') },
  },
  {
    id: 'horloge',
    name: 'Horloge',
    builtin: true,
    theme: { ...DEFAULT_THEME, canvas: createTemplateCanvas('horloge') },
  },
]

export function getThemePreset(id: string): ThemePreset | undefined {
  return BUILTIN_THEME_PRESETS.find((preset) => preset.id === id)
}

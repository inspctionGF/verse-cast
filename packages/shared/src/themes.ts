import type { ThemeConfig } from './types.js'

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
]

export function getThemePreset(id: string): ThemePreset | undefined {
  return BUILTIN_THEME_PRESETS.find((preset) => preset.id === id)
}

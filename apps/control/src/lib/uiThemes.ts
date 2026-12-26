/** Palettes d'interface façon tweakcn : chaque preset définit son sombre et son clair dans ui-themes.css. */

export type AppPreset = 'regie' | 'mineral' | 'solaris' | 'lavande'

export interface PresetSwatch {
  /** Fond, surface, texte et accent, dans le mode donné. */
  bg: string
  surface: string
  ink: string
  accent: string
}

export interface UiThemePreset {
  id: AppPreset
  name: string
  detail: string
  dark: PresetSwatch
  light: PresetSwatch
}

export const UI_THEMES: readonly UiThemePreset[] = [
  {
    id: 'regie',
    name: 'Régie',
    detail: 'Marine profonde et ivoire, accent bleu',
    dark: { bg: '#0b1529', surface: '#15294d', ink: '#e8eefb', accent: '#2563eb' },
    light: { bg: '#f5f1e6', surface: '#fffcf3', ink: '#201d15', accent: '#2563eb' },
  },
  {
    id: 'mineral',
    name: 'Minéral',
    detail: 'Monochrome net, façon Vercel',
    dark: { bg: '#0a0a0b', surface: '#17181c', ink: '#f2f2f3', accent: '#e8e8ea' },
    light: { bg: '#f4f4f6', surface: '#fdfdfe', ink: '#111113', accent: '#18181b' },
  },
  {
    id: 'solaris',
    name: 'Solaris',
    detail: 'Crème et bleu-vert, façon Solarized',
    dark: { bg: '#002b36', surface: '#0d4657', ink: '#eee8d5', accent: '#1f76b5' },
    light: { bg: '#fdf6e3', surface: '#fffbe9', ink: '#073642', accent: '#1f76b5' },
  },
  {
    id: 'lavande',
    name: 'Lavande',
    detail: 'Prune profonde et violet doux',
    dark: { bg: '#17121f', surface: '#28203a', ink: '#efeaf8', accent: '#7c4df0' },
    light: { bg: '#f6f4fb', surface: '#fdfcff', ink: '#241b38', accent: '#7c3aed' },
  },
]

export const DEFAULT_PRESET: AppPreset = 'regie'

export function isAppPreset(value: string | null): value is AppPreset {
  return UI_THEMES.some((preset) => preset.id === value)
}

import { DEFAULT_THEME } from './themes.js'

export function createEmptyDisplayState(): import('./types.js').DisplayState {
  return {
    mode: 'empty',
    layout: 'single',
    verses: [],
    theme: DEFAULT_THEME,
  }
}

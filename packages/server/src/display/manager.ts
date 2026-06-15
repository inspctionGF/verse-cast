import type { DisplayState, ThemeConfig, VersePayload } from '@verse-cast/shared'
import { DEFAULT_THEME, createEmptyDisplayState, normalizeThemeConfig } from '@verse-cast/shared'
import { getActiveTheme } from '../settings/themes.js'

interface VerseSnapshot {
  verses: VersePayload[]
  layout: 'single' | 'dual'
}

export class DisplayManager {
  private state: DisplayState = {
    ...createEmptyDisplayState(),
    theme: { ...DEFAULT_THEME, ...getActiveTheme() },
  }

  private lastVerseSnapshot: VerseSnapshot | null = null

  getState(): DisplayState {
    return structuredClone(this.state)
  }

  showVerses(verses: VersePayload[], layout: 'single' | 'dual' = 'single'): DisplayState {
    if (verses.length > 0) {
      this.lastVerseSnapshot = { verses, layout }
    }
    this.state = {
      ...this.state,
      mode: verses.length > 0 ? 'verse' : 'empty',
      layout,
      verses,
    }
    return this.getState()
  }

  flip(): DisplayState {
    if (this.state.mode === 'verse') {
      return this.setBlack()
    }
    if (this.state.mode === 'black') {
      return this.clear()
    }
    if (this.lastVerseSnapshot) {
      return this.showVerses(this.lastVerseSnapshot.verses, this.lastVerseSnapshot.layout)
    }
    return this.getState()
  }

  setBlack(): DisplayState {
    this.state = {
      ...this.state,
      mode: 'black',
      verses: [],
    }
    return this.getState()
  }

  clear(): DisplayState {
    this.state = {
      ...createEmptyDisplayState(),
      theme: { ...DEFAULT_THEME, ...getActiveTheme() },
    }
    return this.getState()
  }

  applyTheme(theme: ThemeConfig): DisplayState {
    this.state = {
      ...this.state,
      theme: normalizeThemeConfig(theme),
    }
    return this.getState()
  }
}

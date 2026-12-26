import { useSyncExternalStore } from 'react'

const KEYS = {
  translation: 'verse-cast:translation',
  dualMode: 'verse-cast:dual-mode',
  secondaryTranslation: 'verse-cast:secondary-translation',
  searchAll: 'verse-cast:search-all-translations',
  versesPerScreen: 'verse-cast:verses-per-screen',
} as const

/** Versets d'une plage montrés ensemble ; 0 = toute la plage sur un écran. */
export const VERSES_PER_SCREEN: readonly number[] = [1, 2, 3, 4, 5, 0]

function readString(key: string, fallback: string): string {
  try {
    const value = localStorage.getItem(key)
    if (value) return value
  } catch {
    /* localStorage indisponible */
  }
  return fallback
}

function readBool(key: string, fallback: boolean): boolean {
  try {
    const value = localStorage.getItem(key)
    if (value === '1') return true
    if (value === '0') return false
  } catch {
    /* localStorage indisponible */
  }
  return fallback
}

function writeString(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* localStorage indisponible */
  }
}

function writeBool(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? '1' : '0')
  } catch {
    /* localStorage indisponible */
  }
}

function readSettings() {
  const versesPerScreen = Number(readString(KEYS.versesPerScreen, '1'))
  return {
    translation: readString(KEYS.translation, 'LSG'),
    dualMode: readBool(KEYS.dualMode, false),
    secondaryTranslation: readString(KEYS.secondaryTranslation, 'KWK'),
    searchAllTranslations: readBool(KEYS.searchAll, false),
    versesPerScreen: VERSES_PER_SCREEN.includes(versesPerScreen) ? versesPerScreen : 1,
  }
}

type DeckSettings = ReturnType<typeof readSettings>

// Un seul état pour toute la page : les Préférences s'ouvrent par-dessus la régie, qui doit suivre aussitôt.
let settings = readSettings()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function change(patch: Partial<DeckSettings>) {
  settings = { ...settings, ...patch }
  listeners.forEach((listener) => listener())
}

const actions = {
  setTranslation(translation: string) {
    writeString(KEYS.translation, translation)
    change({ translation })
  },
  setDualMode(dualMode: boolean) {
    writeBool(KEYS.dualMode, dualMode)
    change({ dualMode })
  },
  setSecondaryTranslation(secondaryTranslation: string) {
    writeString(KEYS.secondaryTranslation, secondaryTranslation)
    change({ secondaryTranslation })
  },
  setSearchAllTranslations(searchAllTranslations: boolean) {
    writeBool(KEYS.searchAll, searchAllTranslations)
    change({ searchAllTranslations })
  },
  setVersesPerScreen(versesPerScreen: number) {
    writeString(KEYS.versesPerScreen, String(versesPerScreen))
    change({ versesPerScreen })
  },
}

export function useDeckSettings() {
  return { ...useSyncExternalStore(subscribe, () => settings), ...actions }
}

import { useCallback, useState } from 'react'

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

export function useDeckSettings() {
  const [translation, setTranslationState] = useState(() => readString(KEYS.translation, 'LSG'))
  const [dualMode, setDualModeState] = useState(() => readBool(KEYS.dualMode, false))
  const [secondaryTranslation, setSecondaryTranslationState] = useState(() =>
    readString(KEYS.secondaryTranslation, 'KWK'),
  )
  const [searchAllTranslations, setSearchAllTranslationsState] = useState(() =>
    readBool(KEYS.searchAll, false),
  )

  const [versesPerScreen, setVersesPerScreenState] = useState(() => {
    const stored = Number(readString(KEYS.versesPerScreen, '1'))
    return VERSES_PER_SCREEN.includes(stored) ? stored : 1
  })

  const setTranslation = useCallback((value: string) => {
    setTranslationState(value)
    writeString(KEYS.translation, value)
  }, [])

  const setDualMode = useCallback((value: boolean) => {
    setDualModeState(value)
    writeBool(KEYS.dualMode, value)
  }, [])

  const setSecondaryTranslation = useCallback((value: string) => {
    setSecondaryTranslationState(value)
    writeString(KEYS.secondaryTranslation, value)
  }, [])

  const setSearchAllTranslations = useCallback((value: boolean) => {
    setSearchAllTranslationsState(value)
    writeBool(KEYS.searchAll, value)
  }, [])

  const setVersesPerScreen = useCallback((value: number) => {
    setVersesPerScreenState(value)
    writeString(KEYS.versesPerScreen, String(value))
  }, [])

  return {
    translation,
    setTranslation,
    dualMode,
    setDualMode,
    secondaryTranslation,
    setSecondaryTranslation,
    searchAllTranslations,
    setSearchAllTranslations,
    versesPerScreen,
    setVersesPerScreen,
  }
}

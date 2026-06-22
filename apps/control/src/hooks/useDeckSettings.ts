import { useCallback, useState } from 'react'

const KEYS = {
  translation: 'verse-cast:translation',
  dualMode: 'verse-cast:dual-mode',
  secondaryTranslation: 'verse-cast:secondary-translation',
  searchAll: 'verse-cast:search-all-translations',
} as const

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

  return {
    translation,
    setTranslation,
    dualMode,
    setDualMode,
    secondaryTranslation,
    setSecondaryTranslation,
    searchAllTranslations,
    setSearchAllTranslations,
  }
}

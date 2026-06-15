import { useEffect, useState } from 'react'
import type { SearchResult, VersePayload, VerseResult } from '@verse-cast/shared'
import { fetchVersePreview } from '../lib/api'
import type { VerseSelectionOptions } from '../lib/verse-utils'
import { resolveSelectionDisplay } from '../lib/verse-utils'

interface PendingPreview {
  verses: VersePayload[]
  layout: 'single' | 'dual'
}

export function usePendingVerse(
  selectedVerse: SearchResult | VerseResult | null,
  translation: string,
  dualMode: boolean,
  secondaryTranslation: string,
  selectionOptions: VerseSelectionOptions | null = null,
) {
  const [pendingPreview, setPendingPreview] = useState<PendingPreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!selectedVerse) {
      setPendingPreview(null)
      setLoading(false)
      setError(null)
      return
    }

    const { translationCode, dual, secondaryTranslation: secondary } = resolveSelectionDisplay(
      selectedVerse,
      translation,
      dualMode,
      secondaryTranslation,
      selectionOptions,
    )

    let cancelled = false
    setLoading(true)
    setError(null)

    fetchVersePreview(selectedVerse.reference, translationCode, {
      dual,
      secondaryTranslation: secondary,
    })
      .then((data) => {
        if (cancelled) return
        setPendingPreview(data)
      })
      .catch((err) => {
        if (cancelled) return
        setPendingPreview(null)
        setError(err instanceof Error ? err.message : 'Impossible de charger le verset.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [selectedVerse, translation, dualMode, secondaryTranslation, selectionOptions])

  return { pendingPreview, loading, error }
}

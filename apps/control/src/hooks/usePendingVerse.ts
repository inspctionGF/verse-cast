import { useEffect, useState } from 'react'
import type { VersePayload } from '@verse-cast/shared'
import { fetchVersePreview } from '../lib/api'

export interface PendingVerseRequest {
  reference: string
  translation: string
  dual: boolean
  secondaryTranslation?: string
}

interface PendingPreview {
  verses: VersePayload[]
  layout: 'single' | 'dual'
}

export function usePendingVerse(request: PendingVerseRequest | null) {
  const [pendingPreview, setPendingPreview] = useState<PendingPreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const reference = request?.reference
  const translation = request?.translation ?? ''
  const dual = request?.dual ?? false
  const secondaryTranslation = request?.secondaryTranslation

  useEffect(() => {
    setError(null)
    if (!reference) {
      setPendingPreview(null)
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    fetchVersePreview(reference, translation, { dual, secondaryTranslation })
      .then((data) => {
        if (!cancelled) setPendingPreview(data)
      })
      .catch((err: unknown) => {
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
  }, [reference, translation, dual, secondaryTranslation])

  return { pendingPreview, loading, error }
}

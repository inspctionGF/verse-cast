import { useEffect, useState } from 'react'
import type { SongCue, VersePayload } from '@verse-cast/shared'
import { fetchVersePreview } from '../lib/api'

export interface PendingVerseRequest {
  reference: string
  translation: string
  dual: boolean
  secondaryTranslation?: string
  song?: SongCue
  /** Sortie dont l'aperçu suit le nombre de lignes. */
  stage?: string
  /** Change quand le contenu du chant est modifié : l'aperçu est alors rechargé. */
  revision?: string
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
  const songId = request?.song?.id
  const slide = request?.song?.slide ?? 0
  const stage = request?.stage
  const revision = request?.revision

  useEffect(() => {
    setError(null)
    if (!reference) {
      setPendingPreview(null)
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    fetchVersePreview(reference, translation, {
      dual,
      secondaryTranslation,
      song: songId ? { id: songId, slide } : undefined,
      stage,
    })
      .then((data) => {
        if (!cancelled) setPendingPreview(data)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setPendingPreview(null)
        setError(err instanceof Error ? err.message : 'Impossible de charger l’aperçu.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [reference, translation, dual, secondaryTranslation, songId, slide, stage, revision])

  return { pendingPreview, loading, error }
}

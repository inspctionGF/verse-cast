import { useCallback, useState } from 'react'
import type { CompanionPreviewItem, VersePayload } from '@verse-cast/shared'
import {
  companionDisplay,
  companionPreview,
} from '../lib/companion-api'
import { companionHaptic, getVerseStepCandidates } from '../lib/companion-verse-utils'

interface UseCompanionRemoteOptions {
  token: string | null
  translation: string
  dualMode: boolean
  secondaryTranslation: string
  onActionError?: (message: string | null) => void
}

export function useCompanionRemote({
  token,
  translation,
  dualMode,
  secondaryTranslation,
  onActionError,
}: UseCompanionRemoteOptions) {
  const [preview, setPreview] = useState<CompanionPreviewItem | null>(null)
  const [previewVerses, setPreviewVerses] = useState<VersePayload[] | null>(null)
  const [previewLayout, setPreviewLayout] = useState<'single' | 'dual'>('single')
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [takeBusy, setTakeBusy] = useState(false)

  const resolvePreviewOptions = useCallback(
    (item: CompanionPreviewItem) => ({
      translation: item.translation,
      dual: item.dual,
      secondaryTranslation: item.secondaryTranslation,
    }),
    [],
  )

  const armPreview = useCallback(
    async (item: CompanionPreviewItem) => {
      if (!token) return false

      setPreviewLoading(true)
      setPreviewError(null)
      onActionError?.(null)

      try {
        const { dual, secondaryTranslation: secondary } = resolvePreviewOptions(item)
        const result = await companionPreview(
          token,
          item.reference,
          item.translation,
          dual,
          secondary,
          item.song,
        )

        if (!result) {
          setPreviewError(item.song ? 'Chant introuvable.' : 'Référence introuvable.')
          return false
        }

        setPreview(item)
        setPreviewVerses(result.verses)
        setPreviewLayout(result.layout)
        companionHaptic(8)
        return true
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Prévisualisation impossible.'
        setPreviewError(message)
        onActionError?.(message)
        return false
      } finally {
        setPreviewLoading(false)
      }
    },
    [token, resolvePreviewOptions, onActionError],
  )

  const armPreviewFromDefaults = useCallback(
    async (reference: string, itemTranslation?: string) => {
      return armPreview({
        reference,
        translation: itemTranslation ?? translation,
        dual: dualMode,
        secondaryTranslation: dualMode ? secondaryTranslation : undefined,
      })
    },
    [armPreview, translation, dualMode, secondaryTranslation],
  )

  const clearPreview = useCallback(() => {
    setPreview(null)
    setPreviewVerses(null)
    setPreviewLayout('single')
    setPreviewError(null)
  }, [])

  const takePreview = useCallback(async () => {
    if (!token || !preview) return false

    setTakeBusy(true)
    onActionError?.(null)

    try {
      const { dual, secondaryTranslation: secondary } = resolvePreviewOptions(preview)
      await companionDisplay(
        token,
        preview.reference,
        preview.translation,
        dual,
        secondary,
        preview.song,
      )
      companionHaptic([12, 40, 12])
      clearPreview()
      return true
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Envoi impossible.'
      onActionError?.(message)
      return false
    } finally {
      setTakeBusy(false)
    }
  }, [token, preview, resolvePreviewOptions, clearPreview, onActionError])

  const stepVerse = useCallback(
    async (direction: 'prev' | 'next', baseReference: string) => {
      if (!token) return false

      if (preview?.song) {
        const slide = preview.song.slide + (direction === 'next' ? 1 : -1)
        const song = { ...preview.song, slide }
        const result = slide < 0 ? null : await companionPreview(token, baseReference, '', preview.dual, undefined, song)
        if (!result) return false
        setPreview({ ...preview, reference: result.reference, song })
        setPreviewVerses(result.verses)
        setPreviewLayout(result.layout)
        companionHaptic(6)
        return true
      }

      const candidates = getVerseStepCandidates(baseReference, direction)
      if (candidates.length === 0) return false

      setPreviewLoading(true)
      setPreviewError(null)

      try {
        for (const candidate of candidates) {
          const item: CompanionPreviewItem = {
            reference: candidate,
            translation: preview?.translation ?? translation,
            dual: preview?.dual ?? dualMode,
            secondaryTranslation:
              (preview?.dual ?? dualMode)
                ? preview?.secondaryTranslation ?? secondaryTranslation
                : undefined,
          }
          const { dual, secondaryTranslation: secondary } = resolvePreviewOptions(item)
          const result = await companionPreview(
            token,
            candidate,
            item.translation,
            dual,
            secondary,
          )
          if (result) {
            setPreview(item)
            setPreviewVerses(result.verses)
            setPreviewLayout(result.layout)
            companionHaptic(6)
            return true
          }
        }
        return false
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Navigation impossible.'
        setPreviewError(message)
        return false
      } finally {
        setPreviewLoading(false)
      }
    },
    [
      token,
      preview,
      translation,
      dualMode,
      secondaryTranslation,
      resolvePreviewOptions,
    ],
  )

  return {
    preview,
    previewVerses,
    previewLayout,
    previewLoading,
    previewError,
    takeBusy,
    armPreview,
    armPreviewFromDefaults,
    clearPreview,
    takePreview,
    stepVerse,
  }
}

import { useEffect, useRef, useState } from 'react'
import type { QueuedVerse } from '@verse-cast/shared'
import { fetchVersePreview } from '../lib/api'

/** Texte de chaque élément du déroulé, chargé une seule fois par élément. */
export function useQueueExcerpts(queue: QueuedVerse[]): Record<string, string> {
  const [excerpts, setExcerpts] = useState<Record<string, string>>({})
  const requested = useRef(new Set<string>())

  useEffect(() => {
    for (const item of queue) {
      if (requested.current.has(item.id)) continue
      requested.current.add(item.id)
      if (item.card) {
        const { card } = item
        setExcerpts((current) => ({ ...current, [item.id]: card.text }))
        continue
      }
      fetchVersePreview(item.reference, item.translation, { song: item.song })
        .then((data) => {
          const text = data.verses.map((verse) => verse.text).join(' ')
          setExcerpts((current) => ({ ...current, [item.id]: text }))
        })
        .catch(() => {
          setExcerpts((current) => ({ ...current, [item.id]: item.song ? 'Chant supprimé' : 'Introuvable dans cette traduction' }))
        })
    }
  }, [queue])

  return excerpts
}

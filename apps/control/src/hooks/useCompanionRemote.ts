import { useCallback, useState } from 'react'
import type { CompanionPreviewItem, VersePayload } from '@verse-cast/shared'
import { companionDisplay, companionPreview } from '../lib/companion-api'
import { companionHaptic, getVerseStepCandidates } from '../lib/companion-verse-utils'

export interface CompanionItem extends CompanionPreviewItem {
  /** Écrans suivants du même passage. */
  rest?: string[]
  /** Élément du déroulé : il en sort une fois projeté. */
  queueId?: string
  stageIds?: string[]
}

interface Prepared {
  item: CompanionItem
  verses: VersePayload[]
}

interface CompanionRemoteOptions {
  token: string
  /** Un choix part aussitôt à l'écran, sans passer par l'aperçu. */
  direct: boolean
  onError: (message: string | null) => void
  onSent: (item: CompanionItem) => Promise<void>
}

/** Ce qui est prêt, ce qui part, et ce qui vient après : les règles de la régie, depuis un téléphone. */
export function useCompanionRemote({ token, direct, onError, onSent }: CompanionRemoteOptions) {
  const [prepared, setPrepared] = useState<Prepared | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(
    async (item: CompanionItem): Promise<Prepared | null> => {
      const found = await companionPreview(token, item.reference, item.translation, item.dual, item.secondaryTranslation, item.song, item.card)
      return found && { item: { ...item, reference: item.song ? found.reference : item.reference }, verses: found.verses }
    },
    [token],
  )

  /** Diapositive ou verset voisin ; `null` au bout du chant ou du livre. */
  const neighbour = useCallback(
    async ({ reference, translation, dual, secondaryTranslation, song, card, rest = [] }: CompanionItem, direction: 'prev' | 'next') => {
      if (card) return null
      const base = { translation, dual, secondaryTranslation }
      if (song) {
        const slide = song.slide + (direction === 'next' ? 1 : -1)
        return slide < 0 ? null : load({ ...base, reference, song: { id: song.id, slide } })
      }
      if (direction === 'next' && rest[0]) return load({ ...base, reference: rest[0], rest: rest.slice(1) })
      for (const candidate of getVerseStepCandidates(reference, direction)) {
        const found = await load({ ...base, reference: candidate })
        if (found) return found
      }
      return null
    },
    [load],
  )

  const run = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true)
      onError(null)
      try {
        await action()
      } catch (cause) {
        onError(cause instanceof Error ? cause.message : 'Action impossible.')
      } finally {
        setBusy(false)
      }
    },
    [onError],
  )

  const display = useCallback(
    async (item: CompanionItem) => {
      await companionDisplay(token, item)
      companionHaptic([12, 40, 12])
      await onSent(item)
      // La lecture continue : la suite se prépare seule. Un élément du déroulé rend la main au suivant du déroulé.
      const continues = !direct && (item.song || item.rest?.length || !item.queueId)
      setPrepared(continues ? await neighbour(item, 'next').catch(() => null) : null)
    },
    [token, direct, neighbour, onSent],
  )

  const prepare = (item: CompanionItem) =>
    run(async () => {
      const found = await load(item)
      if (!found) throw new Error(item.card ? 'Ce média n’est plus dans la médiathèque.' : item.song ? 'Ce chant n’est plus dans la bibliothèque.' : `${item.reference} n’existe pas en ${item.translation}.`)
      setPrepared(found)
      companionHaptic(8)
    })

  const choose = (item: CompanionItem) => (direct ? run(() => display(item)) : prepare(item))

  const step = (from: CompanionItem, direction: 'prev' | 'next') =>
    run(async () => {
      const found = await neighbour(from, direction)
      if (!found) throw new Error(direction === 'next' ? 'C’est la fin.' : 'C’est le début.')
      if (direct) await display(found.item)
      else setPrepared(found)
    })

  return {
    prepared,
    busy,
    choose,
    prepare,
    step,
    take: () => run(async () => void (prepared && (await display(prepared.item)))),
    clear: () => setPrepared(null),
  }
}

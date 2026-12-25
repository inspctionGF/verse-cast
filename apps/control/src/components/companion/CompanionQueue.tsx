import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import type { HistoryEntry, QueuedVerse, ServiceAgendaSummary } from '@verse-cast/shared'
import type { CompanionItem } from '../../hooks/useCompanionRemote'
import { fetchAgendas } from '../../lib/api'
import { formatRelativeTime } from '../../lib/companion-verse-utils'
import { useDialogs } from '../dialogs/DialogsProvider'
import { CompanionRow } from './CompanionRow'

interface CompanionQueueProps {
  queue: QueuedVerse[]
  history: HistoryEntry[]
  disabled: boolean
  /** Élément du déroulé en aperçu. */
  preparedId?: string
  onPick: (item: CompanionItem) => void
  onRemove: (id: string) => void
  onLoadAgenda: (id: string) => void
}

const versions = (item: Pick<QueuedVerse, 'translation' | 'secondaryTranslation'> & { dual?: boolean }) =>
  [item.translation, item.dual ? item.secondaryTranslation : ''].filter(Boolean).join(' + ')

/** Le culte dans l'ordre, ce qui est déjà passé, et les agendas préparés. */
export function CompanionQueue({ queue, history, disabled, preparedId, onPick, onRemove, onLoadAgenda }: CompanionQueueProps) {
  const { confirm } = useDialogs()
  const [agendas, setAgendas] = useState<ServiceAgendaSummary[]>([])

  useEffect(() => {
    fetchAgendas()
      .then((data) => setAgendas(data.agendas.filter((agenda) => !agenda.template)))
      .catch(console.error)
  }, [])

  async function loadAgenda(agenda: ServiceAgendaSummary) {
    const accepted =
      queue.length === 0 ||
      (await confirm({
        title: `Charger « ${agenda.name} » ?`,
        message: `Il remplacera le déroulé actuel (${queue.length} élément${queue.length > 1 ? 's' : ''}).`,
        confirmLabel: 'Remplacer',
        danger: true,
      }))
    if (accepted) onLoadAgenda(agenda.id)
  }

  return (
    <>
      <section>
        <h2>Déroulé</h2>
        {queue.length > 0 ? (
          <ul>
            {queue.map((item, index) => (
              <CompanionRow
                key={item.id}
                mark={index + 1}
                title={item.reference}
                text={[item.note, item.section, item.card ? (item.card.media ? 'Média' : 'Annonce') : item.song ? 'Chant' : versions(item)].filter(Boolean).join(' · ')}
                state={preparedId === item.id ? 'preview' : undefined}
                disabled={disabled}
                onPick={() => {
                  const { id, reference, translation, dual, secondaryTranslation, song, card, stageIds } = item
                  onPick({ reference, translation, dual, secondaryTranslation, song, card, stageIds, queueId: id })
                }}
                action={
                  <button type="button" disabled={disabled} aria-label={`Retirer ${item.reference} du déroulé`} onClick={() => onRemove(item.id)}>
                    <X className="rg-icon-lg" aria-hidden="true" />
                  </button>
                }
              />
            ))}
          </ul>
        ) : (
          <p className="cp-empty">Le déroulé est vide. Ajoutez des versets et des chants avec le bouton à droite de chaque ligne.</p>
        )}
      </section>

      {agendas.length > 0 ? (
        <section>
          <h2>Services</h2>
          <ul>
            {agendas.map((agenda) => (
              <CompanionRow
                key={agenda.id}
                mark=""
                title={agenda.name}
                text={`${agenda.itemCount} élément${agenda.itemCount > 1 ? 's' : ''}`}
                disabled={disabled || agenda.itemCount === 0}
                onPick={() => void loadAgenda(agenda)}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {history.length > 0 ? (
        <section>
          <h2>Déjà projetés</h2>
          <ul>
            {history.map((entry) => (
              <CompanionRow
                key={entry.id}
                isSong={Boolean(entry.song)}
                title={entry.reference}
                text={[versions(entry), formatRelativeTime(entry.displayedAt)].filter(Boolean).join(', ')}
                disabled={disabled}
                onPick={() =>
                  onPick({
                    reference: entry.reference,
                    translation: entry.translation,
                    dual: Boolean(entry.dual),
                    secondaryTranslation: entry.secondaryTranslation,
                    song: entry.song,
                    card: entry.card,
                  })
                }
              />
            ))}
          </ul>
        </section>
      ) : null}
    </>
  )
}

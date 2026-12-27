import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Trash2 } from 'lucide-react'
import type { JournalEntry, JournalSource } from '@verse-cast/shared'
import { clearJournal, fetchJournal } from '../../lib/api'
import { CopyButton } from './layout'

const SOURCES: Record<JournalSource, string> = { regie: 'Régie', telephone: 'Téléphone', osc: 'OSC' }
const timeOf = (at: number) => new Date(at).toLocaleTimeString('fr')

/** Qui a fait quoi pendant le culte, le plus récent en premier. */
export function JournalGroup() {
  const [entries, setEntries] = useState<JournalEntry[] | null>(null)
  const [failed, setFailed] = useState(false)

  const reload = useCallback(() => {
    setFailed(false)
    fetchJournal().then(
      (result) => setEntries(result.entries),
      () => setFailed(true),
    )
  }, [])
  useEffect(reload, [reload])

  const text = (entries ?? []).map(({ at, source, action, detail }) => [timeOf(at), SOURCES[source], action, detail].filter(Boolean).join('\t')).join('\n')

  return (
    <section className="pf-group">
      <h2>Journal des actions</h2>
      <p className="pf-hint">Envois, écrans noirs et changements depuis l’ouverture de VerseCast. Il n’est pas enregistré.</p>
      <div className="pf-actions pf-journal-actions">
        <button type="button" className="rg-btn" onClick={reload}>
          <RefreshCw className="rg-icon-sm" aria-hidden="true" />
          Actualiser
        </button>
        {entries?.length ? (
          <>
            <CopyButton value={text} label="le journal" />
            <button type="button" className="rg-btn rg-btn-quiet" onClick={() => void clearJournal().then(reload, () => setFailed(true))}>
              <Trash2 className="rg-icon-sm" aria-hidden="true" />
              Effacer
            </button>
          </>
        ) : null}
      </div>
      {failed ? (
        <p className="pf-error" role="alert">
          Le journal n’a pas pu être lu.
        </p>
      ) : entries?.length ? (
        <div className="pf-table pf-journal vc-scroll" tabIndex={0} role="region" aria-label="Journal des actions">
          <table>
            <thead>
              <tr>
                <th scope="col">Heure</th>
                <th scope="col">Depuis</th>
                <th scope="col">Action</th>
                <th scope="col">À l’antenne</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, index) => (
                <tr key={entries.length - index}>
                  <td>{timeOf(entry.at)}</td>
                  <td>{SOURCES[entry.source]}</td>
                  <td>{entry.action}</td>
                  <td>{entry.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : entries ? (
        <p className="pf-hint">Aucune action pour l’instant.</p>
      ) : null}
    </section>
  )
}

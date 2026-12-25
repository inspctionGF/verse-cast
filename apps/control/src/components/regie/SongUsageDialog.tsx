import { useEffect, useRef, useState } from 'react'
import { Download, X } from 'lucide-react'
import type { SongUsage } from '@verse-cast/shared'
import { fetchSongUsage, songUsageCsvUrl } from '../../lib/api'

const PERIODS = [
  { days: 30, label: '30 jours' },
  { days: 90, label: '3 mois' },
  { days: 183, label: '6 mois' },
  { days: 365, label: '1 an' },
] as const

const DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })

/** Chants projetés sur une période, pour la déclaration CCLI. */
export function SongUsageDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [days, setDays] = useState<number>(90)
  const [songs, setSongs] = useState<SongUsage[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])

  useEffect(() => {
    let cancelled = false
    setError(null)
    fetchSongUsage(days)
      .then((data) => {
        if (!cancelled) setSongs(data.songs)
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'Rapport indisponible.')
      })
    return () => {
      cancelled = true
    }
  }, [days])

  return (
    <dialog ref={ref} className="rg-dialog rg-usage" aria-labelledby="rg-usage-title" onClose={onClose}>
      <div className="rg-dialog-body">
        <header>
          <h2 id="rg-usage-title">Chants utilisés</h2>
          <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={() => ref.current?.close()}>
            <X className="rg-icon" />
          </button>
        </header>
        <div className="rg-design-row">
          <div className="rg-segment rg-segment-sm" role="group" aria-label="Période">
            {PERIODS.map((period) => (
              <button key={period.days} type="button" aria-pressed={days === period.days} onClick={() => setDays(period.days)}>
                {period.label}
              </button>
            ))}
          </div>
          <span className="rg-spacer" />
          <a className="rg-btn" href={songUsageCsvUrl(days)} download="chants-utilises.csv">
            <Download className="rg-icon-sm" aria-hidden="true" />
            Exporter pour Excel
          </a>
        </div>
        {error ? <p className="rg-error-text">{error}</p> : null}
        {songs?.length === 0 ? (
          <p className="rg-empty">Aucun chant projeté sur cette période.</p>
        ) : (
          <div className="rg-usage-table vc-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Chant</th>
                  <th scope="col">N° CCLI</th>
                  <th scope="col">Cultes</th>
                  <th scope="col">Dernière fois</th>
                </tr>
              </thead>
              <tbody>
                {songs?.map((song) => (
                  <tr key={song.id}>
                    <th scope="row">
                      {song.title}
                      {song.author ? <small>{song.author}</small> : null}
                    </th>
                    <td className="rg-mono">{song.ccli ?? '—'}</td>
                    <td className="rg-mono">{song.uses}</td>
                    <td>{DATE.format(song.lastUsedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </dialog>
  )
}

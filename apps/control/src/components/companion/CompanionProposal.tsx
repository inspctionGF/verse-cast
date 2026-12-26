import { useEffect, useRef, useState, type FormEvent } from 'react'
import { proposeCompanionSong } from '../../lib/companion-api'

/** Propose un chant à la régie, qui le relit avant de l'ajouter à la bibliothèque. */
export function CompanionProposal({ token, onClose }: { token: string; onClose: (sent: boolean) => void }) {
  const [title, setTitle] = useState('')
  const [lyrics, setLyrics] = useState('')
  const [from, setFrom] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<HTMLFormElement>(null)

  // La liste des chants a pu être défilée : le formulaire s'ouvre sur son titre.
  useEffect(() => ref.current?.scrollIntoView(), [])

  async function send(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await proposeCompanionSong(token, { title, lyrics, from })
      onClose(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Envoi impossible.')
      setBusy(false)
    }
  }

  return (
    <form ref={ref} className="cp-proposal" onSubmit={(event) => void send(event)}>
      <h2>Proposer un chant</h2>
      <p>La régie le relira avant de l’ajouter. Rien ne part à l’écran.</p>
      <label>
        Titre
        <input required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <label>
        Paroles
        <textarea required maxLength={20_000} rows={9} value={lyrics} placeholder="Une ligne vide change de diapositive." onChange={(event) => setLyrics(event.target.value)} />
      </label>
      <label>
        Votre nom
        <input maxLength={60} value={from} onChange={(event) => setFrom(event.target.value)} />
      </label>
      {error ? <p role="alert">{error}</p> : null}
      <div>
        <button type="button" className="cp-chip" disabled={busy} onClick={() => onClose(false)}>
          Annuler
        </button>
        <button type="submit" className="cp-chip" data-main disabled={busy || !title.trim() || !lyrics.trim()}>
          {busy ? 'Envoi…' : 'Envoyer à la régie'}
        </button>
      </div>
    </form>
  )
}

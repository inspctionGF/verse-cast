import { useState, type ReactNode } from 'react'

const PIN_LENGTH = 6

/** Écran d'accueil du téléphone : un message, et au plus une action. */
export function CompanionGate({ title, message, children }: { title: string; message: string; children?: ReactNode }) {
  return (
    <main className="cp-gate">
      <p className="cp-brand">
        Verse<b>Cast</b>
      </p>
      <h1>{title}</h1>
      <p>{message}</p>
      {children}
    </main>
  )
}

interface CompanionPinProps {
  error: string | null
  onSubmit: (pin: string) => Promise<boolean>
}

/** Un seul champ : le collage et le remplissage automatique marchent, et le sixième chiffre valide. */
export function CompanionPin({ error, onSubmit }: CompanionPinProps) {
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(value: string) {
    setBusy(true)
    const accepted = await onSubmit(value)
    if (accepted) return
    setBusy(false)
    setPin('')
  }

  return (
    <CompanionGate title="Entrez le code" message="La régie le crée dans Préférences, Appareils.">
      <label className="cp-pin">
        <span className="sr-only">Code à {PIN_LENGTH} chiffres</span>
        <input
          autoFocus
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={PIN_LENGTH}
          readOnly={busy}
          value={pin}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby="cp-pin-status"
          onChange={(event) => {
            const next = event.target.value.replace(/\D/g, '').slice(0, PIN_LENGTH)
            setPin(next)
            if (next.length === PIN_LENGTH) void submit(next)
          }}
        />
        <span aria-hidden="true">
          {Array.from({ length: PIN_LENGTH }, (_, index) => (
            <span key={index} data-current={index === Math.min(pin.length, PIN_LENGTH - 1) || undefined}>
              {pin[index]}
            </span>
          ))}
        </span>
      </label>
      <p id="cp-pin-status" role="status" data-error={(error && !busy) || undefined}>
        {busy ? 'Connexion…' : error}
      </p>
    </CompanionGate>
  )
}

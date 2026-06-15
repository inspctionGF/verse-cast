import { useCallback, useEffect, useState } from 'react'
import { Copy, KeyRound, RefreshCw, Smartphone } from 'lucide-react'
import { fetchCompanionStatus, setupCompanion } from '../lib/companion-api'

interface CompanionSetupPanelProps {
  companionUrl?: string
  onCopy?: (key: string, value: string) => void
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

export function CompanionSetupPanel({ companionUrl, onCopy }: CompanionSetupPanelProps) {
  const [enabled, setEnabled] = useState(false)
  const [activeSessions, setActiveSessions] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [revealedPin, setRevealedPin] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const status = await fetchCompanionStatus()
    setEnabled(status.enabled)
    setActiveSessions(status.activeSessions)
  }, [])

  useEffect(() => {
    void refresh()
      .catch(() => setEnabled(false))
      .finally(() => setLoading(false))
  }, [refresh])

  async function handleToggle() {
    setBusy(true)
    setError(null)
    try {
      const result = await setupCompanion({ enabled: !enabled })
      setEnabled(result.enabled)
      if (result.pin) setRevealedPin(result.pin)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Configuration impossible.')
    } finally {
      setBusy(false)
    }
  }

  async function handleRegenerate() {
    setBusy(true)
    setError(null)
    try {
      const result = await setupCompanion({ enabled: true, regenerate: true })
      if (result.pin) setRevealedPin(result.pin)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Régénération impossible.')
    } finally {
      setBusy(false)
    }
  }

  async function handleCopyPin() {
    if (!revealedPin) return
    const ok = await copyText(revealedPin)
    if (ok) onCopy?.('companion-pin', revealedPin)
  }

  async function handleCopyUrl() {
    if (!companionUrl) return
    const ok = await copyText(companionUrl)
    if (ok) onCopy?.('companion', companionUrl)
  }

  if (loading) {
    return <p className="vc-broadcast-loading">Chargement du compagnon…</p>
  }

  return (
    <div className="vc-companion-setup">
      <div className="vc-companion-setup-header">
        <Smartphone className="h-4 w-4 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
        <div>
          <p className="vc-broadcast-link-label">Compagnon téléphone</p>
          <p className="vc-companion-setup-hint">
            Permet à un membre de l&apos;équipe de contrôler la projection depuis son mobile (PIN requis).
          </p>
        </div>
      </div>

      {companionUrl ? (
        <div className="vc-broadcast-link-row">
          <div className="vc-broadcast-link-copy">
            <p className="vc-broadcast-link-label">Lien compagnon</p>
            <p className="vc-broadcast-link-url">{companionUrl}</p>
          </div>
          <button type="button" className="vc-broadcast-copy-btn" aria-label="Copier le lien compagnon" onClick={() => void handleCopyUrl()}>
            <Copy className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      ) : null}

      <div className="vc-companion-setup-actions">
        <button
          type="button"
          className={`vc-companion-setup-toggle${enabled ? ' vc-companion-setup-toggle-on' : ''}`}
          disabled={busy}
          onClick={() => void handleToggle()}
        >
          {enabled ? 'Compagnon activé' : 'Activer le compagnon'}
        </button>
        {enabled ? (
          <button type="button" className="vc-companion-setup-regen" disabled={busy} onClick={() => void handleRegenerate()}>
            <RefreshCw className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            Nouveau PIN
          </button>
        ) : null}
      </div>

      {enabled && activeSessions > 0 ? (
        <p className="vc-companion-setup-sessions">{activeSessions} session(s) mobile active(s)</p>
      ) : null}

      {revealedPin ? (
        <div className="vc-companion-pin-reveal">
          <KeyRound className="h-4 w-4 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
          <div className="vc-companion-pin-reveal-copy">
            <p className="vc-companion-pin-reveal-label">Code PIN à communiquer</p>
            <p className="vc-companion-pin-reveal-code">{revealedPin}</p>
          </div>
          <button type="button" className="vc-broadcast-copy-btn" aria-label="Copier le PIN" onClick={() => void handleCopyPin()}>
            <Copy className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        </div>
      ) : null}

      {error ? <p className="vc-companion-error">{error}</p> : null}
    </div>
  )
}

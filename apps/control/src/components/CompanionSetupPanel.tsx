import { useCallback, useEffect, useState } from 'react'
import { fetchCompanionStatus, setupCompanion } from '../lib/companion-api'
import { CopyButton, LinkRow, SettingRow } from './preferences/layout'
import { Switch } from './regie/Switch'

/** Active le compagnon et montre son code. Le code n'est lisible qu'au moment où il est créé. */
export function CompanionSetupPanel({ companionUrl }: { companionUrl?: string }) {
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [sessions, setSessions] = useState(0)
  const [busy, setBusy] = useState(false)
  const [pin, setPin] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const status = await fetchCompanionStatus()
    setEnabled(status.enabled)
    setSessions(status.activeSessions)
  }, [])

  useEffect(() => {
    refresh().catch(() => setEnabled(false))
  }, [refresh])

  async function setup(options: Parameters<typeof setupCompanion>[0]) {
    setBusy(true)
    setError(null)
    try {
      const result = await setupCompanion(options)
      setPin(result.pin ?? null)
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Réglage impossible.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <SettingRow
        label="Compagnon téléphone"
        hint={
          enabled
            ? sessions > 0
              ? `${sessions} téléphone${sessions > 1 ? 's connectés' : ' connecté'}`
              : 'Aucun téléphone connecté'
            : 'Piloter la projection depuis un téléphone, avec un code'
        }
      >
        <Switch checked={Boolean(enabled)} disabled={busy || enabled === null} label="Activer le compagnon téléphone" onChange={(value) => void setup({ enabled: value })} />
      </SettingRow>
      {enabled ? (
        <>
          <SettingRow label="Code" hint={pin ? 'Notez-le : il ne sera plus affiché ensuite' : 'Déjà créé. Un nouveau code remplace l’ancien'}>
            <div className="pf-actions">
              {pin ? <strong className="pf-pin">{pin}</strong> : null}
              {pin ? <CopyButton value={pin} label="le code" /> : null}
              <button type="button" className="rg-btn" disabled={busy} onClick={() => void setup({ enabled: true, regenerate: true })}>
                Nouveau code
              </button>
            </div>
          </SettingRow>
          {companionUrl ? <LinkRow qr label="Adresse à ouvrir sur le téléphone" url={companionUrl} /> : null}
        </>
      ) : null}
      {error ? (
        <p className="pf-error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  )
}

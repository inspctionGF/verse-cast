import { useEffect, useRef, useState } from 'react'
import { RefreshCw, RotateCcw } from 'lucide-react'
import { NDI_TRADEMARK, NDI_URL, type NdiRuntimeState } from '@verse-cast/shared'
import { fetchNdiState, setNdiEnabled, updatePreferences } from '../../lib/api'
import { useNdiState } from '../../hooks/useNdiState'
import { useVerseCastDesktop } from '../../hooks/useVerseCastDesktop'
import { Switch } from '../regie/Switch'
import { SettingGroup, SettingRow } from './layout'

const POLL_MS = 3000
const RESTART_SETTLE_MS = 1500
const HEAL_DELAY_MS = 2000

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

function sourceState(state: NdiRuntimeState): string {
  if (state.running) return 'Diffusée'
  if (state.lastError) return 'En erreur'
  return state.enabled ? 'En attente' : 'Arrêtée'
}

export function NdiSection() {
  const { ndiState, setNdiState } = useNdiState()
  const desktop = useVerseCastDesktop()
  const [sources, setSources] = useState<NdiRuntimeState[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const healed = useRef(false)

  useEffect(() => {
    let cancelled = false
    const poll = () =>
      fetchNdiState()
        .then((response) => {
          if (!cancelled) setSources(response.states ?? [])
        })
        .catch(() => undefined)
    void poll()
    const timer = window.setInterval(() => void poll(), POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  // Activé mais muet : une relance suffit le plus souvent, on la tente une fois.
  const stuck = Boolean(ndiState?.enabled && !ndiState.running && !ndiState.lastError)
  useEffect(() => {
    if (!stuck) healed.current = false
    if (!stuck || healed.current || !desktop?.restartNdi) return
    healed.current = true
    const timer = window.setTimeout(() => void desktop.restartNdi(), HEAL_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [stuck, desktop])

  async function run(action: () => Promise<void>, failure: string) {
    setBusy(true)
    setError(null)
    try {
      await action()
      const response = await fetchNdiState()
      setNdiState(response.state)
      setSources(response.states ?? [])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : failure)
    } finally {
      setBusy(false)
    }
  }

  const toggle = (enabled: boolean) =>
    run(async () => {
      if (!enabled) await desktop?.stopNdi()
      await setNdiEnabled(enabled)
      await desktop?.restartNdi()
    }, 'Impossible de changer le NDI.')

  const restart = () =>
    run(async () => {
      healed.current = false
      await desktop?.restartNdi()
      await wait(RESTART_SETTLE_MS)
      const { states } = await fetchNdiState()
      if (states?.length && states.every((state) => state.enabled && !state.running && !state.lastError)) {
        throw new Error('Le NDI reste en attente. Installez NDI Tools (ndi.video/tools), puis redémarrez VerseCast.')
      }
    }, 'Impossible de relancer le NDI.')

  const reset = () =>
    run(async () => {
      await setNdiEnabled(false)
      await desktop?.restartNdi()
      await setNdiEnabled(true)
      await desktop?.restartNdi()
    }, 'Impossible de réinitialiser le NDI.')

  const problem = error ?? ndiState?.lastError

  return (
    <>
      <SettingGroup title="Diffusion NDI" hint={desktop ? undefined : 'Le NDI demande l’application de bureau. Dans un navigateur, passez par une source Navigateur (onglet Appareils).'}>
        <SettingRow label="Envoyer les sorties en NDI" hint="OBS, vMix et les mélangeurs du réseau les voient comme des caméras">
          <Switch checked={ndiState?.enabled ?? false} disabled={busy} label="Envoyer les sorties en NDI" onChange={(value) => void toggle(value)} />
        </SettingRow>
        <SettingRow label="Technologie NDI®" hint={`${NDI_TRADEMARK}.`}>
          <a className="pf-link" href={NDI_URL} target="_blank" rel="noopener noreferrer">
            ndi.video
          </a>
        </SettingRow>
        <SettingRow label="Démarrer avec VerseCast">
          <Switch
            checked={ndiState?.ndiAutoStart ?? true}
            disabled={busy}
            label="Démarrer le NDI avec VerseCast"
            onChange={(ndiAutoStart) => void run(async () => void (await updatePreferences({ ndiAutoStart })), 'Impossible d’enregistrer ce réglage.')}
          />
        </SettingRow>
        <SettingRow label="Une source manque dans OBS" hint="Relancez, puis rafraîchissez la liste des sources. Réinitialisez si cela ne suffit pas">
          <div className="pf-actions">
            <button type="button" className="rg-btn" disabled={busy || !desktop} onClick={() => void restart()}>
              <RefreshCw className="rg-icon-sm" aria-hidden="true" />
              Relancer
            </button>
            <button type="button" className="rg-btn rg-btn-quiet" disabled={busy || !desktop} onClick={() => void reset()}>
              <RotateCcw className="rg-icon-sm" aria-hidden="true" />
              Réinitialiser
            </button>
          </div>
        </SettingRow>
      </SettingGroup>
      {problem ? (
        <p className="pf-error" role="alert">
          {problem}
        </p>
      ) : null}

      {sources.length > 0 ? (
        <section className="pf-group">
          <h2>Sources sur le réseau</h2>
          <div className="pf-table">
            <table>
              <thead>
                <tr>
                  <th scope="col">Nom à chercher</th>
                  <th scope="col">État</th>
                  <th scope="col">Images par seconde</th>
                  <th scope="col">Perdues</th>
                  <th scope="col">Durée d’une image (ms)</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((state) => (
                  <tr key={state.stageId ?? state.sourceName}>
                    <th scope="row">{state.sourceName}</th>
                    <td data-state={state.running ? 'on' : state.lastError ? 'error' : undefined}>{sourceState(state)}</td>
                    <td>{state.running ? (state.telemetry?.sendFps ?? '…') : ''}</td>
                    <td>{state.running ? (state.telemetry?.droppedFrames ?? '…') : ''}</td>
                    <td>{state.running ? (state.telemetry?.p95FrameMs ?? '…') : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <SettingGroup title="Module">
        <SettingRow label="Version">
          <span className="pf-url">{ndiState?.installed ? (ndiState.moduleVersion ?? 'Installé') : 'Non installé'}</span>
        </SettingRow>
        {ndiState?.installPath ? (
          <SettingRow label="Dossier">
            <span className="pf-url">{ndiState.installPath}</span>
          </SettingRow>
        ) : null}
      </SettingGroup>
    </>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  FolderOpen,
  Power,
  Radio,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import type { NdiRuntimeState, NdiTelemetry } from '@verse-cast/shared'
import { fetchNdiState, setNdiEnabled, updatePreferences } from '../../lib/api'
import { useVerseCastDesktop } from '../../hooks/useVerseCastDesktop'
import { useNdiState } from '../../hooks/useNdiState'
import { getNdiStatusVariant, ndiStatusLabel } from '../NdiStatusBadge'

interface NdiSectionProps {
  active: boolean
}

function formatTelemetryAge(iso: string | undefined): string {
  if (!iso) return 'N/D'
  const deltaSec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (deltaSec < 5) return 'à l\'instant'
  if (deltaSec < 60) return `il y a ${deltaSec} s`
  return `il y a ${Math.round(deltaSec / 60)} min`
}

function formatMetric(value: number | undefined, suffix = ''): string {
  if (value === undefined || Number.isNaN(value)) return 'N/D'
  return `${value}${suffix}`
}

export function NdiSection({ active }: NdiSectionProps) {
  const { ndiState, setNdiState } = useNdiState()
  const desktop = useVerseCastDesktop()
  const [busy, setBusy] = useState<'stop' | 'restart' | 'reset' | 'auto' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ndiStates, setNdiStates] = useState<NdiRuntimeState[]>([])
  const [telemetry, setTelemetry] = useState<NdiTelemetry | null>(ndiState?.telemetry ?? null)
  const [telemetryTick, setTelemetryTick] = useState(0)
  const healAttemptedRef = useRef(false)

  const syncDesktopNdi = useCallback(async () => {
    if (desktop?.restartNdi) {
      await desktop.restartNdi()
    }
  }, [desktop])

  useEffect(() => {
    if (!active) return

    let cancelled = false

    async function pollTelemetry() {
      try {
        const response = await fetchNdiState()
        if (cancelled) return
        setNdiStates(response.states ?? [])
        setTelemetry(response.state.telemetry)
      } catch {
        // Ignorer les erreurs réseau ponctuelles.
      }
    }

    void pollTelemetry()
    const pollId = window.setInterval(() => void pollTelemetry(), 3000)
    const tickId = window.setInterval(() => setTelemetryTick((value) => value + 1), 5000)

    return () => {
      cancelled = true
      window.clearInterval(pollId)
      window.clearInterval(tickId)
    }
  }, [active])

  useEffect(() => {
    if (!active || !desktop?.restartNdi) return
    if (!ndiState?.enabled || ndiState.running) {
      healAttemptedRef.current = false
      return
    }
    if (ndiState.lastError || healAttemptedRef.current) return

    healAttemptedRef.current = true
    const timer = window.setTimeout(() => {
      void desktop.restartNdi()
    }, 2000)

    return () => window.clearTimeout(timer)
  }, [active, desktop, ndiState?.enabled, ndiState?.running, ndiState?.lastError])

  const onNdiChange = useCallback(
    (state: NdiRuntimeState) => {
      setNdiState(state)
      setTelemetry(state.telemetry)
    },
    [setNdiState],
  )

  const variant = getNdiStatusVariant(ndiState)
  const displayTelemetry = telemetry ?? ndiState?.telemetry

  const handleStop = useCallback(async () => {
    setError(null)
    setBusy('stop')
    try {
      if (desktop?.stopNdi) {
        await desktop.stopNdi()
      }
      const state = await setNdiEnabled(false)
      onNdiChange(state)
      await syncDesktopNdi()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d\'arrêter le NDI.')
    } finally {
      setBusy(null)
    }
  }, [desktop, onNdiChange, syncDesktopNdi])

  const handleRestart = useCallback(async () => {
    setError(null)
    setBusy('restart')
    healAttemptedRef.current = false
    try {
      if (desktop?.restartNdi) {
        await desktop.restartNdi()
        await new Promise((resolve) => window.setTimeout(resolve, 1500))
        const response = await fetchNdiState()
        onNdiChange(response.state)
        setNdiStates(response.states ?? [])
        setTelemetry(response.state.telemetry)
        if (response.states?.every((state) => state.enabled && !state.running && !state.lastError)) {
          setError(
            'Le NDI reste en attente. Vérifiez que NDI Tools est installé (ndi.video/tools), puis relancez VerseCast Desktop.',
          )
        }
      } else {
        const state = await setNdiEnabled(true)
        onNdiChange(state)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de relancer le NDI.')
    } finally {
      setBusy(null)
    }
  }, [desktop, onNdiChange])

  const handleReset = useCallback(async () => {
    setError(null)
    setBusy('reset')
    try {
      await setNdiEnabled(false)
      if (desktop?.restartNdi) {
        await desktop.restartNdi()
      }
      const state = await setNdiEnabled(true)
      onNdiChange(state)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de réinitialiser le NDI.')
    } finally {
      setBusy(null)
    }
  }, [desktop, onNdiChange, syncDesktopNdi])

  const handleAutoStart = useCallback(
    async (checked: boolean) => {
      setError(null)
      setBusy('auto')
      try {
        const result = await updatePreferences({ ndiAutoStart: checked })
        onNdiChange(result.ndiState)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Impossible d\'enregistrer la préférence.')
      } finally {
        setBusy(null)
      }
    },
    [onNdiChange],
  )

  return (
    <div className="vc-prefs-section vc-prefs-ndi-page">
      <header className="vc-prefs-ndi-hero">
        <div className="vc-prefs-ndi-hero-copy">
          <span className="vc-prefs-ndi-hero-icon" aria-hidden="true">
            <Radio className="h-5 w-5" strokeWidth={2} />
          </span>
          <div>
            <h2 className="vc-prefs-section-title">NDI</h2>
            <p className="vc-prefs-section-desc">
              Diffuse chaque stage actif en source vidéo sur le réseau local pour OBS, vMix et les régies compatibles.
              Le stage OBS / Stream apparaît sous le nom <strong>VerseCast-LowerThird</strong>.
            </p>
          </div>
        </div>
        <div className="vc-prefs-ndi-hero-status">
          <span className={`vc-prefs-status-pill ${ndiState?.installed ? 'vc-prefs-status-ok' : 'vc-prefs-status-warn'}`}>
            {ndiState?.installed ? 'Installé' : 'Non installé'}
          </span>
          {ndiState?.moduleVersion ? <span className="vc-prefs-version-pill">v{ndiState.moduleVersion}</span> : null}
          <span className={`vc-prefs-status-pill vc-prefs-status-${variant}`}>{ndiStatusLabel(ndiState)}</span>
        </div>
      </header>

      {!desktop ? (
        <p className="vc-prefs-note">
          Le NDI natif nécessite VerseCast Desktop. En mode navigateur, utilisez la source Navigateur
          OBS ou le lien overlay transparent.
        </p>
      ) : null}

      {ndiState?.lastError ? <p className="vc-prefs-error">{ndiState.lastError}</p> : null}
      {error ? <p className="vc-prefs-error">{error}</p> : null}

      <div className="vc-prefs-ndi-grid">
        <div className="vc-prefs-telemetry vc-prefs-ndi-card vc-prefs-ndi-card-wide">
          <div className="vc-prefs-telemetry-head">
            <span className="vc-prefs-telemetry-title">Télémétrie temps réel</span>
            <span className="vc-prefs-telemetry-updated" key={telemetryTick}>
              Mis à jour {formatTelemetryAge(displayTelemetry?.updatedAt)}
            </span>
          </div>
          <dl className="vc-prefs-telemetry-grid">
            <div>
              <dt>FPS rendu</dt>
              <dd>{formatMetric(displayTelemetry?.renderFps)}</dd>
            </div>
            <div>
              <dt>FPS envoi</dt>
              <dd>{formatMetric(displayTelemetry?.sendFps)}</dd>
            </div>
            <div>
              <dt>Frames perdues</dt>
              <dd>{formatMetric(displayTelemetry?.droppedFrames)}</dd>
            </div>
            <div>
              <dt>Échecs envoi</dt>
              <dd>{formatMetric(displayTelemetry?.sendFailures)}</dd>
            </div>
            <div>
              <dt>Frame moy. (ms)</dt>
              <dd>{formatMetric(displayTelemetry?.avgFrameMs)}</dd>
            </div>
            <div>
              <dt>Frame P95 (ms)</dt>
              <dd>{formatMetric(displayTelemetry?.p95FrameMs)}</dd>
            </div>
            <div>
              <dt>Backend</dt>
              <dd>{ndiState?.installed ? 'grandiose' : 'N/D'}</dd>
            </div>
            <div>
              <dt>Avertissements</dt>
              <dd>{ndiState?.lastError ? 'erreur active' : 'aucun'}</dd>
            </div>
          </dl>
        </div>

        <section className="vc-prefs-ndi-card">
          <div className="vc-prefs-ndi-card-head">
            <FolderOpen className="h-4 w-4" strokeWidth={2} />
            <div>
              <h3>Installation</h3>
              <p>Emplacement du module NDI utilisé par VerseCast Desktop.</p>
            </div>
          </div>
          <div className="vc-prefs-path-row">
            <input
              type="text"
              readOnly
              value={ndiState?.installPath ?? 'VerseCast Desktop requis'}
              className="vc-prefs-path-input"
            />
          </div>
        </section>

        <section className="vc-prefs-ndi-card">
          <div className="vc-prefs-ndi-card-head">
            <Power className="h-4 w-4" strokeWidth={2} />
            <div>
              <h3>Actions rapides</h3>
              <p>Relancez ou réinitialisez le module sans quitter les préférences.</p>
            </div>
          </div>
          <div className="vc-prefs-ndi-actions">
            <button
              type="button"
              className="vc-btn vc-btn-danger vc-prefs-ndi-action"
              disabled={!ndiState?.enabled || busy !== null}
              onClick={() => void handleStop()}
            >
              <Power className="h-3.5 w-3.5" strokeWidth={2} />
              Arrêter
            </button>
            <button
              type="button"
              className="vc-btn vc-btn-ghost vc-prefs-ndi-action"
              disabled={busy !== null || !desktop}
              onClick={() => void handleRestart()}
              title="Relancer la capture et l'envoi NDI"
            >
              <RefreshCw className={`h-3.5 w-3.5${busy === 'restart' ? ' vc-spin' : ''}`} strokeWidth={2} />
              Relancer
            </button>
            <button
              type="button"
              className="vc-btn vc-btn-ghost vc-prefs-ndi-action vc-prefs-ndi-action-danger"
              disabled={busy !== null || !desktop}
              onClick={() => void handleReset()}
              title="Réinitialiser le module NDI"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
              Réinitialiser
            </button>
          </div>
        </section>

        <label className="vc-prefs-ndi-card vc-prefs-ndi-toggle-card">
          <span className="vc-deck-settings-switch-copy">
            <Radio className="h-4 w-4 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
            <span>
              <span className="vc-prefs-switch-title">Démarrer avec VerseCast</span>
              <span className="vc-prefs-switch-sub">
                Active le NDI automatiquement à l'ouverture de VerseCast Desktop.
              </span>
            </span>
          </span>
          <input
            type="checkbox"
            checked={ndiState?.ndiAutoStart ?? true}
            disabled={busy === 'auto'}
            onChange={(event) => void handleAutoStart(event.target.checked)}
            className="vc-switch-input"
          />
          <span className="vc-switch-track" aria-hidden="true" />
        </label>

        <label className="vc-prefs-ndi-card vc-prefs-ndi-toggle-card">
          <span className="vc-deck-settings-switch-copy">
            <RotateCcw className="h-4 w-4 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
            <span>
              <span className="vc-prefs-switch-title">Activer le NDI</span>
              <span className="vc-prefs-switch-sub">
                Lance la diffusion réseau pour tous les stages NDI configurés.
              </span>
            </span>
          </span>
          <input
            type="checkbox"
            checked={ndiState?.enabled ?? false}
            disabled={busy !== null}
            onChange={async (event) => {
              setError(null)
              try {
                const state = await setNdiEnabled(event.target.checked)
                onNdiChange(state)
                await syncDesktopNdi()
                const response = await fetchNdiState()
                setNdiStates(response.states ?? [])
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Impossible de modifier le NDI.')
              }
            }}
            className="vc-switch-input"
          />
          <span className="vc-switch-track" aria-hidden="true" />
        </label>

        {ndiStates.length > 0 ? (
          <div className="vc-prefs-ndi-sources vc-prefs-ndi-card vc-prefs-ndi-card-wide">
            <div className="vc-prefs-ndi-card-head">
              <Radio className="h-4 w-4" strokeWidth={2} />
              <div>
                <h3>Sources visibles sur le réseau</h3>
                <p>Les noms que vous devez retrouver dans OBS ou dans votre mélangeur NDI.</p>
              </div>
            </div>
            <ul className="vc-prefs-ndi-sources-list">
              {ndiStates.map((state) => (
                <li key={state.stageId ?? state.sourceName} className="vc-prefs-ndi-source-row">
                  <span className="vc-prefs-ndi-source-name">{state.sourceName}</span>
                  <span
                    className={`vc-prefs-status-pill vc-prefs-status-${
                      state.running ? 'ok' : state.enabled ? 'warn' : 'idle'
                    }`}
                  >
                    {state.running
                      ? 'En direct'
                      : state.enabled
                        ? 'En attente'
                        : 'Inactif'}
                  </span>
                </li>
              ))}
            </ul>
            <p className="vc-prefs-note">
              Si une source manque dans OBS, cliquez sur Relancer puis rafraîchissez la liste des sources NDI.
            </p>
          </div>
        ) : null}
        </div>
    </div>
  )
}

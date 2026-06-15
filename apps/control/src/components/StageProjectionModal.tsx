import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Info, MonitorPlay, X } from 'lucide-react'
import type { StageConfig } from '@verse-cast/shared'
import type { DesktopDisplayInfo } from '../verse-cast-desktop'
import { useDesktopDisplays } from '../hooks/useDesktopDisplays'

export interface StageProjectionModalProps {
  open: boolean
  onClose: () => void
  stages: StageConfig[]
  initialStageId?: string
  onProjected?: () => void
}

function resolveProjectionStatus(
  stages: StageConfig[],
  displays: DesktopDisplayInfo[],
): string {
  const active = stages.filter((stage) => stage.electron?.displayId)
  if (active.length === 0) {
    return 'Aucune projection active pour le moment.'
  }
  return active
    .map((stage) => {
      const display = displays.find((item) => item.id === stage.electron?.displayId)
      const target = display?.label ?? 'écran inconnu'
      return `${stage.name} → ${target}`
    })
    .join(' · ')
}

function buildStageDisplayDraft(
  stages: StageConfig[],
  displays: DesktopDisplayInfo[],
  previous: Record<string, string>,
): Record<string, string> {
  const next: Record<string, string> = {}
  const external = displays.find((display) => !display.isPrimary)
  const primary = displays.find((display) => display.isPrimary) ?? displays[0]

  for (const stage of stages) {
    const saved = stage.electron?.displayId
    if (saved && displays.some((display) => display.id === saved)) {
      next[stage.id] = saved
      continue
    }

    if (previous[stage.id] && displays.some((display) => display.id === previous[stage.id])) {
      next[stage.id] = previous[stage.id]
      continue
    }

    if (stage.id === 'stream') {
      next[stage.id] = primary?.id ?? displays[0]?.id ?? ''
    } else {
      next[stage.id] = (external ?? primary)?.id ?? displays[0]?.id ?? ''
    }
  }

  return next
}

function resolveDisplayLabel(
  displayId: string | undefined,
  displays: DesktopDisplayInfo[],
): string | null {
  if (!displayId) return null
  return displays.find((display) => display.id === displayId)?.label ?? null
}

export function StageProjectionModal({
  open,
  onClose,
  stages,
  initialStageId,
  onProjected,
}: StageProjectionModalProps) {
  const {
    isDesktop,
    displays,
    hasExternal,
    loading,
    refresh,
    projectStage,
    stopStageProjection,
  } = useDesktopDisplays()

  const [selectedStageId, setSelectedStageId] = useState(initialStageId ?? stages[0]?.id ?? '')
  const [stageDisplayDraft, setStageDisplayDraft] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setSelectedStageId(initialStageId ?? stages[0]?.id ?? '')
    setStageDisplayDraft({})
    setError(null)
    void refresh()
  }, [initialStageId, open, refresh, stages])

  useEffect(() => {
    if (!open || displays.length === 0) return
    setStageDisplayDraft((previous) => buildStageDisplayDraft(stages, displays, previous))
  }, [displays, open, stages])

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, open])

  const selectedStage = stages.find((stage) => stage.id === selectedStageId)
  const selectedDisplayId = stageDisplayDraft[selectedStageId] ?? ''
  const selectedDisplay = displays.find((display) => display.id === selectedDisplayId)
  const statusText = useMemo(
    () => resolveProjectionStatus(stages, displays),
    [displays, stages],
  )

  function handleSelectDisplay(displayId: string) {
    if (!selectedStageId) return
    setStageDisplayDraft((previous) => ({
      ...previous,
      [selectedStageId]: displayId,
    }))
  }

  async function handleProject() {
    if (!selectedStageId || !selectedDisplayId) return
    setBusy(true)
    setError(null)
    try {
      if (!isDesktop) {
        setError('La détection des écrans est disponible uniquement dans l\'application Desktop.')
        return
      }
      const ok = await projectStage(selectedStageId, selectedDisplayId)
      if (!ok) {
        setError('Impossible de lancer la projection. Réessayez.')
        return
      }
      onProjected?.()
    } catch {
      setError('Erreur lors de la projection sur l\'écran sélectionné.')
    } finally {
      setBusy(false)
    }
  }

  async function handleStop(stageId: string) {
    setBusy(true)
    setError(null)
    try {
      await stopStageProjection(stageId)
      onProjected?.()
    } catch {
      setError('Impossible d\'arrêter la projection.')
    } finally {
      setBusy(false)
    }
  }

  if (!open) return null

  const modal = (
    <div className="vc-modal-root vc-projection-modal-root" role="presentation" onClick={onClose}>
      <div
        className="vc-projection-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vc-projection-title"
        aria-describedby="vc-projection-desc"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="vc-projection-modal-header">
          <div className="vc-projection-modal-heading">
            <Info className="h-5 w-5 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
            <div>
              <h2 id="vc-projection-title" className="vc-projection-modal-title">
                {hasExternal ? 'Écran externe détecté' : 'Projection sur écran'}
              </h2>
              <p id="vc-projection-desc" className="vc-projection-modal-subtitle">
                {hasExternal
                  ? 'Chaque sortie se configure indépendamment. Sélectionnez un stage, puis son écran de destination.'
                  : 'Configurez chaque stage séparément : choisissez une sortie, puis son écran.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="vc-btn vc-btn-ghost vc-btn-icon"
            aria-label="Fermer"
            onClick={onClose}
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </header>

        {hasExternal ? (
          <div className="vc-projection-banner">
            <strong>Écran externe trouvé</strong>
            <p>
              Grand écran et OBS / Stream peuvent être projetés sur des écrans différents.
              La projection utilise la sortie scène (pas le moniteur pasteur).
              Activez le bouton Live global pour envoyer un verset à l&apos;écran.
            </p>
          </div>
        ) : null}

        {!isDesktop ? (
          <p className="vc-projection-browser-note">
            La détection automatique des écrans nécessite l&apos;application Desktop VerseCast.
          </p>
        ) : null}

        <div className="vc-projection-columns">
          <section className="vc-projection-column" aria-label="Sortie">
            <h3 className="vc-projection-column-title">SORTIE</h3>
            <ul className="vc-projection-options">
              {stages.map((stage) => {
                const selected = stage.id === selectedStageId
                const draftDisplayId = stageDisplayDraft[stage.id]
                const activeDisplayId = stage.electron?.displayId ?? null
                const destinationLabel =
                  resolveDisplayLabel(activeDisplayId ?? draftDisplayId, displays) ??
                  'Aucune destination'
                return (
                  <li key={stage.id}>
                    <button
                      type="button"
                      disabled={busy}
                      className={`vc-projection-option${selected ? ' vc-projection-option-selected' : ''}`}
                      aria-pressed={selected}
                      onClick={() => setSelectedStageId(stage.id)}
                    >
                      <span className="vc-projection-option-label">{stage.name}</span>
                      <span className="vc-projection-option-desc">
                        {stage.id === 'main'
                          ? 'Affichage principal des versets'
                          : stage.id === 'stream'
                            ? 'Sortie stream / OBS'
                            : 'Stage personnalisé'}
                      </span>
                      <span className="vc-projection-option-target">
                        {activeDisplayId ? 'Projection active' : 'Destination'} : {destinationLabel}
                      </span>
                      {selected ? (
                        <Check className="vc-projection-option-check" strokeWidth={2.5} />
                      ) : null}
                    </button>
                    {stage.electron?.displayId ? (
                      <button
                        type="button"
                        className="vc-projection-stop-btn"
                        disabled={busy}
                        onClick={() => void handleStop(stage.id)}
                      >
                        Arrêter la projection
                      </button>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="vc-projection-column" aria-label="Destination">
            <h3 className="vc-projection-column-title">
              DESTINATION
              {selectedStage ? ` — ${selectedStage.name}` : ''}
            </h3>
            {loading && displays.length === 0 ? (
              <p className="vc-projection-loading">Détection des écrans…</p>
            ) : (
              <ul className="vc-projection-options">
                {displays.map((display) => {
                  const selected = display.id === selectedDisplayId
                  return (
                    <li key={display.id}>
                      <button
                        type="button"
                        disabled={busy || !isDesktop || !selectedStageId}
                        className={`vc-projection-option vc-projection-option-display${
                          selected ? ' vc-projection-option-selected vc-projection-option-display-selected' : ''
                        }`}
                        aria-pressed={selected}
                        onClick={() => handleSelectDisplay(display.id)}
                      >
                        <span className="vc-projection-option-label">{display.label}</span>
                        <span className="vc-projection-option-desc">{display.description}</span>
                        {selected ? (
                          <Check className="vc-projection-option-check" strokeWidth={2.5} />
                        ) : null}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="vc-projection-status" aria-live="polite">
          {statusText}
        </div>

        {error ? <p className="vc-projection-error">{error}</p> : null}

        <footer className="vc-projection-footer">
          <button type="button" className="vc-btn vc-btn-ghost" disabled={busy} onClick={onClose}>
            Fermer
          </button>
          <button
            type="button"
            className="vc-btn vc-btn-primary"
            disabled={busy || !isDesktop || !selectedStageId || !selectedDisplayId}
            onClick={() => void handleProject()}
          >
            <MonitorPlay className="h-4 w-4 shrink-0" strokeWidth={2} />
            {selectedDisplay
              ? `Projeter sur ${selectedDisplay.label}`
              : 'Projeter'}
            {selectedStage ? ` — ${selectedStage.name}` : ''}
          </button>
        </footer>
      </div>
    </div>
  )

  return createPortal(modal, document.body)
}

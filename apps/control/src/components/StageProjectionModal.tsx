import { useEffect, useRef, useState } from 'react'
import { Cable, Clock, LayoutGrid, Monitor, MonitorUp, PictureInPicture2, X } from 'lucide-react'
import { stageRole, type StageConfig, type StageRole } from '@verse-cast/shared'
import { useDesktopDisplays } from '../hooks/useDesktopDisplays'
import { stageOutputUrl } from '../lib/stage-outputs'
import type { DesktopDisplayInfo } from '../verse-cast-desktop'

interface StageProjectionModalProps {
  stages: StageConfig[]
  initialStageId: string
  onClose: () => void
  onProjected: () => void
  onOpenPreviews: () => void
}

const ROLE_ICONS: Record<StageRole, typeof Monitor> = { public: Monitor, scene: PictureInPicture2, horloge: Clock }

const GROUPS = [
  { title: 'Écrans publics', includes: (stage: StageConfig) => stageRole(stage).id === 'public' },
  { title: 'Autres écrans', includes: (stage: StageConfig) => stageRole(stage).id !== 'public' },
]

/** Écran dessiné aux proportions réelles du moniteur, avec son pied. */
function ScreenDrawing({ width, height }: { width: number; height: number }) {
  const screenHeight = (320 * height) / width
  return (
    <svg viewBox={`-2 -2 324 ${screenHeight + 28}`} aria-hidden="true">
      <path className="rg-screen-stand" d={`M140 ${screenHeight} h40 l5 17 h-50 z`} />
      <rect className="rg-screen-stand" x="112" y={screenHeight + 17} width="96" height="6" rx="3" />
      <rect className="rg-screen-frame" width="320" height={screenHeight} rx="7" />
      <rect className="rg-screen-glass" x="7" y="7" width="306" height={screenHeight - 14} rx="2" />
    </svg>
  )
}

export function StageProjectionModal({ stages, initialStageId, onClose, onProjected, onOpenPreviews }: StageProjectionModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const { isDesktop, displays, loading, projectStage, stopStageProjection } = useDesktopDisplays()
  const [stageId, setStageId] = useState(initialStageId)
  /** Écran choisi pour chaque sortie, avant de projeter. */
  const [choices, setChoices] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [linkNote, setLinkNote] = useState<string | null>(null)

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])

  const stage = stages.find((item) => item.id === stageId) ?? stages[0]
  const projected = stages.filter((item) => item.electron?.displayId)
  const projectedOn = (display: DesktopDisplayInfo) => projected.filter((item) => item.electron?.displayId === display.id)
  const external = displays.filter((display) => !display.isPrimary)
  const display =
    displays.find((item) => item.id === (stage && choices[stage.id])) ??
    displays.find((item) => item.id === stage?.electron?.displayId) ??
    external.find((item) => projectedOn(item).length === 0) ??
    external[0] ??
    displays[0]
  const replaced = display ? projectedOn(display).filter((item) => item.id !== stage?.id) : []
  const alreadyThere = Boolean(display && stage?.electron?.displayId === display.id)

  async function run(action: () => Promise<boolean>, failure: string) {
    setBusy(true)
    setError(null)
    try {
      if (!(await action())) setError(failure)
    } catch (cause) {
      console.error(cause)
      setError(failure)
    } finally {
      setBusy(false)
      onProjected()
    }
  }

  const stop = (targets: StageConfig[]) =>
    run(async () => {
      for (const target of targets) {
        if (!(await stopStageProjection(target.id))) return false
      }
      return true
    }, "Impossible d'arrêter la projection. Réessayez.")

  async function copyLink(target: StageConfig) {
    try {
      await navigator.clipboard.writeText(stageOutputUrl(target))
      setLinkNote(`Lien de ${target.name} copié : collez-le dans une source navigateur.`)
    } catch {
      setLinkNote('Copie impossible. Ouvrez la sortie et copiez son adresse.')
    }
  }

  function screenText(item: DesktopDisplayInfo): [string, string] | null {
    if (stage?.electron?.displayId === item.id) return [stage.name, 'est projeté ici']
    if (stage && item.id === display?.id) return [stage.name, "s'affichera ici"]
    const [occupant] = projectedOn(item)
    return occupant ? [occupant.name, 'est projeté ici'] : null
  }

  return (
    <dialog ref={ref} className="rg-dialog rg-projection" aria-labelledby="rg-projection-title" onClose={onClose}>
      <header>
        <div>
          <h2 id="rg-projection-title">Projeter sur un écran</h2>
          <p className="rg-hint">Choisissez ce qu&apos;il faut montrer, puis l&apos;écran où l&apos;afficher.</p>
        </div>
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={() => ref.current?.close()}>
          <X className="rg-icon" />
        </button>
      </header>

      <div className="rg-projection-body">
        <nav className="rg-projection-stages vc-scroll" aria-label="Sorties">
          {GROUPS.map(({ title, includes }) => {
            const members = stages.filter(includes)
            return members.length === 0 ? null : (
              <section key={title}>
                <h3>{title}</h3>
                {members.map((item) => {
                  const role = stageRole(item)
                  const Icon = ROLE_ICONS[role.id]
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={item.id === stage?.id}
                      onClick={() => {
                        setStageId(item.id)
                        setError(null)
                        setLinkNote(null)
                      }}
                    >
                      <span className="rg-projection-icon">
                        <Icon className="rg-icon" aria-hidden="true" />
                      </span>
                      <span>
                        <strong>{item.name}</strong>
                        <small>{item.electron?.displayId ? 'En cours de projection' : role.description}</small>
                      </span>
                    </button>
                  )
                })}
              </section>
            )
          })}
          <button
            type="button"
            onClick={() => {
              ref.current?.close()
              onOpenPreviews()
            }}
          >
            <span className="rg-projection-icon">
              <LayoutGrid className="rg-icon" aria-hidden="true" />
            </span>
            <span>
              <strong>Aperçu</strong>
              <small>Voir toutes les sorties ici</small>
            </span>
          </button>
        </nav>

        <div className="rg-projection-main vc-scroll">
          <section role="radiogroup" aria-labelledby="rg-projection-target">
            <header>
              <h3 id="rg-projection-target">Envoyer {stage?.name} vers</h3>
              <small>
                {displays.length} écran{displays.length > 1 ? 's' : ''}
              </small>
            </header>
            <div className="rg-projection-screens">
              {displays.map((item) => {
                const text = screenText(item)
                return (
                  <label key={item.id} className="rg-projection-screen">
                    <span className="rg-projection-picture">
                      <ScreenDrawing width={item.width} height={item.height} />
                      {text ? (
                        <span className="rg-projection-text">
                          <strong>{text[0]}</strong>
                          <small>{text[1]}</small>
                        </span>
                      ) : null}
                    </span>
                    <span className="rg-projection-name">
                      <input
                        type="radio"
                        name="rg-projection-display"
                        disabled={busy}
                        checked={item.id === display?.id}
                        onChange={() => stage && setChoices({ ...choices, [stage.id]: item.id })}
                      />
                      <span>
                        <strong>{item.label}</strong>
                        <small>
                          {item.width} × {item.height}
                          {item.isPrimary ? ' · Échap pour quitter' : ''}
                        </small>
                      </span>
                    </span>
                  </label>
                )
              })}
            </div>
          </section>
          {!isDesktop ? (
            <p>La projection sur un écran demande l&apos;application de bureau VerseCast.</p>
          ) : loading && displays.length === 0 ? (
            <p>Détection des écrans…</p>
          ) : external.length === 0 ? (
            <p>Branchez un projecteur ou un second écran : il apparaîtra ici.</p>
          ) : null}
          {replaced.length > 0 ? (
            <p>
              {stage?.name} remplacera {replaced.map((item) => item.name).join(' et ')} sur cet écran.
            </p>
          ) : null}

          <section className="rg-projection-live" aria-live="polite">
            <header>
              <h3>En cours</h3>
              {projected.length > 1 ? (
                <button type="button" className="rg-btn rg-btn-quiet" disabled={busy} onClick={() => void stop(projected)}>
                  Tout arrêter
                </button>
              ) : null}
            </header>
            {projected.length === 0 ? (
              <p>Aucune projection pour le moment.</p>
            ) : (
              <ul>
                {projected.map((item) => (
                  <li key={item.id}>
                    <span>
                      <strong>{item.name}</strong>
                      <small>{displays.find((entry) => entry.id === item.electron?.displayId)?.label ?? 'Écran débranché'}</small>
                    </span>
                    <button type="button" className="rg-btn" disabled={busy} aria-label={`Arrêter la projection de ${item.name}`} onClick={() => void stop([item])}>
                      Arrêter
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {error ? (
            <p className="rg-error-text" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </div>

      <footer>
        <p role="status">
          <Cable className="rg-icon-sm" aria-hidden="true" />
          {linkNote ?? 'OBS, vMix ou Wirecast ?'}
          {linkNote || !stage ? null : (
            <button type="button" onClick={() => void copyLink(stage)}>
              Copier le lien de {stage.name}
            </button>
          )}
        </p>
        <button type="button" className="rg-btn" onClick={() => ref.current?.close()}>
          Fermer
        </button>
        <button
          type="button"
          className="rg-btn rg-projection-go"
          disabled={busy || !isDesktop || !stage || !display || alreadyThere}
          onClick={() => stage && display && void run(() => projectStage(stage.id, display.id), 'Impossible de lancer la projection. Réessayez.')}
        >
          <MonitorUp className="rg-icon-sm" aria-hidden="true" />
          {alreadyThere ? 'Déjà projeté ici' : display ? `Projeter sur ${display.label}` : 'Projeter'}
        </button>
      </footer>
    </dialog>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Cable, Clock, LayoutGrid, Monitor, MonitorUp, PictureInPicture2, RotateCcw, ScanSearch, X } from 'lucide-react'
import { stageRole, type StageConfig, type StageRole } from '@verse-cast/shared'
import { useDesktopDisplays } from '../hooks/useDesktopDisplays'
import { resumableStages, stageOutputUrl } from '../lib/stage-outputs'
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
  const { isDesktop, displays, loading, projectStage, identifyDisplays } = useDesktopDisplays()
  const [stageId, setStageId] = useState(initialStageId)
  /** Écrans cochés pour chaque sortie, avant de projeter. */
  const [choices, setChoices] = useState<Record<string, string[]>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [linkNote, setLinkNote] = useState<string | null>(null)

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])

  const stage = stages.find((item) => item.id === stageId) ?? stages[0]
  const savedOf = (item: StageConfig | undefined) => item?.electron?.displayIds ?? []
  const isConnected = (id: string) => displays.some((display) => display.id === id)
  const projections = stages.flatMap((item) => savedOf(item).map((displayId) => ({ stage: item, displayId })))
  const external = displays.filter((display) => !display.isPrimary)
  const saved = savedOf(stage).filter(isConnected)
  const free = external.find((display) => !projections.some((item) => item.displayId === display.id))
  const selected = ((stage && choices[stage.id]) ?? (saved.length > 0 || !free ? saved : [free.id])).filter(isConnected)
  const unchanged = selected.length === saved.length && selected.every((id) => saved.includes(id))
  const replaced = stages.filter((item) => item.id !== stage?.id && savedOf(item).some((id) => selected.includes(id)))
  const resumable = resumableStages(stages, displays)
  const goLabel =
    selected.length === 0
      ? saved.length > 0
        ? 'Arrêter la projection'
        : 'Cochez un écran'
      : unchanged
        ? 'Déjà projeté'
        : selected.length > 1
          ? `Projeter sur ${selected.length} écrans`
          : `Projeter sur ${displays.find((display) => display.id === selected[0])?.label}`

  async function run(action: () => Promise<boolean>, failure: string) {
    setBusy(true)
    setError(null)
    try {
      if (await action()) setChoices({})
      else setError(failure)
    } catch (cause) {
      console.error(cause)
      setError(failure)
    } finally {
      setBusy(false)
      onProjected()
    }
  }

  /** Un écran débranché garde sa place : sa projection revient avec lui. */
  const project = (target: StageConfig) =>
    run(
      () => projectStage(target.id, selected.length > 0 ? [...selected, ...savedOf(target).filter((id) => !isConnected(id))] : [], selected.length > 0),
      'Impossible de changer la projection. Réessayez.',
    )

  const stopDisplay = (target: StageConfig, displayId: string) =>
    run(() => projectStage(target.id, savedOf(target).filter((id) => id !== displayId)), "Impossible d'arrêter la projection. Réessayez.")

  const resume = () =>
    run(async () => {
      for (const target of resumable) {
        if (!(await projectStage(target.id, target.electron?.lastDisplayIds ?? []))) return false
      }
      return true
    }, 'Impossible de reprendre la projection. Réessayez.')

  const stopAll = () =>
    run(async () => {
      for (const target of stages) {
        if (savedOf(target).length > 0 && !(await projectStage(target.id, []))) return false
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
    if (stage && selected.includes(item.id)) return [stage.name, saved.includes(item.id) ? 'est projeté ici' : "s'affichera ici"]
    if (stage && saved.includes(item.id)) return [stage.name, "s'arrêtera ici"]
    const occupant = projections.find((entry) => entry.displayId === item.id)
    return occupant ? [occupant.stage.name, 'est projeté ici'] : null
  }

  return (
    <dialog ref={ref} className="rg-dialog rg-projection" aria-labelledby="rg-projection-title" onClose={onClose}>
      <header>
        <div>
          <h2 id="rg-projection-title">Projeter sur un écran</h2>
          <p className="rg-hint">Choisissez ce qu&apos;il faut montrer, puis cochez un ou plusieurs écrans.</p>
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
                        <small>{savedOf(item).length > 1 ? `Projetée sur ${savedOf(item).length} écrans` : savedOf(item).length === 1 ? 'En cours de projection' : role.description}</small>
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
          <section role="group" aria-labelledby="rg-projection-target">
            <header>
              <h3 id="rg-projection-target">Envoyer {stage?.name} vers</h3>
              <button
                type="button"
                className="rg-btn rg-btn-quiet"
                disabled={displays.length === 0}
                data-tip="Affiche un numéro sur chaque écran pendant 4 secondes"
                onClick={() => void identifyDisplays()}
              >
                <ScanSearch className="rg-icon-sm" aria-hidden="true" />
                Identifier les écrans
              </button>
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
                        type="checkbox"
                        disabled={busy}
                        checked={selected.includes(item.id)}
                        onChange={(event) =>
                          stage && setChoices({ ...choices, [stage.id]: event.target.checked ? [...selected, item.id] : selected.filter((id) => id !== item.id) })
                        }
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
              {stage?.name} remplacera {replaced.map((item) => item.name).join(' et ')} sur {selected.length > 1 ? 'les écrans déjà occupés' : 'cet écran'}.
            </p>
          ) : null}

          <section className="rg-projection-live" aria-live="polite">
            <header>
              <h3>En cours</h3>
              {projections.length > 1 ? (
                <button type="button" className="rg-btn rg-btn-quiet" disabled={busy} onClick={() => void stopAll()}>
                  Tout arrêter
                </button>
              ) : null}
            </header>
            {projections.length === 0 ? (
              <p>Aucune projection pour le moment.</p>
            ) : (
              <ul>
                {projections.map(({ stage: item, displayId }) => {
                  const label = displays.find((entry) => entry.id === displayId)?.label ?? 'Écran débranché'
                  return (
                    <li key={`${item.id}@${displayId}`}>
                      <span>
                        <strong>{item.name}</strong>
                        <small>{label}</small>
                      </span>
                      <button type="button" className="rg-btn" disabled={busy} aria-label={`Arrêter ${item.name} sur ${label}`} onClick={() => void stopDisplay(item, displayId)}>
                        Arrêter
                      </button>
                    </li>
                  )
                })}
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
        {resumable.length > 0 ? (
          <button
            type="button"
            className="rg-btn"
            disabled={busy}
            data-tip={`Remet ${resumable.map((item) => item.name).join(', ')} sur les derniers écrans choisis`}
            onClick={() => void resume()}
          >
            <RotateCcw className="rg-icon-sm" aria-hidden="true" />
            Reprendre la dernière projection
          </button>
        ) : null}
        <button type="button" className="rg-btn" onClick={() => ref.current?.close()}>
          Fermer
        </button>
        <button
          type="button"
          className="rg-btn rg-projection-go"
          disabled={busy || !isDesktop || !stage || unchanged}
          onClick={() => stage && void project(stage)}
        >
          <MonitorUp className="rg-icon-sm" aria-hidden="true" />
          {goLabel}
        </button>
      </footer>
    </dialog>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { CircleCheck, CircleX, RefreshCw, TriangleAlert, X } from 'lucide-react'
import { stageRole, type NdiRuntimeState, type QueuedVerse, type ReadinessReport, type StageConfig, type TimerState } from '@verse-cast/shared'
import { useDesktopDisplays } from '../../hooks/useDesktopDisplays'
import { useVerseCastDesktop } from '../../hooks/useVerseCastDesktop'
import { useNdiState } from '../../hooks/useNdiState'
import { fetchReadiness } from '../../lib/api'

type Level = 'ok' | 'warning' | 'error'

interface Check {
  id: string
  level: Level
  title: string
  detail: string
  action?: { label: string; run: () => void }
}

interface ReadinessDialogProps {
  stages: StageConfig[]
  liveStageIds: string[]
  receivers: Record<string, number>
  connected: boolean
  black: boolean
  queue: QueuedVerse[]
  timer: TimerState | null
  /** Ce que voit la salle, en clair ; `null` si rien n'est envoyé. */
  onAir: string | null
  onOpenOutputs: () => void
  onOpenNdi: () => void
  onOpenProjection: (stageId: string) => void
  onToggleBlack: () => void
  onClose: () => void
}

const LOW_DISK_MB = 500
/** Au-delà, une source NDI n'envoie plus d'images. */
const STALE_NDI_MS = 15_000
const RANK: Record<Level, number> = { error: 0, warning: 1, ok: 2 }
const ICONS = { ok: CircleCheck, warning: TriangleAlert, error: CircleX }

function checkStage(stage: StageConfig, live: boolean, screens: number, ndi: NdiRuntimeState | null, actions: Pick<ReadinessDialogProps, 'onOpenOutputs'>): Check {
  const base = { id: stage.id, title: stage.name }
  const action = { label: 'Sorties', run: actions.onOpenOutputs }
  if (!live) return { ...base, level: 'warning', detail: 'Coupée : rien n’y sera envoyé.', action }
  if (stage.ndi.enabled && ndi?.lastError) return { ...base, level: 'error', detail: `NDI en erreur : ${ndi.lastError}`, action }
  if (screens === 0 && !ndi?.running) {
    // Un retour ou une horloge manque à l'équipe, pas à l'assemblée.
    return { ...base, level: stageRole(stage).id === 'public' ? 'error' : 'warning', detail: 'Aucun écran, OBS ou NDI ne reçoit cette sortie.', action }
  }
  const parts = [screens > 0 ? `${screens} écran${screens > 1 ? 's' : ''}` : '', ndi?.running ? `NDI « ${stage.ndi.sourceName} »` : ''].filter(Boolean)
  if (stage.ndi.enabled && !ndi?.running) return { ...base, level: 'warning', detail: `Reçue par ${parts.join(' et ')}, mais sa source NDI est arrêtée.`, action }
  return { ...base, level: 'ok', detail: `Reçue par ${parts.join(' et ')}.` }
}

/** Passe en revue ce qui pourrait manquer pendant le culte. Se met à jour tout seul. */
export function ReadinessDialog({ stages, liveStageIds, receivers, connected, black, queue, timer, onAir, onOpenOutputs, onOpenNdi, onOpenProjection, onToggleBlack, onClose }: ReadinessDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const { ndiState, ndiStates } = useNdiState()
  const desktop = useVerseCastDesktop()
  const [update, setUpdate] = useState<string | null>(null)
  const [checkedAt, setCheckedAt] = useState<Date | null>(null)
  const { isDesktop, displays, refresh } = useDesktopDisplays()
  const [report, setReport] = useState<ReadinessReport | null>(null)
  const [failed, setFailed] = useState(false)

  const reload = useCallback(() => {
    setFailed(false)
    fetchReadiness()
      .then(setReport, () => setFailed(true))
      .finally(() => setCheckedAt(new Date()))
    void refresh()
    desktop?.getUpdateStatus?.().then((status) => setUpdate(status.availableVersion), () => undefined)
  }, [refresh, desktop])
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  useEffect(reload, [reload, queue, stages])

  const leave = (run: () => void) => () => {
    ref.current?.close()
    run()
  }

  const checks: Check[] = [
    connected && !failed
      ? { id: 'serveur', level: 'ok', title: 'Serveur VerseCast', detail: report ? `Connecté, port ${report.port}.` : 'Connecté.' }
      : { id: 'serveur', level: 'error', title: 'Serveur VerseCast', detail: 'Il ne répond pas. Relancez l’application.' },
    { id: 'antenne', level: 'ok', title: 'À l’antenne', detail: onAir ?? 'Rien pour l’instant.' },
    ...stages.map((stage) => checkStage(stage, liveStageIds.includes(stage.id), receivers[stage.id] ?? 0, ndiStates[stage.id] ?? null, { onOpenOutputs: leave(onOpenOutputs) })),
  ]
  for (const stage of isDesktop ? stages : []) {
    const missing = stage.electron?.displayIds?.filter((id) => !displays.some((display) => display.id === id)).length ?? 0
    if (missing > 0) {
      checks.push({ id: `ecran-${stage.id}`, level: 'error', title: `Projecteur de ${stage.name}`, detail: missing > 1 ? `${missing} écrans ne sont plus détectés. Rebranchez-les ou arrêtez leur projection.` : 'Un écran n’est plus détecté. Rebranchez-le ou arrêtez sa projection.', action: { label: 'Choisir', run: leave(() => onOpenProjection(stage.id)) } })
    }
  }
  if (isDesktop) {
    const projected = stages.filter((stage) => stage.electron?.displayIds?.some((id) => displays.some((display) => display.id === id)))
    const count = `${displays.length} écran${displays.length > 1 ? 's' : ''} détecté${displays.length > 1 ? 's' : ''}`
    const target = stages.find((stage) => stageRole(stage).id === 'public') ?? stages[0]
    checks.push(
      projected.length > 0
        ? { id: 'projection', level: 'ok', title: 'Projection', detail: `${count} ; ${projected.map((stage) => stage.name).join(', ')} projeté${projected.length > 1 ? 's' : ''}.` }
        : { id: 'projection', level: 'warning', title: 'Projection', detail: `${count} ; aucune sortie n’est projetée.`, ...(target ? { action: { label: 'Projeter', run: leave(() => onOpenProjection(target.id)) } } : {}) },
    )
  }
  const senders = stages.filter((stage) => stage.ndi.enabled && liveStageIds.includes(stage.id))
  if (ndiState?.enabled && senders.length > 0) {
    const silent = senders.filter((stage) => {
      const state = ndiStates[stage.id]
      return !state?.running || !state.telemetry || (checkedAt?.getTime() ?? 0) - Date.parse(state.telemetry.updatedAt) > STALE_NDI_MS
    })
    checks.push(
      silent.length > 0
        ? { id: 'ndi', level: 'warning', title: 'Sources NDI', detail: `Aucune image récente : ${silent.map((stage) => stage.ndi.sourceName).join(', ')}.`, action: { label: 'NDI', run: leave(onOpenNdi) } }
        : { id: 'ndi', level: 'ok', title: 'Sources NDI', detail: `${senders.length} source${senders.length > 1 ? 's envoient' : ' envoie'} des images.` },
    )
  }
  if (ndiState?.appVersion) {
    checks.push(
      update && update !== ndiState.appVersion
        ? { id: 'version', level: 'warning', title: 'Version', detail: `VerseCast ${ndiState.appVersion}. La ${update} est disponible : installez-la après le culte.` }
        : { id: 'version', level: 'ok', title: 'Version', detail: `VerseCast ${ndiState.appVersion}.` },
    )
  }
  if (black) checks.push({ id: 'noir', level: 'warning', title: 'Écran noir', detail: 'Il est actif : l’assemblée ne voit rien.', action: { label: 'Retirer', run: onToggleBlack } })
  if (report) {
    const { missingItems, missingMedia, freeMegabytes } = report
    checks.push(
      missingItems.length > 0
        ? { id: 'deroule', level: 'error', title: 'Déroulé', detail: `Introuvable : ${missingItems.join(', ')}. Retirez ou remplacez.` }
        : queue.length === 0
          ? { id: 'deroule', level: 'warning', title: 'Déroulé', detail: 'Il est vide.' }
          : { id: 'deroule', level: 'ok', title: 'Déroulé', detail: `${queue.length} élément${queue.length > 1 ? 's' : ''}, tous disponibles.` },
      missingMedia.length > 0
        ? { id: 'medias', level: 'error', title: 'Fonds et logos', detail: `${missingMedia.length} fichier${missingMedia.length > 1 ? 's manquent' : ' manque'} sur cet ordinateur. Choisissez-en d’autres.`, action: { label: 'Sorties', run: leave(onOpenOutputs) } }
        : { id: 'medias', level: 'ok', title: 'Fonds et logos', detail: 'Tous sont sur cet ordinateur.' },
    )
    if (freeMegabytes !== null && freeMegabytes < LOW_DISK_MB) checks.push({ id: 'disque', level: 'warning', title: 'Espace disque', detail: `Il reste ${freeMegabytes} Mo sur cet ordinateur.` })
  }
  if (timer?.run && timer.run.endsAt !== null && !timer.run.up && timer.run.endsAt < timer.serverNow) {
    checks.push({ id: 'minuteur', level: 'warning', title: 'Minuteur', detail: `« ${timer.run.label || 'Compte à rebours'} » est dépassé et tourne encore.` })
  }

  const sorted = checks.sort((a, b) => RANK[a.level] - RANK[b.level])
  const problems = sorted.filter((check) => check.level === 'error').length
  const warnings = sorted.filter((check) => check.level === 'warning').length
  const level: Level = problems > 0 ? 'error' : warnings > 0 ? 'warning' : 'ok'
  const Icon = ICONS[level]

  return (
    <dialog ref={ref} className="rg-dialog rg-ready" aria-labelledby="rg-ready-title" onClose={onClose}>
      <header>
        <h2 id="rg-ready-title">Vérification avant le culte</h2>
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={() => ref.current?.close()}>
          <X className="rg-icon" />
        </button>
      </header>
      <p className="rg-ready-summary" data-level={level} role="status">
        <Icon className="rg-icon-lg" aria-hidden="true" />
        {problems > 0 ? `${problems} point${problems > 1 ? 's' : ''} à régler` : warnings > 0 ? `Prêt, avec ${warnings} point${warnings > 1 ? 's' : ''} à regarder` : 'Tout est prêt'}
        <span>
          {sorted.length - problems - warnings} sur {sorted.length} en ordre
        </span>
      </p>
      <ul className="vc-scroll">
        {sorted.map((check) => {
          const CheckIcon = ICONS[check.level]
          return (
            <li key={check.id} data-level={check.level}>
              <CheckIcon className="rg-icon" aria-label={check.level === 'ok' ? 'Prêt' : check.level === 'warning' ? 'À regarder' : 'À régler'} />
              <div>
                <strong>{check.title}</strong>
                <small>{check.detail}</small>
              </div>
              {check.action ? (
                <button type="button" className="rg-btn" onClick={check.action.run}>
                  {check.action.label}
                </button>
              ) : null}
            </li>
          )
        })}
      </ul>
      <footer>
        {checkedAt ? <small>Vérifié à {checkedAt.toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' })}</small> : null}
        <button type="button" className="rg-btn rg-btn-quiet" onClick={reload}>
          <RefreshCw className="rg-icon-sm" aria-hidden="true" />
          Vérifier encore
        </button>
        <button type="button" className="rg-btn" onClick={() => ref.current?.close()}>
          Fermer
        </button>
      </footer>
    </dialog>
  )
}

import { Archive, ArchiveRestore, Download, LoaderCircle } from 'lucide-react'
import type { TaskProgress } from '@verse-cast/shared'
import { formatBytes } from '../lib/format-bytes'

const ICONS = { backup: Archive, restore: ArchiveRestore, catalog: Download } as const

/** Avancement d'une tâche longue : sauvegarde, restauration ou téléchargement du catalogue. */
export function TaskProgressBar({ progress }: { progress: TaskProgress | null }) {
  if (!progress) return null
  const fraction = Number.isFinite(progress.fraction) ? Math.min(1, Math.max(0, progress.fraction)) : 0
  const percent = Math.round(fraction * 100)
  const Icon = ICONS[progress.task]
  const bytes =
    progress.loaded !== undefined && progress.total !== undefined && progress.total > 0
      ? `${formatBytes(progress.loaded)} sur ${formatBytes(progress.total)}`
      : null
  return (
    <div
      className="tp"
      data-task={progress.task}
      role="progressbar"
      aria-label={progress.label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={`${progress.label} : ${percent} %`}
    >
      <div className="tp-head">
        <span className="tp-icon" aria-hidden="true">
          <Icon className="rg-icon-sm" />
        </span>
        <span className="tp-label">{progress.label}</span>
        <span className="tp-percent">{percent} %</span>
      </div>
      <div className="tp-track" aria-hidden="true">
        <span className="tp-fill" style={{ width: `${Math.max(fraction * 100, 2)}%` }} />
      </div>
      <div className="tp-foot" aria-hidden="true">
        <span className="tp-detail">{bytes ?? 'Veuillez patienter…'}</span>
        <LoaderCircle className="rg-icon-sm tp-spin" />
      </div>
    </div>
  )
}

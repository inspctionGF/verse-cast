import { useEffect, useMemo, useState } from 'react'
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  FolderOpen,
  Image as ImageIcon,
  Music,
  Palette,
  RefreshCw,
  TriangleAlert,
} from 'lucide-react'
import {
  BACKUP_CATEGORIES,
  type BackupCategory,
  type BackupCategorySummary,
  type BackupCopyMode,
  type BackupStatusResponse,
  type TaskProgress,
} from '@verse-cast/shared'
import { useVerseCastDesktop } from '../../hooks/useVerseCastDesktop'
import { fetchBackupStatus, restoreBackup, startBackup } from '../../lib/api'
import { formatBytes } from '../../lib/format-bytes'
import { Combobox } from '../Combobox'
import { TaskProgressBar } from '../TaskProgressBar'
import { useDialogs } from '../dialogs/DialogsProvider'
import { SettingGroup } from './layout'

const FOLDER_KEY = 'versecast-backup-folder'

const CATEGORIES: Array<{ id: BackupCategory; label: string; icon: typeof Music }> = [
  { id: 'songs', label: 'Chants et recueils', icon: Music },
  { id: 'bibles', label: 'Bibles importées', icon: BookOpen },
  { id: 'media', label: 'Médias', icon: ImageIcon },
  { id: 'services', label: 'Services', icon: CalendarDays },
  { id: 'settings', label: 'Réglages et thèmes', icon: Palette },
]
const LABELS = Object.fromEntries(CATEGORIES.map((item) => [item.id, item.label])) as Record<BackupCategory, string>

const ALL_ON: Record<BackupCategory, boolean> = { songs: true, bibles: true, media: true, services: true, settings: true }
const DEFAULT_MODES: Record<BackupCategory, BackupCopyMode> = {
  songs: 'keep',
  bibles: 'keep',
  media: 'keep',
  services: 'keep',
  settings: 'keep',
}

const MODE_OPTIONS = [
  { value: 'keep', label: 'Conserver', description: 'Laisse dans le dossier les fichiers qui n’existent plus ici.' },
  { value: 'clean', label: 'Effacer avant', description: 'Vide le dossier de cette catégorie avant de copier.' },
]

interface SectionResult {
  tone: 'ok' | 'error'
  text: string
  area: 'backup' | 'restore'
  path?: string
  pathLabel?: string
  reload?: boolean
}

function countLabel(count: number, one: string, many: string, none: string): string {
  return count === 0 ? none : `${count} ${count > 1 ? many : one}`
}

function describe(item: BackupCategorySummary): string {
  const label =
    item.id === 'songs'
      ? countLabel(item.count, 'chant', 'chants', 'Aucun chant')
      : item.id === 'bibles'
        ? countLabel(item.count, 'traduction importée', 'traductions importées', 'Aucune traduction importée')
        : item.id === 'media'
          ? countLabel(item.count, 'média', 'médias', 'Aucun média')
          : item.id === 'services'
            ? countLabel(item.count, 'service', 'services', 'Aucun service')
            : countLabel(item.count, 'thème personnalisé', 'thèmes personnalisés', 'Aucun thème personnalisé')
  return item.bytes > 0 ? `${label} · ${formatBytes(item.bytes)}` : label
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })
}

function ResultNote({ result }: { result: SectionResult }) {
  return (
    <div className="bk-result" data-tone={result.tone} role={result.tone === 'error' ? 'alert' : 'status'}>
      <div className="bk-result-head">
        {result.tone === 'ok' ? (
          <CheckCircle2 className="rg-icon-sm" aria-hidden="true" />
        ) : (
          <TriangleAlert className="rg-icon-sm" aria-hidden="true" />
        )}
        <p>{result.text}</p>
      </div>
      {result.path ? (
        <p className="bk-result-path">
          <span>{result.pathLabel ?? 'Dossier'} :</span>
          <code>{result.path}</code>
        </p>
      ) : null}
      {result.reload ? (
        <button type="button" className="rg-btn rg-btn-quiet" onClick={() => window.location.reload()}>
          <RefreshCw className="rg-icon-sm" aria-hidden="true" />
          Recharger la régie
        </button>
      ) : null}
    </div>
  )
}

/** Copie des données sur un support choisi, et remet une sauvegarde en place. */
export function BackupSection() {
  const desktop = useVerseCastDesktop()
  const { confirm } = useDialogs()
  const [folder, setFolder] = useState(() => localStorage.getItem(FOLDER_KEY) ?? '')
  const [status, setStatus] = useState<BackupStatusResponse | null>(null)
  const [selected, setSelected] = useState<Record<BackupCategory, boolean>>(ALL_ON)
  const [modes, setModes] = useState<Record<BackupCategory, BackupCopyMode>>(DEFAULT_MODES)
  const [restoreIds, setRestoreIds] = useState<BackupCategory[]>([])
  const [busy, setBusy] = useState<'backup' | 'restore' | null>(null)
  const [progress, setProgress] = useState<TaskProgress | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [result, setResult] = useState<SectionResult | null>(null)

  async function load(target: string) {
    try {
      const data = await fetchBackupStatus(target.trim() || undefined)
      setStatus(data)
      setLoadError(null)
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : 'Le serveur ne répond pas.')
    }
  }

  useEffect(() => {
    if (localStorage.getItem(FOLDER_KEY)) return
    let alive = true
    fetchBackupStatus().then(
      (data) => {
        if (alive) setFolder(data.suggestedFolder)
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (folder.trim()) localStorage.setItem(FOLDER_KEY, folder.trim())
    const timer = window.setTimeout(() => void load(folder), 250)
    return () => window.clearTimeout(timer)
  }, [folder])

  const manifest = status?.folder?.manifest ?? null
  useEffect(() => {
    setRestoreIds(manifest ? manifest.categories.map((item) => item.id) : [])
  }, [status])

  const sourceById = useMemo(() => new Map((status?.source ?? []).map((item) => [item.id, item])), [status])
  const folderInfo = status?.folder ?? null
  const busyNow = busy !== null
  const selectedIds = BACKUP_CATEGORIES.filter((id) => selected[id])
  const backupBytes = selectedIds.reduce((total, id) => total + (sourceById.get(id)?.bytes ?? 0), 0)
  const restoreBytes = (manifest?.categories ?? []).reduce((total, item) => total + (restoreIds.includes(item.id) ? item.bytes : 0), 0)

  let folderNote = 'Le dossier sera créé à la première sauvegarde.'
  if (folderInfo?.problem) folderNote = folderInfo.problem
  else if (manifest) folderNote = `Sauvegarde trouvée dans ce dossier : ${formatDate(manifest.createdAt)}.`
  else if (folderInfo?.exists) folderNote = 'Dossier vide, prêt pour la sauvegarde.'

  async function chooseFolder() {
    if (!desktop?.pickFolder) return
    const picked = await desktop.pickFolder({ defaultPath: folder || status?.suggestedFolder, title: 'Dossier de sauvegarde' })
    if (picked) {
      setResult(null)
      setFolder(picked)
    }
  }

  async function openFolder() {
    if (desktop?.openFolder && folder.trim()) await desktop.openFolder(folder.trim())
  }

  async function launchBackup() {
    setResult(null)
    if (!folder.trim()) {
      setResult({ area: 'backup', tone: 'error', text: 'Choisissez un dossier de sauvegarde.' })
      return
    }
    if (selectedIds.length === 0) {
      setResult({ area: 'backup', tone: 'error', text: 'Cochez au moins une catégorie à sauvegarder.' })
      return
    }
    const categories: Partial<Record<BackupCategory, BackupCopyMode>> = {}
    for (const id of selectedIds) categories[id] = modes[id]
    setBusy('backup')
    setProgress({ task: 'backup', label: 'Préparation de la sauvegarde…', fraction: 0 })
    try {
      const response = await startBackup(folder.trim(), categories, setProgress)
      const bytes = response.manifest.categories.reduce((total, item) => total + item.bytes, 0)
      setResult({
        area: 'backup',
        tone: 'ok',
        text: `Sauvegarde terminée (${formatBytes(bytes)}).`,
        path: response.folder,
        pathLabel: 'Dossier',
      })
      await load(response.folder)
    } catch (cause) {
      setResult({ area: 'backup', tone: 'error', text: cause instanceof Error ? cause.message : 'La sauvegarde a échoué.' })
    } finally {
      setBusy(null)
      setProgress(null)
    }
  }

  async function launchRestore() {
    setResult(null)
    if (!manifest || restoreIds.length === 0) {
      setResult({ area: 'restore', tone: 'error', text: 'Cochez au moins une catégorie à restaurer.' })
      return
    }
    const names = restoreIds.map((id) => LABELS[id].toLowerCase()).join(', ')
    const accepted = await confirm({
      title: 'Restaurer cette sauvegarde ?',
      message: `Vos données actuelles (${names}) sont remplacées par celles du ${formatDate(manifest.createdAt)}. Une copie de sécurité est créée dans le dossier avant de commencer.`,
      confirmLabel: 'Restaurer',
      danger: true,
    })
    if (!accepted) return
    setBusy('restore')
    setProgress({ task: 'restore', label: 'Préparation de la restauration…', fraction: 0 })
    try {
      const response = await restoreBackup(folder.trim(), restoreIds, setProgress)
      setResult({
        area: 'restore',
        tone: 'ok',
        text: 'Sauvegarde restaurée. Rechargez la régie pour afficher les données restaurées.',
        path: response.safetyFolder,
        pathLabel: 'Copie de sécurité',
        reload: true,
      })
      await load(folder)
    } catch (cause) {
      setResult({ area: 'restore', tone: 'error', text: cause instanceof Error ? cause.message : 'La restauration a échoué.' })
    } finally {
      setBusy(null)
      setProgress(null)
    }
  }

  return (
    <>
      {loadError ? (
        <p className="pf-error" role="alert">
          {loadError}
        </p>
      ) : null}
      <SettingGroup
        title="Sauvegarde"
        hint="Copie vos chants, bibles, médias, services et réglages sur une clé USB, un disque externe ou un dossier réseau."
      >
        <div className="bk-folder">
          <label htmlFor="bk-folder">Dossier de sauvegarde</label>
          <div className="bk-folder-row">
            <input
              id="bk-folder"
              className="bk-folder-input"
              type="text"
              value={folder}
              spellCheck={false}
              autoComplete="off"
              placeholder={status?.suggestedFolder ?? 'D:\\Sauvegardes\\VerseCast'}
              onChange={(event) => setFolder(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void load(folder)
              }}
            />
            {desktop?.pickFolder ? (
              <button type="button" className="rg-btn" disabled={busyNow} onClick={() => void chooseFolder()}>
                <FolderOpen className="rg-icon-sm" aria-hidden="true" />
                Choisir…
              </button>
            ) : null}
            {desktop?.openFolder ? (
              <button
                type="button"
                className="rg-btn"
                disabled={!folderInfo?.exists || busyNow}
                data-tip="Ouvrir dans l’explorateur"
                onClick={() => void openFolder()}
              >
                <FolderOpen className="rg-icon-sm" aria-hidden="true" />
                Ouvrir
              </button>
            ) : null}
          </div>
          <p className="bk-folder-note" data-problem={folderInfo?.problem ? '' : undefined}>
            {folderNote}
          </p>
        </div>
        <ul className="bk-cats" aria-label="Catégories à sauvegarder">
          {CATEGORIES.map(({ id, label, icon: Icon }) => {
            const summary = sourceById.get(id)
            const on = selected[id]
            return (
              <li key={id} className="bk-cat" data-off={!on ? '' : undefined}>
                <label className="bk-cat-check">
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={busyNow}
                    onChange={() => setSelected((current) => ({ ...current, [id]: !current[id] }))}
                  />
                  <Icon className="rg-icon-sm" aria-hidden="true" />
                  <span className="bk-cat-text">
                    <span>{label}</span>
                    <small>{summary ? describe(summary) : 'Lecture…'}</small>
                  </span>
                </label>
                <Combobox
                  value={modes[id]}
                  options={MODE_OPTIONS}
                  ariaLabel={`Manière de sauvegarder : ${label}`}
                  disabled={!on || busyNow}
                  onChange={(value) => setModes((current) => ({ ...current, [id]: value as BackupCopyMode }))}
                />
              </li>
            )
          })}
        </ul>
        <p className="bk-legend">
          « Conserver » laisse dans le dossier les fichiers qui n’existent plus ici. « Effacer avant » vide le dossier de la catégorie avant de copier.
        </p>
        <div className="bk-actions">
          <button
            type="button"
            className="rg-btn pf-primary"
            disabled={busyNow || !folder.trim() || Boolean(folderInfo?.problem)}
            onClick={() => void launchBackup()}
          >
            <Archive className="rg-icon-sm" aria-hidden="true" />
            {busy === 'backup' ? 'Sauvegarde en cours…' : 'Sauvegarder maintenant'}
          </button>
          <span className="bk-total">
            {selectedIds.length === 0 ? 'Aucune catégorie cochée' : `${formatBytes(backupBytes)} à copier`}
          </span>
        </div>
        {progress?.task === 'backup' ? (
          <div className="bk-progress">
            <TaskProgressBar progress={progress} />
          </div>
        ) : null}
        {result?.area === 'backup' ? <ResultNote result={result} /> : null}
      </SettingGroup>
      <SettingGroup title="Restauration" hint="Remet les données d’une sauvegarde VerseCast trouvée dans ce dossier.">
        {manifest ? (
          <>
            <div className="bk-manifest">
              <strong>Sauvegarde du {formatDate(manifest.createdAt)}</strong>
              <small>{formatBytes(manifest.categories.reduce((total, item) => total + item.bytes, 0))}</small>
            </div>
            <ul className="bk-cats bk-cats-restore" aria-label="Catégories à restaurer">
              {manifest.categories.map((item) => {
                const meta = CATEGORIES.find((category) => category.id === item.id)!
                const Icon = meta.icon
                const on = restoreIds.includes(item.id)
                return (
                  <li key={item.id} className="bk-cat" data-off={!on ? '' : undefined}>
                    <label className="bk-cat-check">
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={busyNow}
                        onChange={() =>
                          setRestoreIds((current) =>
                            on ? current.filter((id) => id !== item.id) : [...current, item.id],
                          )
                        }
                      />
                      <Icon className="rg-icon-sm" aria-hidden="true" />
                      <span className="bk-cat-text">
                        <span>{meta.label}</span>
                        <small>{describe(item)}</small>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
            <p className="pf-hint bk-empty">
              Les catégories cochées remplacent vos données actuelles. Une copie de sécurité est créée dans le dossier avant de commencer.
            </p>
            <div className="bk-actions">
              <button
                type="button"
                className="rg-btn"
                disabled={busyNow || restoreIds.length === 0}
                onClick={() => void launchRestore()}
              >
                <ArchiveRestore className="rg-icon-sm" aria-hidden="true" />
                {busy === 'restore' ? 'Restauration en cours…' : 'Restaurer la sélection'}
              </button>
              <span className="bk-total">
                {restoreIds.length === 0 ? 'Aucune catégorie cochée' : `${formatBytes(restoreBytes)} à restaurer`}
              </span>
            </div>
            {progress?.task === 'restore' ? (
              <div className="bk-progress">
                <TaskProgressBar progress={progress} />
              </div>
            ) : null}
          </>
        ) : (
          <p className="pf-hint bk-empty">
            {folderInfo?.problem ?? 'Aucune sauvegarde VerseCast dans ce dossier. Sauvegardez d’abord vos données pour pouvoir les restaurer ici.'}
          </p>
        )}
        {result?.area === 'restore' ? <ResultNote result={result} /> : null}
      </SettingGroup>
    </>
  )
}

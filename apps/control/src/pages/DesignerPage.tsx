import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { fetchStageTheme, fetchThemes, setStageTheme, toggleBlackMode } from '../lib/api'
import { motionProfileOf, type ContentKind, type MotionProfileId, type ThemeConfig, type ThemePreset } from '@verse-cast/shared'
import { DesignWorkspace } from '../components/design/DesignWorkspace'
import { sampleState } from '../components/design/samples'
import { DesktopTitleBar } from '../components/DesktopTitleBar'
import { PreviewStage } from '../components/PreviewStage'
import { TransportBar } from '../components/regie/TransportBar'
import { Toast } from '../components/Toast'
import { useDisplayState } from '../hooks/useDisplayState'
import { useIntegratedTitleBar } from '../hooks/useVerseCastDesktop'
import { useDialogs } from '../components/dialogs/DialogsProvider'

interface LoadedTheme {
  key: string
  theme: ThemeConfig
  hasDraft: boolean
  live: boolean
}

type ToastState = { message: string; tone: 'success' | 'error' | 'info' }

export function DesignerPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const integratedTitleBar = useIntegratedTitleBar()
  const { confirm } = useDialogs()
  const { state, connected, registry, previewStageId, refreshStages } = useDisplayState('control')
  const stages = registry?.stages ?? []
  const stage = stages.find((item) => item.id === searchParams.get('stage')) ?? stages.find((item) => item.id === previewStageId) ?? stages[0]

  const [presets, setPresets] = useState<ThemePreset[]>([])
  const [loaded, setLoaded] = useState<LoadedTheme | null>(null)
  const [kind, setKind] = useState<ContentKind>('verse')
  /** Profil d'animation ouvert pour chaque sortie : enregistrer ne doit pas en changer. */
  const [profiles, setProfiles] = useState<Record<string, MotionProfileId>>({})
  const [toast, setToast] = useState<ToastState | null>(null)
  const toastTimerRef = useRef<number>(undefined)
  const versionRef = useRef(0)

  const notify = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    window.clearTimeout(toastTimerRef.current)
    setToast({ message, tone })
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500)
  }, [])

  const stageId = stage?.id
  const themeId = stage?.themeId

  const load = useCallback(async (targetStage: string, targetTheme: string) => {
    const version = (versionRef.current += 1)
    const [{ presets: nextPresets }, { theme, draft }] = await Promise.all([fetchThemes(), fetchStageTheme(targetStage, targetTheme)])
    if (version !== versionRef.current) return
    setPresets(nextPresets)
    setLoaded({ key: `${targetStage}:${targetTheme}:${version}`, theme, hasDraft: draft !== null, live: draft !== null && draft.live !== false })
  }, [])

  useEffect(() => {
    if (!stageId || !themeId) return
    load(stageId, themeId).catch(() => notify('Thème indisponible.', 'error'))
  }, [stageId, themeId, load, notify])

  /** Après un enregistrement, le thème de la sortie peut avoir changé d'identifiant. */
  const reload = useCallback(async () => {
    const runtime = await refreshStages()
    const current = runtime.registry.stages.find((item) => item.id === stageId)
    if (current) await load(current.id, current.themeId)
  }, [refreshStages, stageId, load])

  async function pickTheme(preset: ThemePreset) {
    if (!stage || preset.id === stage.themeId) return
    if (loaded?.hasDraft || (await fetchStageTheme(stage.id).catch(() => null))?.draft) {
      const accepted = await confirm({ title: 'Changer de thème ?', message: 'Des modifications ne sont pas enregistrées : elles seront perdues.', confirmLabel: 'Changer sans enregistrer', danger: true })
      if (!accepted) return
    }
    try {
      await setStageTheme(stage.id, preset.id)
      await refreshStages()
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Changement de thème impossible.', 'error')
    }
  }

  return (
    <div className={`rg-app${integratedTitleBar ? ' rg-app-with-titlebar' : ''}`}>
      {integratedTitleBar ? <DesktopTitleBar /> : null}

      <TransportBar space="design" black={state.mode === 'black' || Boolean(state.publicBlack)} onToggleBlack={() => void toggleBlackMode().catch(() => notify('Écran noir indisponible.', 'error'))}>
        <span className="rg-label">Sortie</span>
        <div className="rg-segment" role="group" aria-label="Sortie à mettre en forme">
          {stages.map((item) => (
            <button key={item.id} type="button" aria-pressed={item.id === stageId} onClick={() => setSearchParams({ stage: item.id }, { replace: true })}>
              {item.name}
            </button>
          ))}
        </div>
      </TransportBar>

      <main className="rg-design">
        <h1 className="sr-only">Design des thèmes</h1>
        <aside className="rg-panel rg-design-gallery" aria-label="Thèmes">
          <header className="rg-panel-head">
            <h2 className="rg-label">Thèmes</h2>
            <span className="rg-count">{presets.length}</span>
          </header>
          <ul className="vc-scroll">
            {presets.map((preset) => (
              <li key={preset.id}>
                <button type="button" aria-pressed={preset.id === themeId} disabled={!connected} onClick={() => void pickTheme(preset)}>
                  <ThemeThumbnail theme={preset.theme} kind={kind} />
                  <span className="rg-row-title">{preset.name}</span>
                  {preset.theme.song ? <span className="rg-hint">chants à part</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {stage && loaded?.key.startsWith(`${stage.id}:${stage.themeId}:`) ? (
          <DesignWorkspace
            key={loaded.key}
            stage={stage}
            stages={stages}
            profile={profiles[stage.id] ?? motionProfileOf(stage.output, stage.output.transparent || Boolean(loaded.theme.outputTransparent))}
            onProfileChange={(profile) => setProfiles((current) => ({ ...current, [stage.id]: profile }))}
            presets={presets}
            initialTheme={loaded.theme}
            hasDraft={loaded.hasDraft}
            initialLive={loaded.live}
            kind={kind}
            onKindChange={setKind}
            onReload={reload}
            onRefreshStages={refreshStages}
            notify={notify}
          />
        ) : (
          <p className="rg-empty">{connected ? 'Chargement du thème…' : 'Connexion au serveur…'}</p>
        )}
      </main>

      {toast ? <Toast message={toast.message} tone={toast.tone} /> : null}
    </div>
  )
}

const ThemeThumbnail = memo(function ThemeThumbnail({ theme, kind }: { theme: ThemeConfig; kind: ContentKind }) {
  const state = useMemo(() => sampleState(theme, kind, 'short'), [theme, kind])
  return (
    <span className="rg-tile-screen" aria-hidden="true">
      <PreviewStage state={state} />
    </span>
  )
})

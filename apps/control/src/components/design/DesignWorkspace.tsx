import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { BookOpen, Frame, Link2, Music, Redo2, RotateCcw, Save, SaveAll, Trash2, Undo2, Unlink } from 'lucide-react'
import {
  canvasFromTheme,
  MOTION_PROFILES,
  motionProfileOf,
  resolveContentTheme,
  suggestUniqueThemeName,
  withContentTheme,
  type ContentKind,
  type MotionProfileId,
  type StageConfig,
  type ThemeConfig,
  type ThemePreset,
} from '@verse-cast/shared'
import { useStableCallback } from '../../hooks/useStableCallback'
import { useUndoable } from '../../hooks/useUndoable'
import { deleteTheme, discardStageTheme, previewStageTheme, saveCustomTheme, setStageTheme, updateCustomTheme, updateStage } from '../../lib/api'
import { PreviewStage } from '../PreviewStage'
import { Switch } from '../regie/Switch'
import { CanvasEditor } from './CanvasEditor'
import { SegmentField } from './fields'
import { SAMPLE_LENGTHS, sampleState, type SampleLength } from './samples'
import { StylePanel } from './StylePanel'
import { useDialogs } from '../dialogs/DialogsProvider'

interface DesignWorkspaceProps {
  stage: StageConfig
  /** Toutes les sorties, pour dire laquelle se sert d'un profil d'animation. */
  stages: StageConfig[]
  profile: MotionProfileId
  onProfileChange: (profile: MotionProfileId) => void
  presets: ThemePreset[]
  initialTheme: ThemeConfig
  /** Des modifications d'une séance précédente attendent d'être enregistrées. */
  hasDraft: boolean
  /** Ces modifications étaient déjà montrées sur la sortie. */
  initialLive: boolean
  kind: ContentKind
  onKindChange: (kind: ContentKind) => void
  onReload: () => Promise<void>
  /** Relit les sorties sans rouvrir le thème : les modifications en cours restent. */
  onRefreshStages: () => Promise<unknown>
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
}

const SYNC_DELAY_MS = 120

export function DesignWorkspace({ stage, stages, profile, onProfileChange, presets, initialTheme, hasDraft, initialLive, kind, onKindChange, onReload, onRefreshStages, notify }: DesignWorkspaceProps) {
  const draft = useUndoable(() => initialTheme)
  const { confirm } = useDialogs()
  const theme = draft.value
  const preset = presets.find((item) => item.id === stage.themeId)
  const custom = Boolean(preset) && !preset?.builtin
  const [length, setLength] = useState<SampleLength>('short')
  const [alternate, setAlternate] = useState(false)
  const [guides, setGuides] = useState(false)
  const [busy, setBusy] = useState(false)
  const [naming, setNaming] = useState(false)
  const [live, setLive] = useState(initialLive)
  const [simple, setSimple] = useState(false)
  const dirty = hasDraft || theme !== initialTheme

  const style = useMemo(() => resolveContentTheme(theme, kind), [theme, kind])
  const preview = useMemo(() => sampleState(theme, kind, length, alternate), [theme, kind, length, alternate])
  /** Un thème classique s'ouvre déjà traduit en objets ; il ne change qu'à la première modification. */
  const design = useMemo(() => style.canvas ?? canvasFromTheme(style), [style])
  const classic = !style.canvas
  const transparent = stage.output.transparent || Boolean(theme.outputTransparent)

  const profileNote = useMemo(() => {
    if (motionProfileOf(stage.output, transparent) === profile) return null
    const users = stages.filter((item) => item.id !== stage.id && item.role !== 'horloge' && motionProfileOf(item.output) === profile)
    const { label } = MOTION_PROFILES.find(({ id }) => id === profile)!
    if (users.length === 0) return `${stage.name} joue l’autre profil, et aucune sortie ne joue « ${label} ».`
    const apart = users.filter((item) => item.themeId !== stage.themeId)
    if (apart.length === 0) return `Joué par ${users.map((item) => item.name).join(', ')}, après l’enregistrement.`
    return `${apart.map((item) => item.name).join(', ')} : un autre thème y est choisi. Prenez aussi celui-ci dans Sorties pour y voir ces animations.`
  }, [stage, stages, profile, transparent])

  // --- Brouillon : gardé par le serveur, montré sur la sortie seulement en direct. ---

  const pendingRef = useRef<{ timer: number; theme: ThemeConfig; live: boolean } | null>(null)
  const requestRef = useRef<Promise<unknown>>(Promise.resolve())
  const sentRef = useRef({ theme: initialTheme, live: initialLive })

  const flush = useStableCallback(() => {
    const pending = pendingRef.current
    if (!pending) return
    window.clearTimeout(pending.timer)
    pendingRef.current = null
    requestRef.current = requestRef.current
      .then(() => previewStageTheme(stage.id, pending.theme, stage.themeId, pending.live))
      .catch(() => notify('Réglage non transmis au serveur.', 'error'))
  })
  const cancelPending = async () => {
    if (pendingRef.current) window.clearTimeout(pendingRef.current.timer)
    pendingRef.current = null
    await requestRef.current
  }

  useEffect(() => {
    const sent = sentRef.current
    if (theme === sent.theme && live === sent.live) return
    sentRef.current = { theme, live }
    // Sans modification, il n'y a rien à montrer ni à garder.
    if (!dirty && theme === sent.theme) return
    if (pendingRef.current) window.clearTimeout(pendingRef.current.timer)
    pendingRef.current = { theme, live, timer: window.setTimeout(flush, SYNC_DELAY_MS) }
  }, [theme, live, dirty, flush])

  useEffect(() => {
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [flush])

  // --- Actions ---

  const attempt = async (action: () => Promise<string>) => {
    if (busy) return
    setBusy(true)
    try {
      await cancelPending()
      const message = await action()
      await onReload()
      notify(message, 'success')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Action impossible.', 'error')
      setBusy(false)
    }
  }

  /** La transparence vient de la sortie : l'enregistrer dans le thème l'imposerait aux autres. */
  const themeToSave = (): ThemeConfig => ({ ...theme, outputTransparent: preset?.theme.outputTransparent ?? false })

  const save = () => {
    if (!custom || !preset) {
      setNaming(true)
      return
    }
    void attempt(async () => {
      await updateCustomTheme(preset.id, preset.name, themeToSave())
      await setStageTheme(stage.id, preset.id)
      return `« ${preset.name} » enregistré.`
    })
  }

  const saveAs = (name: string) =>
    attempt(async () => {
      const created = await saveCustomTheme(name, themeToSave())
      await setStageTheme(stage.id, created.preset.id)
      return `Thème « ${name} » créé.`
    })

  const makeTransparent = async () => {
    const accepted = await confirm({ title: `Rendre « ${stage.name} » transparente ?`, message: 'Le fond de ses thèmes disparaît aussitôt : seuls les objets restent, par-dessus la caméra. À réserver à OBS, vMix ou NDI, pas à un projecteur.', confirmLabel: 'Rendre transparente' })
    if (!accepted) return
    try {
      await updateStage(stage.id, { output: { ...stage.output, transparent: true } })
      await onRefreshStages()
      // Le brouillon porte la transparence de la sortie telle qu'elle était à l'ouverture.
      draft.set({ ...theme, outputTransparent: true })
      notify(`« ${stage.name} » est transparente.`, 'success')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Réglage impossible.', 'error')
    }
  }

  const discard = async () => {
    if (!(await confirm({ title: 'Abandonner les modifications ?', message: 'Le thème reviendra à sa version enregistrée.', confirmLabel: 'Abandonner', danger: true }))) return
    void attempt(async () => {
      await discardStageTheme(stage.id)
      return 'Modifications abandonnées.'
    })
  }

  const remove = async () => {
    if (!preset) return
    if (!(await confirm({ title: `Supprimer « ${preset.name} » ?`, message: 'Les sorties qui utilisent ce thème reviendront à « Classique ».', confirmLabel: 'Supprimer', danger: true }))) return
    void attempt(async () => {
      await deleteTheme(preset.id)
      return `« ${preset.name} » supprimé.`
    })
  }

  const handleKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (event.defaultPrevented || !(event.ctrlKey || event.metaKey) || event.altKey || document.querySelector('dialog[open]')) return
    const key = event.key.toLowerCase()
    const typing = event.target instanceof HTMLTextAreaElement || (event.target instanceof HTMLInputElement && event.target.type !== 'range' && event.target.type !== 'color')
    const run = key === 's' ? save : typing ? null : key === 'z' ? (event.shiftKey ? draft.redo : draft.undo) : key === 'y' ? draft.redo : null
    if (!run) return
    event.preventDefault()
    run()
  })
  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  const iconButton = (label: string, Icon: typeof Undo2, disabled: boolean, run: () => void) => (
    <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tip={label} aria-label={label} disabled={disabled || busy} onClick={run}>
      <Icon className="rg-icon-sm" />
    </button>
  )

  const setStyle = (next: ThemeConfig, burst?: string) => draft.set(withContentTheme(theme, kind, next), burst && `${kind}:${burst}`)

  const leaveCanvas = async () => {
    if (!classic) {
      const accepted = await confirm({ title: 'Revenir aux réglages simples ?', message: 'Le dessin du canevas sera retiré de ce thème. Ctrl+Z le rétablit.', confirmLabel: 'Retirer le dessin', danger: true })
      if (!accepted) return
      setStyle({ ...style, canvas: null })
    }
    setSimple(true)
  }

  const header = (
    <header className="rg-panel-head">
      <div className="rg-segment" role="group" aria-label="Contenu à mettre en forme">
        <button type="button" aria-pressed={kind === 'verse'} onClick={() => onKindChange('verse')}>
          <BookOpen className="rg-icon-sm" aria-hidden="true" />
          Versets
        </button>
        <button type="button" aria-pressed={kind === 'song'} onClick={() => onKindChange('song')}>
          <Music className="rg-icon-sm" aria-hidden="true" />
          Chants
        </button>
      </div>
      <div className="rg-segment rg-segment-sm" role="group" aria-label="Façon de modifier">
        <button type="button" aria-pressed={!simple || !classic} onClick={() => setSimple(false)}>
          Canevas
        </button>
        <button type="button" aria-pressed={simple && classic} data-tip="Réglages guidés, sans objets libres" onClick={() => void leaveCanvas()}>
          Simple
        </button>
      </div>
      <span className="rg-spacer" />
      {iconButton('Annuler (Ctrl+Z)', Undo2, !draft.canUndo, draft.undo)}
      {iconButton('Rétablir (Ctrl+Y)', Redo2, !draft.canRedo, draft.redo)}
      {iconButton('Abandonner les modifications', RotateCcw, !dirty, () => void discard())}
      {custom ? iconButton('Supprimer ce thème', Trash2, false, () => void remove()) : null}
      <button type="button" className="rg-btn" disabled={busy} onClick={() => setNaming(true)}>
        <SaveAll className="rg-icon-sm" aria-hidden="true" />
        Enregistrer sous…
      </button>
      <button type="button" className="rg-btn" disabled={busy || !dirty} data-tip="Ctrl+S" onClick={save}>
        <Save className="rg-icon-sm" aria-hidden="true" />
        Enregistrer
      </button>
    </header>
  )

  const status = (
    <>
      <p className="rg-hint">
        {preset?.name ?? 'Thème'} sur {stage.name}
        {!dirty ? ' · enregistré' : live ? ' · modifié, déjà visible sur la sortie' : ' · modifié, invisible sur la sortie avant l’enregistrement'}
      </p>
      <span className="rg-spacer" />
      <span className="rg-design-live">
        Montrer en direct
        <Switch tone="program" checked={live} label={`Montrer les réglages en direct sur ${stage.name}`} onChange={setLive} />
      </span>
    </>
  )

  const dialog = naming ? (
    <NameDialog
      suggestion={suggestUniqueThemeName(preset?.builtin ? `${preset.name} (copie)` : (preset?.name ?? 'Nouveau thème'), presets)}
      busy={busy}
      onCancel={() => setNaming(false)}
      onConfirm={(name) => {
        setNaming(false)
        void saveAs(name)
      }}
    />
  ) : null

  if (!simple || !classic) {
    return (
      <>
        <CanvasEditor
          key={kind}
          name={preset?.name ?? 'Thème'}
          kind={kind}
          style={style}
          design={design}
          transparent={transparent}
          onMakeTransparent={() => void makeTransparent()}
          alternate={alternate}
          header={header}
          status={status}
          pageSettings={
            <>
              {kind === 'song' ? (
                <div className="rg-design-link">
                  {theme.song ? <Unlink className="rg-icon" aria-hidden="true" /> : <Link2 className="rg-icon" aria-hidden="true" />}
                  <p>{theme.song ? 'Les chants ont leur propre dessin.' : 'Les chants reprennent le dessin des versets. La première modification les sépare.'}</p>
                  {theme.song ? (
                    <button type="button" className="rg-btn" onClick={() => draft.set({ ...theme, song: null })}>
                      Suivre les versets
                    </button>
                  ) : null}
                </div>
              ) : null}
              {classic ? <p className="rg-canvas-note">Ce thème classique est montré en objets libres. Il ne change sur la sortie qu’après une modification enregistrée.</p> : null}
            </>
          }
          onChange={(canvas, burst) => setStyle({ ...style, canvas }, burst)}
          onStyleChange={(patch, burst) => setStyle({ ...style, ...patch }, burst)}
          onPlayTransition={() => setAlternate((value) => !value)}
          motion={{ profile, onProfileChange, profileNote }}
          notify={notify}
        />
        {dialog}
      </>
    )
  }

  return (
    <>
      <section className="rg-panel rg-design-stage" aria-label="Aperçu du thème">
        {header}
        <div className="rg-design-canvas">
          <div className="rg-design-screen">
            <PreviewStage state={preview} forceTransparent={transparent} />
            {guides ? (
              <span
                className="rg-design-guides"
                aria-hidden="true"
                style={{
                  inset: `${((style.safePaddingY ?? 96) / 1080) * 100}% ${((style.safePaddingX ?? 80) / 1920) * 100}%`,
                }}
              />
            ) : null}
          </div>
        </div>

        <footer className="rg-design-foot">
          <SegmentField label="Longueur de l'exemple" value={length} options={SAMPLE_LENGTHS} onChange={setLength} />
          <button type="button" className="rg-btn" aria-pressed={guides} onClick={() => setGuides(!guides)}>
            <Frame className="rg-icon-sm" aria-hidden="true" />
            Marges
          </button>
          {status}
        </footer>
      </section>

      <StylePanel
        key={kind}
        kind={kind}
        style={style}
        songSeparate={Boolean(theme.song)}
        onChange={setStyle}
        onSeparate={() => draft.set(withContentTheme(theme, 'song', style))}
        onFollowVerses={() => draft.set({ ...theme, song: null })}
        onPlayTransition={() => setAlternate((value) => !value)}
      />

      {dialog}
    </>
  )
}

interface NameDialogProps {
  suggestion: string
  busy: boolean
  onConfirm: (name: string) => void
  onCancel: () => void
}

function NameDialog({ suggestion, busy, onConfirm, onCancel }: NameDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState(suggestion)

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])

  return (
    <dialog ref={ref} className="rg-dialog" aria-label="Enregistrer le thème" onCancel={onCancel}>
      <form
        className="rg-dialog-body rg-design-name"
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          if (name.trim()) onConfirm(name.trim())
        }}
      >
        <h2>Enregistrer sous un nouveau nom</h2>
        <div className="rg-field">
          <input autoFocus value={name} maxLength={60} aria-label="Nom du thème" onFocus={(event) => event.target.select()} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="rg-design-row">
          <span className="rg-spacer" />
          <button type="button" className="rg-btn rg-btn-quiet" onClick={onCancel}>
            Annuler
          </button>
          <button type="submit" className="rg-btn" disabled={busy || !name.trim()}>
            <Save className="rg-icon-sm" aria-hidden="true" />
            Enregistrer
          </button>
        </div>
      </form>
    </dialog>
  )
}

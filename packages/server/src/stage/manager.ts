import type { DisplayTransition, MediaLayer, ProgramState, SongCue, StageConfig, StageDisplayState, StageRegistry, ThemeConfig, TimerState, WelcomeScreen } from '@verse-cast/shared'
import { acceptsMedia, activeOverlay, applyScreenBackground, backdropLooksOf, hasEmptyLayout, createDefaultProgramState, motionProfileOf, resolveSongContent, resolveStageContentOverride, selectSongVerses, resolveBackdrop, stageRole, themeShowsTimer, themeUsesVariable, welcomeMode } from '@verse-cast/shared'
import type { SessionManager } from '../session/manager.js'
import type { TimerManager } from '../timer/manager.js'
import { programUsesVerses } from '../display/program-manager.js'
import { describeTarget, followingVerses, resolveCardVerses, resolveDisplayVerses, resolveSongVerses, songForStage } from '../display/resolve.js'
import {
  getLiveStageIds,
  getStageById,
  getStageRegistry,
  getStageTheme,
  getStageThemeDraft,
  resolveTargetStageIds,
} from '../settings/stages.js'

type StageModeOverride = 'black'

export class StageManager {
  private stageModeOverrides = new Map<string, StageModeOverride>()
  /** Sorties laissées de côté par un envoi ciblé : elles gardent leur contenu. */
  private heldPrograms = new Map<string, ProgramState>()
  /** Média de chaque sortie, indépendant du texte à l'antenne. */
  private mediaLayers = new Map<string, { media: MediaLayer | null; transition?: DisplayTransition }>()

  /** Un contenu est déjà passé à l'antenne : l'accueil ne couvre plus ni la caméra, ni un fond choisi. */
  private started = process.env.VERSE_CAST_RECOVERED === '1'
  private startAnnounced = false
  private readonly initialRun: string

  constructor(
    private readonly timer: TimerManager,
    private readonly session: SessionManager,
  ) {
    this.initialRun = JSON.stringify(timer.getState().run)
  }

  getRegistry(): StageRegistry {
    return getStageRegistry()
  }

  clearStageOverrides(stageIds?: string[]): void {
    if (!stageIds || stageIds.length === 0) {
      this.stageModeOverrides.clear()
      return
    }
    for (const stageId of stageIds) {
      this.stageModeOverrides.delete(stageId)
    }
  }

  moveSongs(move: (cue: SongCue) => SongCue): void {
    for (const [id, program] of this.heldPrograms) {
      if (program.song) this.heldPrograms.set(id, { ...program, song: { ...program.song, cue: move(program.song.cue) } })
    }
  }

  /** Sorties que le contenu à l'antenne occupe ; `undefined` : toutes. */
  activeTargets(): string[] | undefined {
    if (this.heldPrograms.size === 0) return undefined
    return getStageRegistry().stages.map((stage) => stage.id).filter((id) => !this.heldPrograms.has(id))
  }

  releaseTimer(stageIds?: string[]): TimerState | null {
    return this.timer.release(stageIds)
  }

  /** À appeler avant un envoi : fige les sorties qui ne sont pas visées. */
  holdOthers(stageIds: string[] | undefined, current: ProgramState): void {
    if (!stageIds) {
      this.heldPrograms.clear()
      return
    }
    for (const { id } of getStageRegistry().stages) {
      if (stageIds.includes(id)) {
        this.heldPrograms.delete(id)
        continue
      }
      if (!this.heldPrograms.has(id)) {
        this.heldPrograms.set(id, current.mode === 'black' ? { ...current, mode: current.reference ? 'verse' : 'empty' } : current)
      }
      // Envoyer vers la scène pendant l'écran noir ne doit pas rallumer la salle.
      if (current.mode === 'black') this.stageModeOverrides.set(id, 'black')
    }
  }

  /** Pose un média derrière le texte, ou rend le fond du thème avec `null`. Renvoie les sorties touchées. */
  setMedia(media: MediaLayer | null, targets: string[] | undefined, transition?: DisplayTransition): string[] {
    const accepts = (stage: StageConfig) =>
      media ? acceptsMedia(stage, Boolean(applyOutputTransparency(getStageTheme(stage.id), stage).outputTransparent), targets) : !targets || targets.includes(stage.id)
    const stageIds = getStageRegistry().stages.filter(accepts).map((stage) => stage.id)
    for (const id of stageIds) this.mediaLayers.set(id, { media, transition })
    if (media && stageIds.length > 0) this.started = true
    return stageIds
  }

  /** Médias à l'antenne : leurs fichiers ne doivent pas être supprimés. */
  mediaUrls(): string[] {
    return [...this.mediaLayers.values()].flatMap(({ media }) => media?.url ?? [])
  }

  setStageBlack(stageIds: string[]): void {
    for (const stageId of stageIds) {
      this.stageModeOverrides.set(stageId, 'black')
    }
  }

  setStageEmpty(stageIds: string[]): void {
    for (const stageId of stageIds) {
      this.heldPrograms.set(stageId, createDefaultProgramState())
      this.stageModeOverrides.delete(stageId)
    }
  }

  composeStageState(stageId: string, global: ProgramState): StageDisplayState {
    const held = this.heldPrograms.get(stageId)
    const program = !held ? global : global.mode === 'black' ? { ...held, mode: 'black' as const } : held
    const stage = getStageById(stageId)
    const role = stageRole(stage).id
    const live = Boolean(stage?.enabled) && getLiveStageIds().includes(stageId)
    // L'écran noir cache le public : l'équipe garde ses paroles, et l'horloge son heure.
    const publicBlack = role !== 'public' && global.mode === 'black'
    const visible = publicBlack ? { ...program, mode: program.reference ? ('verse' as const) : ('empty' as const) } : program
    const state = this.composeContent(stageId, role === 'horloge' ? { ...visible, mode: 'empty' } : visible)
    const next = role === 'scene' && live ? this.following(state, program) : undefined
    // Tant que son thème d'origine n'est pas redessiné, l'horloge suit les réglages du minuteur.
    const board = role === 'horloge' && stage?.themeId === 'horloge' && getStageThemeDraft(stageId, 'horloge')?.live !== true
    const timer = live && state.mode !== 'black' ? this.timer.overlayFor(stageId, state.mode === 'verse', board) : undefined
    const clock = live && state.mode !== 'black' && themeShowsTimer(state.theme) ? this.timer.clock() : undefined
    const serviceName = live && themeUsesVariable(state.theme, 'service') ? this.session.getState().service?.name : undefined
    const showsBackground = state.mode === 'verse' || stage?.screen?.alwaysBackground !== false
    const overlay = live && state.mode !== 'black' && showsBackground ? activeOverlay(stage?.screen) : undefined
    const layer = live ? this.mediaLayers.get(stageId) : undefined
    if (global.mode !== 'empty' || (timer && this.timerRuns())) this.started = true
    // Au démarrage l'accueil passe avant tout ; ensuite, un minuteur, un média ou la suite du déroulé remplissent l'écran.
    const quiet = live && global.mode !== 'black' && program.mode === 'empty' && state.mode === 'empty' && (!this.started || (!timer && !next && !layer?.media))
    const welcome = quiet && stage ? this.welcomeFor(stage, state, Boolean(overlay)) : undefined
    return {
      ...state,
      ...(stage ? { motionProfile: motionProfileOf(stage.output, Boolean(state.theme.outputTransparent)) } : {}),
      ...(welcome ? { welcome } : {}),
      ...(layer?.media ? { media: layer.media } : {}),
      ...(layer?.transition ? { mediaTransition: layer.transition } : {}),
      // Une couleur de sortie efface l'image du thème, pas les effets promis au média envoyé par-dessus.
      ...(live && stage?.screen?.background.mode === 'color' ? { backdropLooks: backdropLooksOf(getStageTheme(stageId)) } : {}),
      ...(overlay ? { overlay } : {}),
      ...(showsBackground ? {} : { noBackground: true }),
      ...(timer ? { timer } : {}),
      ...(clock ? { clock } : {}),
      ...(stage && themeUsesVariable(state.theme, 'sortie') ? { stageName: stage.name } : {}),
      ...(serviceName ? { serviceName } : {}),
      ...(next ? { next } : {}),
      ...(publicBlack ? { publicBlack } : {}),
      ...(live ? {} : { off: true }),
    }
  }

  /** L'opérateur a pris la main : fin du démarrage, même s'il n'a encore rien projeté. */
  endWelcome(): void {
    this.started = true
  }

  /** Vrai une seule fois, quand le culte vient de commencer. */
  takeStart(): boolean {
    if (!this.started || this.startAnnounced) return false
    this.startAnnounced = true
    return true
  }

  private welcomeFor(stage: StageConfig, state: StageDisplayState, overlay: boolean): WelcomeScreen | undefined {
    const mode = welcomeMode(stage, Boolean(state.theme.outputTransparent))
    if (mode === 'never') return undefined
    if (this.started) {
      // Un écran vide dessiné, un fond ou une image choisis par l'église occupent déjà l'écran, sauf demande contraire.
      const designed = stageRole(stage).id === 'public' && hasEmptyLayout(state.theme.canvas)
      const dressed = designed || overlay || (stage.screen && stage.screen.background.mode !== 'theme') || resolveBackdrop(state, 'verse', false).media
      if (mode === 'start' || (dressed && !stage.screen?.welcome)) return undefined
    }
    return { name: stage.name, ...(stageRole(stage).id === 'public' ? {} : { clock: true }) }
  }

  /** Un minuteur resté enregistré d'un culte précédent ne compte pas. */
  private timerRuns(): boolean {
    const { run } = this.timer.getState()
    if (!run || run.endsAt === null) return false
    return JSON.stringify(run) !== this.initialRun || (!run.up && run.endsAt > Date.now())
  }

  /** Ce que « Suivant » enverra après le contenu de cette sortie ; la suite d'un chant est déjà dans le chant. */
  private following(state: StageDisplayState, program: ProgramState): string | undefined {
    const queued = this.session.peekQueue()
    if (queued) return describeTarget(queued)
    const verse = state.mode === 'verse' && !program.song && !program.card ? state.verses[0] : undefined
    return verse && program.reference ? followingVerses(program.reference, verse.translationCode) : undefined
  }

  private composeContent(stageId: string, program: ProgramState): StageDisplayState {
    const stage = getStageById(stageId)
    const theme = applyScreenBackground(applyOutputTransparency(getStageTheme(stageId), stage), stage?.screen)
    const override = this.stageModeOverrides.get(stageId)

    if (program.mode === 'black' || override === 'black') {
      return {
        stageId,
        mode: 'black',
        layout: 'single',
        verses: [],
        theme,
      }
    }

    const live = Boolean(stage?.enabled) && getLiveStageIds().includes(stageId)
    if (!live || program.mode === 'empty') {
      return {
        stageId,
        mode: 'empty',
        layout: 'single',
        verses: [],
        theme,
      }
    }

    if (!programUsesVerses(program) || !program.reference) {
      return {
        stageId,
        mode: 'empty',
        layout: 'single',
        verses: [],
        theme,
      }
    }

    const own = stage?.contentOverride
    const content = resolveStageContentOverride(program, own)
    const resolved = program.song
      ? selectSongVerses(
          resolveSongVerses(songForStage(program.song, own?.songLines), program.reference, true).verses,
          resolveSongContent(program.dual, own),
        )
      : own?.verses === 'hide'
        ? null
        : program.card
        ? resolveCardVerses(program.card)
        : resolveDisplayVerses(
            program.reference,
            content.translation,
            content.dual,
            content.secondaryTranslation,
          )

    if (!resolved || resolved.verses.length === 0) {
      return {
        stageId,
        mode: 'empty',
        layout: 'single',
        verses: [],
        theme,
      }
    }

    return {
      stageId,
      mode: 'verse',
      layout: resolved.layout,
      verses: resolved.verses,
      theme,
      transition: program.transition,
    }
  }

  composeAll(program: ProgramState, stageIds?: string[]): StageDisplayState[] {
    const targets = resolveTargetStageIds(stageIds)
    return targets.map((stageId) => this.composeStageState(stageId, program))
  }

  /** État de chaque sortie déclarée ; une sortie désactivée est composée vide. */
  composeEvery(program: ProgramState): StageDisplayState[] {
    return this.composeAll(
      program,
      getStageRegistry().stages.map((stage) => stage.id),
    )
  }

  composePreview(program: ProgramState): StageDisplayState {
    const registry = getStageRegistry()
    return this.composeStageState(registry.previewStageId, program)
  }

  composeLegacy(program: ProgramState): StageDisplayState {
    return this.composeStageState('main', program)
  }
}

function applyOutputTransparency(theme: ThemeConfig, stage: StageConfig | null): ThemeConfig {
  if (!stage?.output.transparent) return theme
  return {
    ...theme,
    outputTransparent: true,
  }
}

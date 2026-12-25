import type { ProgramState, StageConfig, StageDisplayState, StageRegistry, ThemeConfig } from '@verse-cast/shared'
import { createEmptyDisplayState, resolveSongContent, resolveStageContentOverride, selectSongVerses, stageRole, themeShowsTimer } from '@verse-cast/shared'
import type { SessionManager } from '../session/manager.js'
import type { TimerManager } from '../timer/manager.js'
import { programUsesVerses } from '../display/program-manager.js'
import { resolveDisplayVerses, resolveSongVerses } from '../display/resolve.js'
import {
  getLiveStageIds,
  getStageById,
  getStageRegistry,
  getStageTheme,
  resolveTargetStageIds,
} from '../settings/stages.js'

type StageModeOverride = 'black' | 'empty'

export class StageManager {
  private stageModeOverrides = new Map<string, StageModeOverride>()

  constructor(
    private readonly timer: TimerManager,
    private readonly session: SessionManager,
  ) {}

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

  setStageBlack(stageIds: string[]): void {
    for (const stageId of stageIds) {
      this.stageModeOverrides.set(stageId, 'black')
    }
  }

  setStageEmpty(stageIds: string[]): void {
    for (const stageId of stageIds) {
      this.stageModeOverrides.set(stageId, 'empty')
    }
  }

  composeStageState(stageId: string, program: ProgramState): StageDisplayState {
    const stage = getStageById(stageId)
    const role = stageRole(stage).id
    const live = Boolean(stage?.enabled) && getLiveStageIds().includes(stageId)
    // L'écran noir cache le public : l'équipe garde ses paroles, et l'horloge son heure.
    const publicBlack = role !== 'public' && program.mode === 'black'
    const visible = publicBlack ? { ...program, mode: program.reference ? ('verse' as const) : ('empty' as const) } : program
    const state = this.composeContent(stageId, role === 'horloge' ? { ...visible, mode: 'empty' } : visible)
    const next = role === 'scene' && live ? this.session.peekQueue()?.reference : undefined
    const timer = live && state.mode !== 'black' ? this.timer.overlayFor(stageId, state.mode === 'verse') : undefined
    const clock = live && state.mode !== 'black' && themeShowsTimer(state.theme) ? this.timer.clock() : undefined
    return {
      ...state,
      ...(timer ? { timer } : {}),
      ...(clock ? { clock } : {}),
      ...(next ? { next } : {}),
      ...(publicBlack ? { publicBlack } : {}),
      ...(live ? {} : { off: true }),
    }
  }

  private composeContent(stageId: string, program: ProgramState): StageDisplayState {
    const stage = getStageById(stageId)
    const theme = applyOutputTransparency(getStageTheme(stageId), stage)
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
    if (!live || program.mode === 'empty' || override === 'empty') {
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
          resolveSongVerses(program.song, program.reference, true).verses,
          resolveSongContent(program.dual, own),
        )
      : own?.verses === 'hide'
        ? null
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

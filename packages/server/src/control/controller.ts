import { buildSongSlides, findSectionSlide, formatReference, getBookByOrder, parseReference, type ControlCommand, type DisplayTransition } from '@verse-cast/shared'
import { getVersesByReference } from '../db.js'
import { playNextInQueue, pushDisplay, releaseTimer, type DisplayContext } from '../display/push.js'
import { publishTimer } from '../routes/timer.js'
import { getSong } from '../songs/store.js'
import { getSongLimits } from '../settings/stages.js'
import { broadcastLiveStages } from '../stage/broadcast.js'
import type { TimerManager } from '../timer/manager.js'
import { Autoplay } from './autoplay.js'

const DEFAULT_AUTOPLAY_SECONDS = 10

/** Exécute les commandes venues du clicker, de MIDI et d'OSC. Renvoie la raison d'un refus, sinon `null`. */
export class Controller {
  readonly autoplay: Autoplay

  constructor(
    private readonly context: DisplayContext,
    private readonly timer: TimerManager,
  ) {
    this.autoplay = new Autoplay(context)
    context.programManager.onChange = (program) => this.autoplay.follow(program)
  }

  run(command: ControlCommand): string | null {
    const { programManager, stageManager, wsHub } = this.context
    switch (command.type) {
      case 'next':
        return this.step(1, command.transition)
      case 'previous':
        return this.step(-1)
      case 'rundown':
        return playNextInQueue(this.context).error ?? null
      case 'slide':
        return this.showSlide(() => command.value - 1)
      case 'section':
        return this.showSlide((labels, current) => findSectionSlide(labels, command.value, current))
      case 'black':
        stageManager.clearStageOverrides()
        programManager.toggleBlack()
        broadcastLiveStages(programManager, stageManager, wsHub, 'display:black')
        return null
      case 'clear':
        stageManager.clearStageOverrides()
        programManager.clear()
        stageManager.holdOthers(undefined, programManager.getProgram())
        releaseTimer(this.context)
        broadcastLiveStages(programManager, stageManager, wsHub, 'display:clear')
        return null
      case 'autoplay':
        return this.toggleAutoplay()
      case 'timer-toggle':
        return this.runTimer({ type: this.timer.getState().run?.endsAt == null ? 'resume' : 'pause' })
      case 'timer-stop':
        return this.runTimer({ type: 'stop' })
      case 'timer-step':
        return this.runTimer({ type: 'next-step' })
      case 'timer-add':
        return this.runTimer({ type: 'adjust', minutes: command.value })
    }
  }

  private runTimer(action: Parameters<TimerManager['apply']>[0]): string | null {
    const state = this.timer.apply(action)
    if (!state) return 'Le minuteur ne peut pas faire cela maintenant.'
    publishTimer(this.context, state)
    return null
  }

  private toggleAutoplay(): string | null {
    if (this.autoplay.getState()) {
      this.autoplay.stop()
      return null
    }
    const { song, dual } = this.context.programManager.getProgram()
    if (!song) return 'Aucun chant à l’antenne.'
    const timed = Boolean(getSong(song.cue.id)?.timings?.length)
    this.autoplay.start({ songId: song.cue.id, slide: song.cue.slide, mode: timed ? 'timed' : 'interval', seconds: DEFAULT_AUTOPLAY_SECONDS, loop: false, dual })
    return null
  }

  private showSlide(choose: (labels: string[], current: number) => number): string | null {
    const { song, dual } = this.context.programManager.getProgram()
    const stored = song && getSong(song.cue.id)
    if (!song || !stored) return 'Aucun chant à l’antenne.'
    const labels = buildSongSlides(stored, getSongLimits()).map((slide) => slide.label)
    const slide = choose(labels, song.cue.slide)
    if (labels[slide] === undefined) return 'Cette partie n’existe pas dans le chant.'
    pushDisplay(this.context, { reference: '', translation: '', dual, song: { id: stored.id, slide } }, { stageIds: this.context.stageManager.activeTargets() })
    return null
  }

  /** Diapositive voisine du chant, puis déroulé ; pour un verset, déroulé puis verset voisin. */
  private step(direction: 1 | -1, transition?: DisplayTransition): string | null {
    const { programManager, stageManager, sessionManager } = this.context
    const { song, reference, translation, dual, secondaryTranslation } = programManager.getProgram()
    const stageIds = stageManager.activeTargets()
    const hasQueue = sessionManager.peekQueue() !== null

    if (song) {
      const slide = song.cue.slide + direction
      if (slide >= 0 && pushDisplay(this.context, { reference: '', translation: '', dual, song: { id: song.cue.id, slide } }, { stageIds, transition })) return null
      if (direction > 0 && hasQueue) return playNextInQueue(this.context, { stageIds, transition }).error ?? null
      return direction > 0 ? 'C’est la dernière diapositive du chant.' : 'C’est la première diapositive du chant.'
    }
    if (direction > 0 && hasQueue) return playNextInQueue(this.context, { stageIds, transition }).error ?? null

    const parsed = reference ? parseReference(reference) : null
    const book = parsed && getBookByOrder(parsed.bookOrder)
    if (!parsed || !book) return direction > 0 ? 'Le déroulé est vide.' : 'Rien avant cet élément.'
    const size = (parsed.verseEnd ?? parsed.verseStart) - parsed.verseStart + 1
    const verseStart = Math.max(1, direction > 0 ? parsed.verseStart + size : parsed.verseStart - size)
    const verseEnd = direction > 0 ? verseStart + size - 1 : parsed.verseStart - 1
    const found = verseEnd < verseStart ? [] : getVersesByReference(translation, { ...parsed, verseStart, verseEnd })
    if (found.length === 0) return direction > 0 ? 'Fin du chapitre.' : 'Début du chapitre.'
    const target = formatReference(book, parsed.chapter, verseStart, found[found.length - 1]!.verse)
    pushDisplay(this.context, { reference: target, translation, dual, secondaryTranslation }, { stageIds, transition })
    return null
  }
}

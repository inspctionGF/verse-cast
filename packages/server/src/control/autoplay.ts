import { buildSongSlides, slideStarts, type AutoplayState, type ProgramState } from '@verse-cast/shared'
import { pushDisplay, type DisplayContext } from '../display/push.js'
import { getSong } from '../songs/store.js'
import { getSongLimits } from '../settings/stages.js'

export interface AutoplayOptions {
  songId: string
  /** Première diapositive si le chant n'est pas encore à l'antenne. */
  slide: number
  /** Repart de `slide` même si le chant est déjà à l'antenne. */
  restart?: boolean
  mode: AutoplayState['mode']
  seconds: number
  loop: boolean
  dual: boolean
  stageIds?: string[]
}

/** Fait avancer les diapositives d'un chant. L'état vit ici : fermer la régie ne l'arrête pas. */
export class Autoplay {
  private options: (AutoplayOptions & { title: string }) | null = null
  private timer: NodeJS.Timeout | null = null
  private nextAt: number | null = null

  constructor(private readonly context: DisplayContext) {}

  getState(): AutoplayState | null {
    if (!this.options) return null
    const { songId, title, mode, seconds, loop } = this.options
    return { songId, title, mode, seconds, loop, nextAt: this.nextAt, serverNow: Date.now() }
  }

  /** `false` : le chant ou sa diapositive n'existe plus. */
  start(options: AutoplayOptions): boolean {
    const song = getSong(options.songId)
    if (!song) return false
    this.stop()
    this.options = { ...options, title: song.title }
    const program = this.context.programManager.getProgram()
    if (!options.restart && program.mode === 'verse' && program.song?.cue.id === options.songId) this.follow(program)
    else if (!this.show(options.slide)) this.stop()
    return this.options !== null
  }

  stop(): void {
    this.cancel()
    if (!this.options) return
    this.options = null
    this.publish()
  }

  /** Une diapositive envoyée à la main repart de là ; tout autre contenu arrête le défilement. */
  follow(program: ProgramState, base = Date.now()): void {
    if (!this.options) return
    if (program.song?.cue.id !== this.options.songId) {
      this.stop()
      return
    }
    this.cancel()
    if (program.mode === 'verse') {
      const { slide } = program.song.cue
      this.nextAt = base + this.duration(slide)
      this.timer = setTimeout(() => this.advance(slide), Math.max(0, this.nextAt - Date.now()))
      this.timer.unref()
    }
    this.publish()
  }

  private readSong() {
    const song = this.options && getSong(this.options.songId)
    return { slides: song ? buildSongSlides(song, getSongLimits()) : [], timings: song?.timings ?? [] }
  }

  private duration(slide: number): number {
    const { mode, seconds } = this.options!
    if (mode === 'timed') {
      const { slides, timings } = this.readSong()
      const starts = slideStarts(slides, timings)
      const [from, to] = [starts[slide], starts[slide + 1]]
      if (from != null && to != null && to > from) return (to - from) * 1000
    }
    return seconds * 1000
  }

  private advance(slide: number): void {
    const { slides } = this.readSong()
    const next = slide + 1 < slides.length ? slide + 1 : this.options?.loop && slides.length > 0 ? 0 : -1
    if (next < 0 || !this.show(next, this.nextAt ?? undefined)) this.stop()
  }

  private show(slide: number, base?: number): boolean {
    const { songId, dual, stageIds } = this.options!
    const { programManager, stageManager } = this.context
    const current = programManager.getProgram()
    const running = current.song?.cue.id === songId
    const shown = pushDisplay(
      this.context,
      { reference: '', translation: '', dual: running ? current.dual : dual, song: { id: songId, slide } },
      { stageIds: running ? stageManager.activeTargets() : stageIds },
    )
    // L'envoi a déjà relancé le compte ; on le recale sur l'heure prévue pour ne pas prendre de retard.
    if (shown && base !== undefined) this.follow(programManager.getProgram(), base)
    return shown !== null
  }

  private cancel(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    this.nextAt = null
  }

  private publish(): void {
    this.context.wsHub.broadcast({ type: 'autoplay:sync', payload: this.getState() })
  }
}

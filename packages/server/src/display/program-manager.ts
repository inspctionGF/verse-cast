import type { DisplayTransition, ProgramState, VersePayload } from '@verse-cast/shared'
import { createDefaultProgramState } from '@verse-cast/shared'

interface VerseSnapshot {
  reference: string
  translation: string
  dual: boolean
  secondaryTranslation?: string
}

export class ProgramManager {
  private program: ProgramState = createDefaultProgramState()
  private lastVerseSnapshot: VerseSnapshot | null = null

  getProgram(): ProgramState {
    return structuredClone(this.program)
  }

  showVerses(
    reference: string,
    translation: string,
    dual: boolean,
    secondaryTranslation?: string,
    transition?: DisplayTransition,
  ): ProgramState {
    this.lastVerseSnapshot = { reference, translation, dual, secondaryTranslation }
    this.program = {
      mode: 'verse',
      reference,
      translation,
      dual,
      secondaryTranslation,
      transition,
    }
    return this.getProgram()
  }

  flip(): ProgramState {
    if (this.program.mode === 'verse') {
      return this.setBlack()
    }
    if (this.program.mode === 'black') {
      this.program = createDefaultProgramState()
      return this.getProgram()
    }
    if (this.lastVerseSnapshot) {
      const snap = this.lastVerseSnapshot
      return this.showVerses(snap.reference, snap.translation, snap.dual, snap.secondaryTranslation)
    }
    return this.getProgram()
  }

  setBlack(): ProgramState {
    this.program = {
      ...this.program,
      mode: 'black',
    }
    return this.getProgram()
  }

  /** Bascule l'écran noir : le contenu masqué revient à l'antenne au second appel. */
  toggleBlack(): ProgramState {
    if (this.program.mode !== 'black') return this.setBlack()
    this.program = { ...this.program, mode: this.program.reference ? 'verse' : 'empty' }
    return this.getProgram()
  }

  clear(): ProgramState {
    this.program = createDefaultProgramState()
    this.lastVerseSnapshot = null
    return this.getProgram()
  }

  getLastVerseSnapshot(): VerseSnapshot | null {
    return this.lastVerseSnapshot ? structuredClone(this.lastVerseSnapshot) : null
  }
}

export function programUsesVerses(program: ProgramState): boolean {
  return program.mode === 'verse' && Boolean(program.reference)
}

export function snapshotToHistoryVerses(_verses: VersePayload[]): VersePayload[] {
  return _verses
}

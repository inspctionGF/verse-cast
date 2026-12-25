import type { DisplayTransition, ProgramState } from '@verse-cast/shared'
import { createDefaultProgramState } from '@verse-cast/shared'

type ProgramContent = Omit<ProgramState, 'mode' | 'transition'>

export class ProgramManager {
  private program: ProgramState = createDefaultProgramState()
  private lastContent: ProgramContent | null = null
  /** Appelé après chaque changement de l'antenne. */
  onChange: ((program: ProgramState) => void) | null = null

  getProgram(): ProgramState {
    return structuredClone(this.program)
  }

  show(content: ProgramContent, transition?: DisplayTransition): ProgramState {
    this.lastContent = content
    this.program = { ...content, mode: 'verse', transition }
    return this.changed()
  }

  flip(): ProgramState {
    if (this.program.mode === 'verse') {
      return this.setBlack()
    }
    if (this.program.mode === 'black') {
      this.program = createDefaultProgramState()
      return this.changed()
    }
    return this.lastContent ? this.show(this.lastContent) : this.getProgram()
  }

  setBlack(): ProgramState {
    this.program = {
      ...this.program,
      mode: 'black',
    }
    return this.changed()
  }

  /** Bascule l'écran noir : le contenu masqué revient à l'antenne au second appel. */
  toggleBlack(): ProgramState {
    if (this.program.mode !== 'black') return this.setBlack()
    this.program = { ...this.program, mode: this.program.reference ? 'verse' : 'empty' }
    return this.changed()
  }

  clear(): ProgramState {
    this.program = createDefaultProgramState()
    this.lastContent = null
    return this.changed()
  }

  private changed(): ProgramState {
    this.onChange?.(this.getProgram())
    return this.getProgram()
  }
}

export function programUsesVerses(program: ProgramState): boolean {
  return program.mode === 'verse' && Boolean(program.reference)
}

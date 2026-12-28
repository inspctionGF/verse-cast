import { songStages } from './song-lyrics.js'
import { MAX_LINES_PER_SLIDE } from './song-types.js'
import { stageRole, type StageRegistry } from './stage-types.js'

/** Sortie en service qui montre les chants. */
export interface SongOutput {
  id: string
  name: string
  /** Lignes par écran ; `null` : la diapositive entière. */
  lines: number | null
  /** La salle ou la diffusion : un texte trop petit y gêne l'assemblée. */
  isPublic: boolean
}

export const songOutputs = (registry: Pick<StageRegistry, 'stages' | 'liveStageIds'>): SongOutput[] =>
  songStages(registry).map((stage) => ({
    id: stage.id,
    name: stage.name,
    lines: stage.contentOverride?.songLines || null,
    isPublic: stageRole(stage).id === 'public',
  }))

export const screenCount = (count: number, { lines }: Pick<SongOutput, 'lines'>) => (lines ? Math.ceil(count / lines) : 1)

/** Sorties qui changent d'écran au début de cette ligne, comptée depuis 0. */
export const outputsCuttingAt = (line: number, outputs: SongOutput[]) => outputs.filter(({ lines }) => line > 0 && lines !== null && line % lines === 0)

const aligned = (a: number, b: number) => a % b === 0 || b % a === 0

export interface LinesDrift {
  /** Sorties qui changent au milieu d'un écran de celle-ci. */
  others: SongOutput[]
  /** Nombres proches qui restent alignés avec toutes les sorties. */
  suggestions: number[]
}

/** Deux découpages ne restent ensemble que si l'un divise l'autre : 4 et 2, mais pas 4 et 3. */
export function songLinesDrift(outputs: SongOutput[], id: string): LinesDrift | null {
  const own = outputs.find((output) => output.id === id)?.lines
  const rest = outputs.filter((output) => output.id !== id && output.lines !== null)
  if (!own) return null
  const others = rest.filter(({ lines }) => !aligned(own, lines!))
  if (others.length === 0) return null
  const fitting = Array.from({ length: MAX_LINES_PER_SLIDE }, (_, index) => index + 1).filter((lines) => rest.every((output) => aligned(lines, output.lines!)))
  const suggestions = fitting
    .filter((lines) => lines > 1 || fitting.length === 1)
    .sort((a, b) => Math.abs(a - own) - Math.abs(b - own))
    .slice(0, 2)
    .sort((a, b) => a - b)
  return { others, suggestions }
}

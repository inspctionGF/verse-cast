import type { SongSlide } from './song-types.js'

/** Instant, en secondes, où une ligne se chante. */
export interface LineTiming {
  at: number
  text: string
}

const bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

/**
 * Début de chaque diapositive, retrouvé par ses paroles : le chant peut être redécoupé ou corrigé
 * sans perdre son minutage. `null` quand la ligne n'existe plus.
 */
export function slideStarts(slides: Pick<SongSlide, 'text'>[], timings: LineTiming[]): Array<number | null> {
  const sung = timings.map((timing) => ({ at: timing.at, text: bare(timing.text) })).filter((timing) => timing.text)
  let cursor = 0
  return slides.map(({ text }) => {
    const lines = text.split('\n').map(bare).filter(Boolean)
    const found = sung.findIndex((timing, index) => index >= cursor && timing.text === lines[0])
    if (found < 0) return null
    cursor = found + lines.length
    return sung[found]!.at
  })
}

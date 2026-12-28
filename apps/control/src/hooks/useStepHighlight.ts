import { useEffect, type RefObject } from 'react'
import type { DisplayState } from '@verse-cast/shared'

export type StepTone = 'preview' | 'program'

/** Texte des lignes en cours, dans chaque langue affichée ; vide quand l'étape remplit l'écran. */
export function activeLines({ mode, verses }: Pick<DisplayState, 'mode' | 'verses'>): Array<{ text: string; from: number; to: number }> {
  const step = verses[0]?.song?.step
  if (!step || mode !== 'verse') return []
  const total = verses[0]!.text.split('\n').length
  return verses.flatMap(({ text }) => {
    const lines = text.split('\n')
    // Une traduction qui n'a pas une ligne par parole ne se repère pas.
    if (lines.length !== total || step.line + step.count > total) return []
    const from = lines.slice(0, step.line).reduce((sum, line) => sum + line.length + 1, 0)
    return { text, from, to: from + lines.slice(step.line, step.line + step.count).join('\n').length }
  })
}

/**
 * Colore les lignes en cours sur un moniteur de la régie, sans toucher au dessin de la sortie :
 * le navigateur peint par-dessus le texte (CSS Custom Highlight), et la page `/output` ignore tout ceci.
 */
export function useStepHighlight(ref: RefObject<HTMLElement | null>, state: DisplayState, tone: StepTone | undefined): void {
  const key = tone ? JSON.stringify(activeLines(state)) : '[]'

  useEffect(() => {
    const root = ref.current
    const wanted = JSON.parse(key) as ReturnType<typeof activeLines>
    if (!root || !tone || wanted.length === 0 || !('highlights' in CSS)) return
    const name = `rg-step-${tone}`
    let frame = 0

    const paint = () => {
      const ranges: Range[] = []
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const node = walker.currentNode as Text
        // Le thème peut changer la casse, jamais la longueur ni les retours à la ligne.
        const data = node.data.toLocaleLowerCase('fr')
        for (const { text, from, to } of wanted) {
          const at = data.length === node.data.length ? data.indexOf(text.toLocaleLowerCase('fr')) : -1
          if (at < 0) continue
          const range = document.createRange()
          range.setStart(node, at + from)
          range.setEnd(node, at + to)
          ranges.push(range)
          break
        }
      }
      CSS.highlights.set(name, new Highlight(...ranges))
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(paint)
    }

    paint()
    // Un fondu ou un thème qui change recrée le texte.
    const observer = new MutationObserver(schedule)
    observer.observe(root, { childList: true, characterData: true, subtree: true })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      CSS.highlights.delete(name)
    }
  }, [ref, key, tone])
}

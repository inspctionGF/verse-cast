import { useLayoutEffect, useRef } from 'react'

const MIN_SIZE = 18
/** Part de la largeur sous laquelle une parole serait trop petite : on accepte alors de couper les lignes. */
const WHOLE_LINE_RATIO = 0.04

/**
 * Donne au texte la plus grande taille qui tient dans son cadre.
 * `content` : tout ce qui change la mesure ; le cadre est l'élément parent, sans marge interne.
 * `keepLines` : garde les lignes d'un chant entières tant que le texte reste lisible.
 */
export function useFittedText<Element extends HTMLElement>(content: string, keepLines: boolean) {
  const ref = useRef<Element>(null)

  useLayoutEffect(() => {
    const text = ref.current
    const frame = text?.parentElement
    if (!text || !frame) return
    let disposed = false

    const largest = (whiteSpace: string) => {
      text.style.whiteSpace = whiteSpace
      const { clientWidth: width, clientHeight: height } = frame
      let low = MIN_SIZE
      // Au-delà, un verset très court crierait plus fort qu'il ne se lit.
      let high = Math.max(low, Math.min(height * 0.3, width * 0.095))
      while (high - low > 0.5) {
        const middle = (low + high) / 2
        text.style.fontSize = `${middle}px`
        if (text.scrollHeight <= height && text.scrollWidth <= width) low = middle
        else high = middle
      }
      text.style.fontSize = `${low}px`
      return low
    }

    const fit = () => {
      if (disposed) return
      if (!keepLines || largest('pre') < frame.clientWidth * WHOLE_LINE_RATIO) largest(keepLines ? 'pre-line' : '')
    }

    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(frame)
    void document.fonts.ready.then(fit)
    return () => {
      disposed = true
      observer.disconnect()
    }
  }, [content, keepLines])

  return ref
}

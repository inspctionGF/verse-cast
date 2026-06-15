import { useCallback, useEffect, useState } from 'react'

const STORAGE_PREFIX = 'verse-cast:pane:'

function readStored(id: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${id}`)
    if (raw === '0') return false
    if (raw === '1') return true
  } catch {
    /* ignore */
  }
  return fallback
}

function writeStored(id: string, expanded: boolean): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${id}`, expanded ? '1' : '0')
  } catch {
    /* ignore */
  }
}

export function requestExpandPanel(id: string): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${id}`, '1')
    window.dispatchEvent(new CustomEvent('verse-cast:expand-pane', { detail: { id } }))
  } catch {
    /* ignore */
  }
}

export function usePanelCollapse(id: string, defaultExpanded = true) {
  const [expanded, setExpanded] = useState(() => readStored(id, defaultExpanded))

  const toggle = useCallback(() => {
    setExpanded((value) => {
      const next = !value
      writeStored(id, next)
      return next
    })
  }, [id])

  const set = useCallback(
    (next: boolean) => {
      setExpanded(next)
      writeStored(id, next)
    },
    [id],
  )

  useEffect(() => {
    function onExpand(event: Event) {
      const detail = (event as CustomEvent<{ id: string }>).detail
      if (detail?.id !== id) return
      set(true)
    }
    window.addEventListener('verse-cast:expand-pane', onExpand)
    return () => window.removeEventListener('verse-cast:expand-pane', onExpand)
  }, [id, set])

  return { expanded, toggle, setExpanded: set }
}

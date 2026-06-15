import { useEffect, useRef, useState } from 'react'
import type { DisplayState, VersePayload } from '@verse-cast/shared'

export interface VerseSnapshot {
  key: string
  verses: VersePayload[]
  layout: DisplayState['layout']
}

export interface VerseCrossfadeState {
  hidden: boolean
  active: VerseSnapshot
  incoming: VerseSnapshot | null
  incomingOpacity: number
}

function buildSnapshot(state: DisplayState, verseKey: string): VerseSnapshot {
  return {
    key: verseKey,
    verses: state.verses,
    layout: state.layout,
  }
}

export function useVerseCrossfade(
  state: DisplayState,
  transitionMs: number,
): VerseCrossfadeState {
  const hidden =
    state.mode === 'black' || state.mode === 'empty' || state.verses.length === 0
  const verseKey = state.verses.map((verse) => `${verse.translationCode}-${verse.reference}`).join('|')
  const stateRef = useRef(state)
  stateRef.current = state

  const [active, setActive] = useState<VerseSnapshot>(() => buildSnapshot(state, verseKey))
  const [incoming, setIncoming] = useState<VerseSnapshot | null>(null)
  const [incomingOpacity, setIncomingOpacity] = useState(0)
  const activeKeyRef = useRef(active.key)
  const incomingKeyRef = useRef<string | null>(null)
  const comingFromHiddenRef = useRef(hidden)
  const cleanupTimerRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)

  useEffect(() => {
    const nextSnapshot = buildSnapshot(stateRef.current, verseKey)

    if (cleanupTimerRef.current !== null) {
      window.clearTimeout(cleanupTimerRef.current)
      cleanupTimerRef.current = null
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }

    if (hidden) {
      setIncoming(null)
      setIncomingOpacity(0)
      incomingKeyRef.current = null
      activeKeyRef.current = verseKey
      comingFromHiddenRef.current = true
      return
    }

    if (activeKeyRef.current === verseKey && incomingKeyRef.current === null) {
      setActive(nextSnapshot)
      comingFromHiddenRef.current = false
      return
    }

    if (activeKeyRef.current === verseKey && incomingKeyRef.current === verseKey) {
      return
    }

    if (comingFromHiddenRef.current) {
      setActive(nextSnapshot)
      setIncoming(null)
      setIncomingOpacity(0)
      incomingKeyRef.current = null
      activeKeyRef.current = verseKey
      comingFromHiddenRef.current = false
      return
    }

    incomingKeyRef.current = verseKey
    setIncoming(nextSnapshot)
    setIncomingOpacity(0)

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = requestAnimationFrame(() => {
        setIncomingOpacity(1)
        rafRef.current = null
      })
    })

    cleanupTimerRef.current = window.setTimeout(() => {
      setActive(nextSnapshot)
      activeKeyRef.current = verseKey
      incomingKeyRef.current = null
      setIncoming(null)
      setIncomingOpacity(0)
      cleanupTimerRef.current = null
    }, transitionMs)

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      if (cleanupTimerRef.current !== null) {
        window.clearTimeout(cleanupTimerRef.current)
        cleanupTimerRef.current = null
      }
    }
  }, [hidden, verseKey, transitionMs])

  return {
    hidden,
    active,
    incoming,
    incomingOpacity,
  }
}

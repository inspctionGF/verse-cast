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
  isTransitioning: boolean
}

function buildSnapshot(state: DisplayState, verseKey: string): VerseSnapshot {
  return {
    key: verseKey,
    verses: state.verses,
    layout: state.layout,
  }
}

function commitSnapshot(
  nextSnapshot: VerseSnapshot,
  verseKey: string,
  refs: {
    activeKeyRef: { current: string }
    incomingKeyRef: { current: string | null }
    comingFromHiddenRef: { current: boolean }
  },
  setters: {
    setActive: (snapshot: VerseSnapshot) => void
    setIncoming: (snapshot: VerseSnapshot | null) => void
    setIncomingOpacity: (opacity: number) => void
  },
) {
  setters.setActive(nextSnapshot)
  setters.setIncoming(null)
  setters.setIncomingOpacity(0)
  refs.incomingKeyRef.current = null
  refs.activeKeyRef.current = verseKey
  refs.comingFromHiddenRef.current = false
}

export function useVerseCrossfade(
  state: DisplayState,
  transitionMs: number,
): VerseCrossfadeState {
  const hidden =
    state.mode === 'black' || state.mode === 'empty' || state.verses.length === 0
  const verseKey = state.verses
    .map((verse) => `${verse.translationCode}-${verse.reference}${verse.song ? `-${verse.song.screen ?? verse.song.slide}-${verse.text}` : verse.card ? `-${verse.text}` : ''}`)
    .join('|')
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
    const duration = Math.max(0, transitionMs)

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
      commitSnapshot(
        nextSnapshot,
        verseKey,
        { activeKeyRef, incomingKeyRef, comingFromHiddenRef },
        { setActive, setIncoming, setIncomingOpacity },
      )
      return
    }

    if (duration <= 0) {
      commitSnapshot(
        nextSnapshot,
        verseKey,
        { activeKeyRef, incomingKeyRef, comingFromHiddenRef },
        { setActive, setIncoming, setIncomingOpacity },
      )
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
      commitSnapshot(
        nextSnapshot,
        verseKey,
        { activeKeyRef, incomingKeyRef, comingFromHiddenRef },
        { setActive, setIncoming, setIncomingOpacity },
      )
      cleanupTimerRef.current = null
    }, duration)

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
    isTransitioning: incoming !== null,
  }
}

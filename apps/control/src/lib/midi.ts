import { useSyncExternalStore } from 'react'
import { SONG_SECTIONS, type ControlCommand } from '@verse-cast/shared'
import { runCommand } from './api'

export const MIDI_ACTIONS: ReadonlyArray<{ id: string; label: string; command: ControlCommand }> = [
  { id: 'next', label: 'Suivant', command: { type: 'next' } },
  { id: 'previous', label: 'Précédent', command: { type: 'previous' } },
  { id: 'black', label: 'Écran noir', command: { type: 'black' } },
  { id: 'clear', label: 'Vider les écrans', command: { type: 'clear' } },
  { id: 'rundown', label: 'Suivant du déroulé', command: { type: 'rundown' } },
  ...SONG_SECTIONS.slice(0, 3).map(({ id, label }) => ({ id: `section-${id}`, label: `Aller au ${label.toLowerCase()}`, command: { type: 'section', value: id } as const })),
  { id: 'autoplay', label: 'Défilement automatique', command: { type: 'autoplay' } },
  { id: 'timer-toggle', label: 'Pause du minuteur', command: { type: 'timer-toggle' } },
  { id: 'timer-step', label: 'Étape suivante du minuteur', command: { type: 'timer-step' } },
]

interface MidiState {
  enabled: boolean
  /** Bouton du contrôleur associé à chaque action. */
  bindings: Record<string, string>
  /** Action qui attend qu'on presse un bouton. */
  learning: string | null
  devices: string[]
  lastSignal: string | null
  error: string | null
}

const STORAGE_KEY = 'verse-cast:midi'
/** Au-dessus de la moitié, un bouton est enfoncé. */
const PRESSED = 64

function readStored(): Pick<MidiState, 'enabled' | 'bindings'> {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<MidiState>
    return { enabled: stored.enabled === true, bindings: stored.bindings ?? {} }
  } catch {
    return { enabled: false, bindings: {} }
  }
}

let state: MidiState = { ...readStored(), learning: null, devices: [], lastSignal: null, error: null }
const listeners = new Set<() => void>()

function update(patch: Partial<MidiState>) {
  state = { ...state, ...patch }
  if ('enabled' in patch || 'bindings' in patch) localStorage.setItem(STORAGE_KEY, JSON.stringify({ enabled: state.enabled, bindings: state.bindings }))
  listeners.forEach((listener) => listener())
}

/** Nom d'un signal reçu, ou `null` s'il ne vient pas d'un bouton qu'on enfonce. */
export function midiSignal([status = 0, number = 0, value = 0]: Uint8Array, held: Set<string>): string | null {
  const channel = (status & 0x0f) + 1
  const kind = status & 0xf0
  if (kind === 0xc0) return `Programme ${number} · canal ${channel}`
  if (kind === 0x90) return value > 0 ? `Note ${number} · canal ${channel}` : null
  if (kind !== 0xb0) return null
  const name = `Contrôle ${number} · canal ${channel}`
  const wasHeld = held.has(name)
  if (value < PRESSED) {
    held.delete(name)
    return null
  }
  held.add(name)
  return wasHeld ? null : name
}

const held = new Set<string>()

function receive(event: MIDIMessageEvent) {
  const signal = event.data && midiSignal(event.data, held)
  if (!signal) return
  if (state.learning) {
    const others = Object.entries(state.bindings).filter(([, bound]) => bound !== signal)
    update({ bindings: { ...Object.fromEntries(others), [state.learning]: signal }, learning: null, lastSignal: signal })
    return
  }
  update({ lastSignal: signal })
  const action = MIDI_ACTIONS.find((item) => state.bindings[item.id] === signal)
  // Un refus (« dernière diapositive ») n'a rien d'une panne : le bouton reste sans effet.
  if (action && active) runCommand(action.command).catch(() => undefined)
}

let access: MIDIAccess | null = null
/** Une seule fenêtre commande l'antenne, même si plusieurs sont ouvertes. */
let active = false
let release: (() => void) | null = null

function refreshInputs() {
  if (!access) return
  const inputs = [...access.inputs.values()]
  for (const input of inputs) input.onmidimessage = receive
  update({ devices: inputs.filter((input) => input.state === 'connected').map((input) => input.name ?? 'Contrôleur MIDI') })
}

export async function startMidi() {
  if (access || !state.enabled) return
  if (!navigator.requestMIDIAccess) {
    update({ error: 'Le MIDI fonctionne seulement sur l’ordinateur de la régie.' })
    return
  }
  try {
    access = await navigator.requestMIDIAccess()
    access.onstatechange = refreshInputs
    update({ error: null })
    refreshInputs()
    void navigator.locks?.request('verse-cast-midi', () => {
      active = true
      return new Promise<void>((resolve) => {
        release = resolve
      })
    })
  } catch {
    update({ error: 'L’accès aux contrôleurs MIDI a été refusé.' })
  }
}

export function setMidiEnabled(enabled: boolean) {
  update({ enabled, learning: null })
  if (enabled) {
    void startMidi()
    return
  }
  if (access) for (const input of access.inputs.values()) input.onmidimessage = null
  access = null
  active = false
  release?.()
  update({ devices: [] })
}

export const learnMidi = (action: string | null) => update({ learning: action })

export function forgetMidi(action: string) {
  const { [action]: _forgotten, ...bindings } = state.bindings
  update({ bindings })
}

export const useMidi = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )

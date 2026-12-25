import { createSocket, type Socket } from 'node:dgram'
import { DEFAULT_OSC, SONG_SECTIONS, type ControlCommand, type OscSettings, type OscStatus } from '@verse-cast/shared'
import { readSettingsFile, writeSettingsFile } from '../settings/file.js'

export interface OscMessage {
  address: string
  args: Array<number | string | boolean>
}

/** Lit un paquet OSC 1.0, lot compris. Un paquet abîmé ne donne rien. */
export function parseOsc(packet: Buffer): OscMessage[] {
  let at = 0
  const text = () => {
    const end = packet.indexOf(0, at)
    if (end < 0) throw new RangeError('texte non terminé')
    const value = packet.toString('utf8', at, end)
    at = (end + 4) & ~3
    return value
  }
  const number = (read: 'readInt32BE' | 'readFloatBE') => {
    const value = packet[read](at)
    at += 4
    return value
  }
  try {
    const address = text()
    if (address === '#bundle') {
      at += 8
      const messages: OscMessage[] = []
      while (at < packet.length) {
        const size = number('readInt32BE')
        if (size <= 0) break
        messages.push(...parseOsc(packet.subarray(at, at + size)))
        at += size
      }
      return messages
    }
    if (!address.startsWith('/')) return []
    const args: OscMessage['args'] = []
    for (const tag of at < packet.length ? text().slice(1) : '') {
      if (tag === 'i') args.push(number('readInt32BE'))
      else if (tag === 'f') args.push(number('readFloatBE'))
      else if (tag === 's') args.push(text())
      else if (tag === 'T' || tag === 'F') args.push(tag === 'T')
      else break
    }
    return [{ address, args }]
  } catch {
    return []
  }
}

const SIMPLE: Record<string, Exclude<ControlCommand, { value: unknown }>['type']> = {
  suivant: 'next',
  precedent: 'previous',
  deroule: 'rundown',
  noir: 'black',
  vider: 'clear',
  defilement: 'autoplay',
  'minuteur/pause': 'timer-toggle',
  'minuteur/arret': 'timer-stop',
  'minuteur/etape': 'timer-step',
}

export function oscToCommand({ address, args: [value] }: OscMessage): ControlCommand | null {
  const name = /^\/versecast\/(.+?)\/?$/i.exec(address)?.[1]?.toLowerCase()
  if (!name) return null
  if (name === 'diapositive') return typeof value === 'number' && value >= 1 ? { type: 'slide', value: Math.round(value) } : null
  if (name === 'minuteur/ajouter') return typeof value === 'number' && value !== 0 ? { type: 'timer-add', value } : null
  if (name === 'partie') {
    const section = SONG_SECTIONS.find((item) => item.id === String(value).toLowerCase())
    return section ? { type: 'section', value: section.id } : null
  }
  // Un bouton envoie 1 quand on l'enfonce, puis 0 quand on le relâche.
  if (value === 0 || value === false) return null
  const type = SIMPLE[name]
  return type ? { type } : null
}

export class OscReceiver {
  private socket: Socket | null = null
  private error: string | null = null
  private lastAddress: string | null = null

  constructor(private readonly run: (command: ControlCommand) => void) {}

  getStatus(): OscStatus {
    return { ...DEFAULT_OSC, ...readSettingsFile().osc, error: this.error, lastAddress: this.lastAddress }
  }

  async configure(settings: OscSettings): Promise<OscStatus> {
    writeSettingsFile({ ...readSettingsFile(), osc: settings })
    await this.restart()
    return this.getStatus()
  }

  async restart(): Promise<void> {
    await this.close()
    this.error = null
    const { enabled, port } = this.getStatus()
    if (!enabled) return
    const socket = createSocket('udp4')
    socket.on('message', (packet) => {
      for (const message of parseOsc(packet)) {
        this.lastAddress = message.address
        const command = oscToCommand(message)
        if (command) this.run(command)
      }
    })
    await new Promise<void>((resolve) => {
      socket.once('error', (error: NodeJS.ErrnoException) => {
        this.error = error.code === 'EADDRINUSE' ? `Le port ${port} est déjà pris par un autre logiciel.` : 'Le port OSC ne s’ouvre pas.'
        socket.close()
        resolve()
      })
      socket.bind(port, () => {
        this.socket = socket
        socket.removeAllListeners('error')
        socket.on('error', () => undefined)
        resolve()
      })
    })
  }

  close(): Promise<void> {
    const { socket } = this
    this.socket = null
    return new Promise((resolve) => (socket ? socket.close(() => resolve()) : resolve()))
  }
}

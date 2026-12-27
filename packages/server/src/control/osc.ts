import { createSocket, type Socket } from 'node:dgram'
import { DEFAULT_OSC, OSC_FEEDBACK, SONG_SECTIONS, type ControlCommand, type OscSettings, type OscStatus } from '@verse-cast/shared'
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

const padded = (text: string) => {
  const bytes = Buffer.from(text, 'utf8')
  return Buffer.concat([bytes, Buffer.alloc(4 - (bytes.length % 4))])
}

/** Un message OSC 1.0 avec un seul argument. */
export function encodeOsc(address: string, value: string | number): Buffer {
  const content = typeof value === 'string' ? padded(value) : Buffer.alloc(4)
  if (typeof value === 'number') content.writeInt32BE(value)
  return Buffer.concat([padded(address), padded(typeof value === 'string' ? ',s' : ',i'), content])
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
  /** Appareils entendus : messages de la seconde en cours. */
  private readonly senders = new Map<string, { since: number; count: number }>()
  private settings: OscSettings = DEFAULT_OSC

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
    this.senders.clear()
    this.settings = this.getStatus()
    const { enabled, port, lan } = this.settings
    if (!enabled) return
    const socket = createSocket('udp4')
    socket.on('message', (packet, { address }) => {
      if (!this.accepts(address)) return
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
      socket.bind(port, lan ? undefined : '127.0.0.1', () => {
        this.socket = socket
        socket.removeAllListeners('error')
        socket.on('error', () => undefined)
        resolve()
      })
    })
  }

  /** État de l'antenne pour les consoles qui affichent un retour. */
  sendState(reference: string, black: boolean): void {
    if (!this.socket || !this.settings.feedback) return
    const messages = [encodeOsc(OSC_FEEDBACK[0]!.address, reference), encodeOsc(OSC_FEEDBACK[1]!.address, black ? 1 : 0)]
    for (const address of this.senders.keys()) {
      for (const message of messages) this.socket.send(message, this.settings.feedbackPort, address, () => undefined)
    }
  }

  private accepts(address: string): boolean {
    const now = Date.now()
    const sender = this.senders.get(address)
    if (!sender || now - sender.since >= 1000) {
      this.senders.set(address, { since: now, count: 1 })
      return true
    }
    sender.count += 1
    return sender.count <= this.settings.perSecond
  }

  close(): Promise<void> {
    const { socket } = this
    this.socket = null
    return new Promise((resolve) => (socket ? socket.close(() => resolve()) : resolve()))
  }
}

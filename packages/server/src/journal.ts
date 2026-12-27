import type { FastifyInstance } from 'fastify'
import type { ControlCommand, JournalEntry, JournalSource } from '@verse-cast/shared'
import type { ProgramManager } from './display/program-manager.js'

const MAX_ENTRIES = 300

const COMMANDS: Record<ControlCommand['type'], string> = {
  next: 'Suivant',
  previous: 'Précédent',
  black: 'Écran noir, ou retour',
  clear: 'Programme vidé',
  rundown: 'Suivant du déroulé',
  autoplay: 'Défilement démarré ou arrêté',
  slide: 'Saut à une diapositive',
  section: 'Saut à une partie du chant',
  'timer-toggle': 'Minuteur mis en pause ou repris',
  'timer-stop': 'Minuteur arrêté',
  'timer-step': 'Étape suivante du minuteur',
  'timer-add': 'Minutes ajoutées au minuteur',
}

/** `shown` : le contenu à l'antenne après l'action précise de quoi il s'agit. */
const ACTIONS: Record<string, { label: string; shown?: boolean }> = {
  'POST /api/display': { label: 'Envoi', shown: true },
  'POST /api/queue/next': { label: 'Suivant du déroulé', shown: true },
  'POST /api/flip': { label: 'Programme basculé', shown: true },
  'POST /api/clear': { label: 'Écran noir, ou retour' },
  'POST /api/reset': { label: 'Programme vidé' },
  'POST /api/queue': { label: 'Ajout au déroulé' },
  'POST /api/queue/batch': { label: 'Ajout au déroulé' },
  'DELETE /api/queue/:id': { label: 'Retrait du déroulé' },
  'DELETE /api/queue': { label: 'Déroulé vidé' },
  'POST /api/agendas/:id/load': { label: 'Service chargé' },
  'PUT /api/media-layer': { label: 'Média changé' },
  'POST /api/autoplay': { label: 'Défilement démarré', shown: true },
  'DELETE /api/autoplay': { label: 'Défilement arrêté' },
  'POST /api/timer': { label: 'Minuteur' },
  'POST /api/stages': { label: 'Sortie ajoutée' },
  'DELETE /api/stages/:id': { label: 'Sortie supprimée' },
  'POST /api/stages/live': { label: 'Sorties activées ou coupées' },
  'POST /api/stages/:id/theme': { label: 'Thème d’une sortie changé' },
  'POST /api/themes/active': { label: 'Thème projeté changé' },
  'POST /api/ndi': { label: 'NDI activé ou coupé' },
  'POST /api/obs/source': { label: 'Source créée dans OBS' },
  'POST /api/companion/login': { label: 'Téléphone connecté' },
}

/** Dernières actions de la régie, des téléphones et des contrôleurs. Gardé en mémoire : il repart vide à chaque ouverture. */
export class Journal {
  private entries: JournalEntry[] = []

  constructor(private readonly programManager: ProgramManager) {}

  list(): JournalEntry[] {
    return [...this.entries].reverse()
  }

  clear(): void {
    this.entries = []
  }

  add(source: JournalSource, action: string, detail?: string): void {
    this.entries.push({ at: Date.now(), source, action, ...(detail ? { detail } : {}) })
    if (this.entries.length > MAX_ENTRIES) this.entries.shift()
  }

  command(source: JournalSource, command: ControlCommand): void {
    this.add(source, COMMANDS[command.type], this.shown())
  }

  watch(app: FastifyInstance): void {
    app.addHook('onResponse', async (request, reply) => {
      if (request.method === 'GET' || reply.statusCode >= 400) return
      const url = request.routeOptions.url ?? ''
      const phone = url.startsWith('/api/companion/')
      if (url === '/api/command') {
        this.command('regie', request.body as ControlCommand)
        return
      }
      const known = ACTIONS[`${request.method} ${url}`] ?? ACTIONS[`${request.method} ${url.replace('/api/companion/', '/api/')}`]
      if (known) this.add(phone ? 'telephone' : 'regie', known.label, known.shown ? this.shown() : undefined)
    })
  }

  private shown(): string | undefined {
    const { mode, reference, song } = this.programManager.getProgram()
    return mode === 'verse' ? (reference ?? song?.title) : undefined
  }
}

import { parseSectionHeading } from './song-lyrics.js'
import { DEFAULT_LINES_PER_SLIDE, type SongInput } from './song-types.js'
import type { SkippedSong, SongbookInput } from './songbooks.js'

/** Format JSON de VerseCast pour préparer plusieurs chants à la main ou avec une IA. */
export const SONG_COLLECTION_FORMAT = 'versecast-chants'
const SUPPORTED_VERSION = 1

export interface SongCollection {
  /** Absent : les chants arrivent sans recueil. */
  songbook?: SongbookInput
  songs: Array<SongInput & { number?: number }>
  skipped: SkippedSong[]
}

type Fields = Record<string, unknown>

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)

const text = (value: unknown): string | undefined =>
  typeof value === 'string' || typeof value === 'number' ? String(value).replace(/\s+/g, ' ').trim() || undefined : undefined

const sameName = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' }) === 0

/** Une ligne par entrée ; une ligne vide change de diapositive. */
function toLines(value: unknown): string[] {
  const items = Array.isArray(value) ? value : [value]
  return items
    .flatMap((item) => (typeof item === 'string' ? item.split(/\r\n?|\n/) : []))
    .map((line) => line.replace(/[\u200b-\u200d\ufeff]/g, '').trim())
}

/** Protège une parole que le format des chants prendrait pour un titre, une note ou une traduction. */
const protect = (line: string) => (/^(?:\\|>|\/\/)/.test(line) || parseSectionHeading(line) ? `\\${line}` : line)

function writeLyrics(lines: string[], translation: string[]): string {
  const rest = translation.filter(Boolean)
  const last = lines.reduce((found, line, index) => (line ? index : found), -1)
  return lines
    .flatMap((line, index) => {
      if (!line) return ['']
      const translated = rest.splice(0, index === last ? rest.length : 1)
      return [protect(line), ...translated.map((item) => `> ${item}`)]
    })
    .join('\n')
    .trim()
}

function readSong(value: unknown): SongInput & { number?: number } {
  if (!isFields(value)) throw new Error('Ce chant n’est pas un objet JSON.')
  const title = text(value.titre)
  if (!title) throw new Error('Le champ « titre » manque.')
  if (!Array.isArray(value.sections)) throw new Error('Le champ « sections » manque.')

  const sections = new Map<string, string>()
  const played: string[] = []
  value.sections.forEach((raw: unknown, index) => {
    if (!isFields(raw)) throw new Error(`La section ${index + 1} est illisible.`)
    // Les crochets délimitent un titre et la virgule sépare l'ordre de passage.
    const base = text(text(raw.nom)?.replace(/[[\],]/g, ' ')) ?? `Couplet ${index + 1}`
    const known = [...sections.keys()].find((name) => sameName(name, base))
    const lyrics = writeLyrics(toLines(raw.paroles), toLines(raw.traduction))
    if (!lyrics) {
      if (!known) throw new Error(`La section « ${base} » n’a pas de paroles.`)
      played.push(known)
      return
    }
    if (known && sections.get(known) === lyrics) {
      played.push(known)
      return
    }
    let name = base
    for (let copy = 2; [...sections.keys()].some((other) => sameName(other, name)); copy += 1) name = `${base} (${copy})`
    sections.set(name, lyrics)
    played.push(name)
  })
  if (sections.size === 0) throw new Error('Ce chant ne contient aucune parole.')

  const order = (Array.isArray(value.ordre) ? value.ordre : []).flatMap((item) => text(text(item)?.replace(/[[\],]/g, ' ')) ?? [])
  const arrangement = order.map((wanted) => {
    const name = [...sections.keys()].find((item) => sameName(item, wanted))
    if (!name) throw new Error(`« ordre » cite « ${wanted} », absent des sections.`)
    return name
  })
  const number = Number(text(value.numero))
  return {
    title,
    author: text(value.auteur),
    copyright: text(value.copyright),
    ccli: text(value.ccli),
    lyrics: [...sections].map(([name, lyrics]) => `[${name}]\n${lyrics}`).join('\n\n'),
    arrangement: arrangement.length > 0 ? arrangement : played.length > sections.size ? played : [],
    linesPerSlide: DEFAULT_LINES_PER_SLIDE,
    ...(Number.isInteger(number) && number > 0 ? { number } : {}),
  }
}

/** `null` : ce JSON suit un autre format. */
export function parseSongCollection(root: unknown): SongCollection | null {
  if (!isFields(root) || !(root.format === SONG_COLLECTION_FORMAT || Array.isArray(root.chants))) return null
  if (Number(root.version ?? SUPPORTED_VERSION) > SUPPORTED_VERSION) {
    throw new Error('Ce fichier de chants utilise une version plus récente, non prise en charge.')
  }
  if (!Array.isArray(root.chants) || root.chants.length === 0) throw new Error('La liste « chants » est vide.')

  const songs: SongCollection['songs'] = []
  const skipped: SkippedSong[] = []
  root.chants.forEach((raw: unknown, index) => {
    try {
      songs.push(readSong(raw))
    } catch (error) {
      skipped.push({
        title: (isFields(raw) && text(raw.titre)) || `Chant ${index + 1}`,
        error: error instanceof Error ? error.message : 'Chant illisible.',
      })
    }
  })
  if (songs.length === 0) throw new Error(`Aucun chant lisible. ${skipped[0]!.title} : ${skipped[0]!.error}`)

  const book = isFields(root.recueil) ? root.recueil : { nom: root.recueil }
  const name = text(book.nom)
  return {
    ...(name
      ? { songbook: { name, abbreviation: text(book.abreviation), description: text(book.description), language: text(book.langue) } }
      : {}),
    songs,
    skipped,
  }
}

const templateFor = (songbook: string) => ({
  format: SONG_COLLECTION_FORMAT,
  version: SUPPORTED_VERSION,
  recueil: { nom: songbook, abreviation: '', langue: 'fr' },
  chants: [
    {
      numero: 1,
      titre: 'Titre du premier chant',
      auteur: 'Nom de l’auteur',
      copyright: 'Domaine public',
      ccli: '',
      ordre: ['Couplet 1', 'Refrain', 'Couplet 2', 'Refrain'],
      sections: [
        {
          nom: 'Couplet 1',
          paroles: ['Première ligne du couplet', 'Deuxième ligne du couplet', '', 'Première ligne de la diapositive suivante'],
        },
        {
          nom: 'Refrain',
          paroles: ['Première ligne du refrain', 'Deuxième ligne du refrain'],
          traduction: ['Traduction de la première ligne', 'Traduction de la deuxième ligne'],
        },
        { nom: 'Couplet 2', paroles: ['Première ligne du deuxième couplet', 'Deuxième ligne du deuxième couplet'] },
      ],
    },
    {
      numero: 2,
      titre: 'Titre du deuxième chant',
      sections: [{ nom: 'Couplet 1', paroles: ['Première ligne', 'Deuxième ligne'] }],
    },
  ],
})

export const songJsonTemplate = (songbook = '') => `${JSON.stringify(templateFor(songbook.trim() || 'Nom du recueil'), null, 2)}\n`

/** Modèle d'un seul chant, lu par `parseSongFile`. */
export const SONG_TEXT_TEMPLATE = `Titre : Titre du chant
Auteur : Nom de l’auteur
© Nom de l’éditeur

[Couplet 1]
Première ligne du couplet
Deuxième ligne du couplet

[Refrain]
Première ligne du refrain
> Traduction de la première ligne
Deuxième ligne du refrain
> Traduction de la deuxième ligne

[Couplet 2]
Première ligne du deuxième couplet
Deuxième ligne du deuxième couplet

[Refrain]
`

/** Consignes à donner à une IA ; un nom de recueil réunit tous les lots au même endroit. */
export function buildSongPrompt(songbook = ''): string {
  const name = songbook.trim()
  return `Tu prépares des chants d’église pour le logiciel de projection VerseCast. Convertis les chants que je te donne dans le format JSON ci-dessous.

FORMAT
${songJsonTemplate(name)}
RÈGLES SUR LES PAROLES
- Utilise uniquement les paroles que je fournis. N’invente rien, ne complète rien de mémoire et ne traduis pas toi-même.
- Garde la langue, l’orthographe, les accents et la ponctuation d’origine. Corrige seulement les erreurs évidentes de numérisation.
- Retire les accords, les numéros de page et les indications musicales.
- Si un passage est illisible ou incomplet, garde ce qui est lisible et signale-le après le JSON.

RÈGLES SUR LE FORMAT
- Garde les noms des champs tels quels, sans accent : format, version, recueil, chants, numero, titre, auteur, copyright, ccli, ordre, sections, nom, paroles, traduction.
- ${
    name
      ? `« recueil.nom » vaut toujours ${JSON.stringify(name)}, dans chaque réponse.`
      : '« recueil.nom » est le nom du recueil, identique dans chaque réponse. Si je ne donne pas de recueil, retire le champ « recueil ».'
  }
- « titre » et « sections » sont obligatoires. Retire « numero », « auteur », « copyright », « ccli » ou « traduction » quand l’information manque.
- « numero » est le numéro du chant dans le recueil.
- Nomme les sections « Couplet 1 », « Couplet 2 », « Refrain », « Pré-refrain », « Pont », « Intro » ou « Final ». Chaque nom est unique dans un chant.
- « paroles » contient une ligne chantée par élément. Un élément vide "" commence une nouvelle diapositive : ajoutes-en un quand une section dépasse 4 lignes, à une coupure naturelle.
- « traduction » suit les lignes de « paroles » dans le même ordre, sans élément vide.
- Écris chaque section une seule fois. « ordre » donne le déroulement chanté, avec les reprises du refrain, et reprend exactement les noms des sections.

RÉPONSE
- Donne un JSON valide dans un seul bloc de code, sans commentaire à l’intérieur.
- Traite au plus 10 chants par réponse. Chaque réponse est un JSON complet, avec l’en-tête. Annonce ensuite combien de chants restent et attends que j’écrive « suite ».
- Si tu peux créer des fichiers, crée plutôt chants-01.json, chants-02.json et ainsi de suite, encodés en UTF-8, jusqu’au dernier chant.
- À la fin, compare le nombre de chants reçus et le nombre de chants convertis, et liste ceux qui posent problème.

Voici mes chants :
`
}

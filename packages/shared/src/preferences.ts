import type { SavedCurve } from './canvas-motion.js'

/** Mise en forme des paroles collées dans l'éditeur. */
export interface PastePreferences {
  /** Reconnaît strophes, refrains, accords et crédits. */
  tidy: boolean
  /** Lignes par diapositive. */
  lines: number
  capitalizeLines: boolean
  capitalizeNames: boolean
  names: string[]
  /** Guillemets, tirets et points de suspension simples. */
  plainCharacters: boolean
}

export interface AutoplayPreferences {
  seconds: number
  loop: boolean
  /** Repart du début du chant, même si une autre diapositive est choisie. */
  fromStart: boolean
}

/** Préférences applicatives persistées (settings.json). */
export interface AppPreferences {
  ndiAutoStart: boolean
  ndiEnabled: boolean
  /** Un téléphone ne peut que parcourir ce qui est déjà en cours. */
  companionLock: boolean
  /** Licence CCLI de l'église, pour les thèmes qui n'ont pas la leur. */
  ccliLicense: string
  autoplay: AutoplayPreferences
  paste: PastePreferences
  /** Courbes d'animation enregistrées dans Design. */
  motionCurves: SavedCurve[]
}

export const DEFAULT_SACRED_NAMES = [
  'Dieu', 'Jésus', 'Jésus-Christ', 'Christ', 'Seigneur', 'Saint-Esprit', 'Éternel', 'Emmanuel', 'Messie', 'Alléluia', 'Hosanna',
  'Bondye', 'Jezi', 'Jezikri', 'Kris', 'Senyè', 'Sentespri', 'Letènèl', 'Aleluya',
]

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  ndiAutoStart: true,
  ndiEnabled: false,
  companionLock: false,
  ccliLicense: '',
  autoplay: { seconds: 10, loop: false, fromStart: false },
  paste: { tidy: true, lines: 4, capitalizeLines: false, capitalizeNames: false, names: DEFAULT_SACRED_NAMES, plainCharacters: false },
  motionCurves: [],
}

const PLAIN: Array<[RegExp, string]> = [
  [/[\u2018\u2019\u201a\u2032]/g, "'"],
  [/\u00ab\s?|\s?\u00bb|[\u201c\u201d\u201e]/g, '"'],
  [/[\u2013\u2014\u2212]/g, '-'],
  [/\u2026/g, '...'],
  [/[\u00a0\u202f]/g, ' '],
]

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Applique les choix de l'église à des paroles collées. Les titres de section entre crochets ne changent pas. */
export function polishLyrics(lyrics: string, { capitalizeLines, capitalizeNames, names, plainCharacters }: PastePreferences): string {
  // Le plus long d'abord : « Jésus-Christ » avant « Jésus ».
  const ordered = [...names].filter((name) => name.trim()).sort((a, b) => b.length - a.length)
  const known = new Map(ordered.map((name) => [name.toLocaleLowerCase('fr'), name]))
  const pattern = capitalizeNames && ordered.length > 0 ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${ordered.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])`, 'giu') : null
  return lyrics
    .split('\n')
    .map((line) => {
      if (/^\s*\[.*\]\s*$/.test(line)) return line
      let text = plainCharacters ? PLAIN.reduce((result, [from, to]) => result.replace(from, to), line) : line
      if (pattern) {
        text = text.replace(pattern, (found) => {
          // Un mot écrit tout en majuscules l'est exprès.
          return found.length > 1 && found === found.toLocaleUpperCase('fr') ? found : (known.get(found.toLocaleLowerCase('fr')) ?? found)
        })
      }
      return capitalizeLines ? text.replace(/^([^\p{L}\p{N}]*)(\p{Ll})/u, (_match, before: string, letter: string) => before + letter.toLocaleUpperCase('fr')) : text
    })
    .join('\n')
}

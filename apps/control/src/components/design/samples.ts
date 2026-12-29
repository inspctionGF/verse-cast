import type { CanvasLayout, CanvasLiveValues, ContentKind, DisplayState, ThemeConfig, VersePayload } from '@verse-cast/shared'

export type SampleLength = CanvasLayout

export const SAMPLE_LENGTHS: ReadonlyArray<{ value: SampleLength; label: string }> = [
  { value: 'short', label: 'Court' },
  { value: 'long', label: 'Long' },
  { value: 'dual', label: 'Deux langues' },
  { value: 'empty', label: 'Vide' },
]

export const SAMPLE_LIVE: CanvasLiveValues = { heure: '10:30', date: 'dimanche 27 décembre', jour: 'dimanche', date_courte: '27/12/2026', minuteur: '04:59', minuteur_nom: 'Louange' }

const TRANSLATION_NAMES: Record<string, string> = { LSG: 'Louis Segond 1910', KJV: 'King James Version' }

/** Rien à l'antenne, il n'y a ni verset ni chant : l'écran vide se dessine une seule fois, avec les versets. */
export const layoutsFor = (kind: ContentKind) => (kind === 'song' ? SAMPLE_LENGTHS.filter(({ value }) => value !== 'empty') : SAMPLE_LENGTHS)
export const layoutLabel = (layout: SampleLength) => SAMPLE_LENGTHS.find(({ value }) => value === layout)!.label

const verse = (reference: string, text: string, translationCode = 'LSG'): VersePayload => ({
  reference,
  text,
  translationCode,
  translationName: TRANSLATION_NAMES[translationCode],
  bookId: 0,
  chapter: 0,
  verse: 1,
})

const slide = (index: number, text: string, reference = 'À toi la gloire'): VersePayload => ({
  ...verse(reference, text, ''),
  song: {
    id: 'exemple',
    slide: index,
    label: '',
    next: index === 0 ? 'Brillant de lumière, l’ange est descendu' : undefined,
    credits: {
      text: 'À toi la gloire — Edmond Budry · Domaine public',
      first: index === 0,
      last: index === 1,
      author: 'Edmond Budry',
      copyright: 'Domaine public',
      ccli: '22025',
      songbooks: [
        { name: 'Chants d’espérance', abbreviation: 'CE', number: 12 },
        { name: 'Ailes de la Foi', number: 47 },
      ],
      section: `Couplet ${index + 1}`,
      total: 2,
    },
  },
})

const JOHN = 'Car Dieu a tant aimé le monde qu’il a donné son Fils unique, afin que quiconque croit en lui ne périsse point, mais qu’il ait la vie éternelle.'
const PSALM =
  'L’Éternel est mon berger : je ne manquerai de rien. Il me fait reposer dans de verts pâturages, il me dirige près des eaux paisibles. Il restaure mon âme, il me conduit dans les sentiers de la justice, à cause de son nom. Quand je marche dans la vallée de l’ombre de la mort, je ne crains aucun mal, car tu es avec moi : ta houlette et ton bâton me rassurent. Tu dresses devant moi une table, en face de mes adversaires ; tu oins d’huile ma tête, et ma coupe déborde.'
const VERSE_1 = 'À toi la gloire, ô Ressuscité !\nÀ toi la victoire pour l’éternité !'
const VERSE_2 = 'Brillant de lumière, l’ange est descendu,\nIl roule la pierre du tombeau vaincu.'

const NEXT_VERSE = '17 Dieu, en effet, n’a pas envoyé son Fils dans le monde pour qu’il juge le monde, mais pour que le monde soit sauvé par lui.'

/** Deux exemples par longueur : le second sert à jouer la transition. */
const SAMPLES: Record<ContentKind, Record<Exclude<SampleLength, 'empty'>, [VersePayload[], VersePayload[]]>> = {
  verse: {
    short: [[verse('Jean 3:16', JOHN)], [verse('Philippiens 4:13', 'Je puis tout par celui qui me fortifie.')]],
    long: [[verse('Psaumes 23:1-5', PSALM)], [verse('Jean 3:16', JOHN)]],
    dual: [
      [
        verse('Jean 3:16', JOHN),
        verse('John 3:16', 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.', 'KJV'),
      ],
      [
        verse('Philippiens 4:13', 'Je puis tout par celui qui me fortifie.'),
        verse('Philippians 4:13', 'I can do all things through Christ which strengtheneth me.', 'KJV'),
      ],
    ],
  },
  song: {
    short: [[slide(0, VERSE_1)], [slide(1, VERSE_2)]],
    long: [[slide(0, `${VERSE_1}\n${VERSE_2}\n${VERSE_1}\n${VERSE_2}`)], [slide(1, VERSE_2)]],
    dual: [
      [slide(0, VERSE_1), slide(0, 'Glwa pou ou, Seyè ki leve !\nViktwa pou ou pou tout tan !', '')],
      [slide(1, VERSE_2), slide(1, 'Yon zanj desann, li klere,\nLi woule wòch tonbo a.', '')],
    ],
  },
}

export function sampleState(theme: ThemeConfig, kind: ContentKind, length: SampleLength, alternate = false): DisplayState {
  const around = { stageName: 'Grand écran', serviceName: 'Culte du dimanche' }
  if (length === 'empty') return { mode: 'empty', layout: 'single', verses: [], theme, ...around }
  const verses = SAMPLES[kind][length][alternate ? 1 : 0]
  return { mode: 'verse', layout: verses.length > 1 ? 'dual' : 'single', verses, theme, ...around, ...(kind === 'verse' ? { next: NEXT_VERSE } : {}) }
}

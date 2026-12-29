import { withCameraSpace } from './canvas-camera.js'
import type { SongbookEntry } from './song-types.js'
import type { EdgeFade } from './edge-fade.js'
import type { DesignMotion, ElementMotion, MotionProfileId } from './canvas-motion.js'
import type { ImageAdjust } from './image-adjust.js'
import type { ImageBlur } from './image-blur.js'
import { getActiveBackgroundVariant } from './theme-background-variants.js'
import { getTextShadowParams } from './theme-shadow.js'
import { displayVerseText } from './verse-text.js'
import type { DisplayState, ThemeConfig, VersePayload } from './types.js'

export const CANVAS_WIDTH = 1920
export const CANVAS_HEIGHT = 1080
/** Par arrangement. */
export const MAX_CANVAS_ELEMENTS = 80

/** Arrangements indépendants d'une page, dans l'ordre des onglets : court, long, deux langues, vide. */
export const CANVAS_LAYOUTS = ['short', 'long', 'dual', 'empty'] as const
export type CanvasLayout = (typeof CANVAS_LAYOUTS)[number]

/** Longueur à partir de laquelle un texte passe à l'arrangement « Long ». */
export const DEFAULT_LONG_FROM = 220

export type CanvasShape = 'rect' | 'ellipse' | 'triangle' | 'diamond' | 'hexagon' | 'arrow' | 'star' | 'slant'

export type CanvasFill =
  | { type: 'none' }
  | { type: 'solid'; color: string; opacity: number }
  | { type: 'gradient'; from: string; to: string; angle: number; opacity: number }
  | { type: 'image'; url: string; fit: 'cover' | 'contain' | 'fill'; opacity: number; imageBlur?: ImageBlur | null; adjust?: ImageAdjust | null }

export const CANVAS_BLENDS = [
  'normal',
  'darken',
  'multiply',
  'color-burn',
  'lighten',
  'screen',
  'color-dodge',
  'overlay',
  'soft-light',
  'hard-light',
  'color',
  'luminosity',
] as const

/** Mélange d'un objet avec tout ce qui se trouve dessous, fond compris. Noms CSS de `mix-blend-mode`. */
export type CanvasBlend = (typeof CANVAS_BLENDS)[number]

export interface CanvasShadow {
  x: number
  y: number
  blur: number
  color: string
  opacity: number
}

export interface CanvasFollow {
  color: string
  /** Couleur du chevron. */
  mark: string
  /** Taille, en part de celle du texte. */
  scale: number
}

export interface CanvasText {
  /** Texte libre, avec des variables : « {{reference}} ({{traduction}}) ». */
  content: string
  fontFamily: string
  size: number
  weight: number
  italic: boolean
  underline: boolean
  casing: 'none' | 'upper' | 'lower' | 'title'
  color: string
  align: 'left' | 'center' | 'right' | 'justify'
  valign: 'top' | 'middle' | 'bottom'
  lineHeight: number
  letterSpacing: number
  padding: number
  /** `shrink` réduit un texte trop long ; `fill` remplit aussi le cadre avec un texte court. */
  fit: 'none' | 'shrink' | 'fill'
  outlineWidth: number
  outlineColor: string
  shadow: CanvasShadow | null
  /** Fond posé derrière chaque ligne, et non derrière tout le cadre. */
  lineFill: { color: string; opacity: number } | null
  /** Ce qui vient après, juste sous le texte et dans le même cadre. Absent d'un ancien dessin. */
  follow?: CanvasFollow | null
  /** Caractères par ligne, environ ; les lignes sont alors équilibrées. Absent : toute la largeur du cadre. */
  lineLength?: number | null
}

/** Moment où l'objet se montre. */
export type CanvasWhen = 'content' | 'always' | 'empty' | 'single' | 'dual' | 'first' | 'last'

export interface CanvasElement {
  id: string
  name: string
  shape: CanvasShape
  x: number
  y: number
  width: number
  height: number
  rotation: number
  opacity: number
  /** Absent d'un ancien dessin : `normal`. */
  blend?: CanvasBlend
  visible: boolean
  locked: boolean
  /** Arrangement auquel l'objet appartient. Absent d'un ancien dessin : `when` décide seul. */
  layout?: CanvasLayout
  when: CanvasWhen
  /** Masque l'objet entier quand toutes ses variables sont vides (deuxième langue absente, par exemple). */
  hideWhenEmpty: boolean
  fill: CanvasFill
  stroke: { color: string; width: number }
  radius: number
  shadow: CanvasShadow | null
  /** Flou de ce qui se trouve derrière. */
  blur: number
  /** Bords du remplissage qui s'effacent ; le texte et le contour restent entiers. */
  edgeFade?: EdgeFade | null
  text: CanvasText | null
  /** Entrée et sortie, par profil. Absent : aucune animation. */
  motion?: Partial<Record<MotionProfileId, ElementMotion>> | null
}

/** Dessin libre d'une diapositive. L'ordre de la liste est celui des calques, du fond vers l'avant. */
/** Part de la page laissée à la caméra. */
export interface CameraSpace {
  side: 'left' | 'right'
  share: 'third' | 'half' | 'twoThirds'
}

export interface CanvasDesign {
  background: CanvasFill
  /** Absent : `DEFAULT_LONG_FROM`. */
  longFrom?: number
  elements: CanvasElement[]
  /** Absent : la transition du thème, comme avant. */
  motion?: Partial<Record<MotionProfileId, DesignMotion>> | null
  /** Absent : les objets ont toute la page. */
  camera?: CameraSpace | null
}

// --- Variables --------------------------------------------------------------------------------

export type CanvasVariable = (typeof CANVAS_VARIABLES)[number]['name']

export const CANVAS_VARIABLES = [
  { name: 'texte', label: 'Texte principal', group: 'Contenu', hint: 'Verset ou paroles' },
  { name: 'texte2', label: 'Deuxième langue', group: 'Contenu', hint: 'Autre traduction du verset ou du chant' },
  { name: 'reference', label: 'Référence ou titre', group: 'Contenu', hint: 'Jean 3:16, ou le titre du chant' },
  { name: 'suivant', label: 'Texte suivant', group: 'Contenu', hint: 'Suite du chant ; sur un retour scène, aussi le prochain élément' },
  { name: 'reference2', label: 'Référence, deuxième langue', group: 'Bible', hint: 'John 3:16' },
  { name: 'livre', label: 'Livre', group: 'Bible', hint: 'Jean' },
  { name: 'chapitre', label: 'Chapitre', group: 'Bible', hint: '3' },
  { name: 'verset', label: 'Verset', group: 'Bible', hint: '16, ou 16-18' },
  { name: 'traduction', label: 'Traduction', group: 'Bible', hint: 'LSG' },
  { name: 'traduction_nom', label: 'Nom de la traduction', group: 'Bible', hint: 'Louis Segond 1910' },
  { name: 'traduction2', label: 'Deuxième traduction', group: 'Bible', hint: 'KJV' },
  { name: 'traduction2_nom', label: 'Nom de la deuxième traduction', group: 'Bible', hint: 'King James Version' },
  { name: 'titre', label: 'Titre du chant', group: 'Chant', hint: 'Vide pour un verset' },
  { name: 'recueil', label: 'Recueil', group: 'Chant', hint: 'Chants d’espérance' },
  { name: 'recueil_abrege', label: 'Recueil abrégé', group: 'Chant', hint: 'CE ; le nom entier sans abréviation' },
  { name: 'numero', label: 'Numéro dans le recueil', group: 'Chant', hint: '12' },
  { name: 'recueil_numero', label: 'Recueil et numéro', group: 'Chant', hint: 'Chants d’espérance n° 12' },
  { name: 'recueils', label: 'Tous les recueils du chant', group: 'Chant', hint: 'Chaque recueil avec son numéro' },
  { name: 'section', label: 'Partie du chant', group: 'Chant', hint: 'Refrain' },
  { name: 'auteur', label: 'Auteur', group: 'Chant', hint: 'Auteur des paroles' },
  { name: 'droits', label: 'Droits d’auteur', group: 'Chant', hint: 'Domaine public' },
  { name: 'credits', label: 'Crédits complets', group: 'Chant', hint: 'Titre, auteur, droits et CCLI' },
  { name: 'ccli', label: 'Numéro CCLI', group: 'Chant', hint: '22025' },
  { name: 'licence', label: 'Licence CCLI de l’église', group: 'Chant', hint: 'Licence CCLI n° 123456' },
  { name: 'diapo', label: 'Diapositive', group: 'Chant', hint: '2' },
  { name: 'diapos', label: 'Nombre de diapositives', group: 'Chant', hint: '6' },
  { name: 'etat', label: 'État de la salle', group: 'Direct', hint: '« Écran noir », sinon vide' },
  { name: 'service', label: 'Service en cours', group: 'Direct', hint: 'Culte du dimanche ; vide sans service chargé' },
  { name: 'sortie', label: 'Nom de la sortie', group: 'Direct', hint: 'Grand écran' },
  { name: 'heure', label: 'Heure', group: 'Direct', hint: '10:30' },
  { name: 'date', label: 'Date', group: 'Direct', hint: 'dimanche 27 décembre' },
  { name: 'jour', label: 'Jour', group: 'Direct', hint: 'dimanche' },
  { name: 'date_courte', label: 'Date courte', group: 'Direct', hint: '27/12/2026' },
  { name: 'minuteur', label: 'Minuteur du culte', group: 'Direct', hint: '04:59' },
  { name: 'minuteur_nom', label: 'Étape du minuteur', group: 'Direct', hint: 'Louange' },
] as const

export type CanvasValues = Record<CanvasVariable, string>

const VARIABLE = /\{\{\s*([a-z0-9_]+)\s*\}\}/gi
const LIVE_NAMES = ['heure', 'date', 'jour', 'date_courte', 'minuteur', 'minuteur_nom'] as const
const LIVE_VARIABLES = new Set<string>(LIVE_NAMES)
/** Valeurs que la page calcule elle-même, seconde après seconde. */
export type CanvasLiveValues = Record<(typeof LIVE_NAMES)[number], string>

export function variablesIn(content: string): string[] {
  return [...content.matchAll(VARIABLE)].map((match) => match[1]!.toLowerCase())
}

export function unknownVariables(content: string): string[] {
  return variablesIn(content).filter((name) => !CANVAS_VARIABLES.some((variable) => variable.name === name))
}

const usesVariable = (design: CanvasDesign | null | undefined, test: (name: string) => boolean) =>
  Boolean(design?.elements.some((element) => element.text && variablesIn(element.text.content).some(test)))

/** Le dessin affiche une donnée qui change toute seule : il doit se redessiner chaque seconde. */
export const canvasIsTicking = (design: CanvasDesign | null | undefined) => usesVariable(design, (name) => LIVE_VARIABLES.has(name))
export const themeShowsTimer = (theme: ThemeConfig) =>
  [theme.canvas, theme.song?.canvas].some((design) => usesVariable(design, (name) => name.startsWith('minuteur')))

export const themeUsesVariable = (theme: ThemeConfig, variable: CanvasVariable) =>
  [theme.canvas, theme.song?.canvas].some((design) => usesVariable(design, (name) => name === variable))

const bookEntry = ({ name, number }: SongbookEntry) => (number ? `${name} n° ${number}` : name)

const REFERENCE = /^(.*?)\s+(\d+)(?::([\d\s,–-]+))?$/

export function buildCanvasValues(
  { verses, next, publicBlack, stageName, serviceName }: Pick<DisplayState, 'verses' | 'next' | 'publicBlack' | 'stageName' | 'serviceName'>,
  live: Partial<CanvasLiveValues> = {},
): CanvasValues {
  const [first, second] = verses
  const song = first?.song
  const parts = first && !song && !first.card ? REFERENCE.exec(first.reference) : null
  const text = (verse: VersePayload | undefined) => (verse ? displayVerseText(verse) : '')
  const codes = [...new Set(verses.map((verse) => verse.translationCode).filter(Boolean))]
  // Une plage courte arrive verset par verset : elle se lit d'un seul tenant dans un cadre.
  const bilingual = Boolean(second) && (Boolean(song) || codes.length > 1)
  const nameOf = (code: string | undefined) => verses.find((verse) => verse.translationCode === code)?.translationName ?? code ?? ''
  const books = song?.credits?.songbooks ?? []
  const [book] = books
  return {
    texte: bilingual || !second ? text(first) : verses.map(text).join(' '),
    texte2: bilingual ? text(second) : '',
    reference: first?.reference ?? '',
    suivant: song?.next ?? next ?? '',
    reference2: bilingual && !song ? (second!.localReference ?? second!.reference) : '',
    livre: parts?.[1] ?? '',
    chapitre: parts?.[2] ?? '',
    verset: parts?.[3]?.trim() ?? '',
    traduction: codes[0] ?? '',
    traduction_nom: codes[0] ? nameOf(codes[0]) : '',
    traduction2: codes[1] ?? '',
    traduction2_nom: codes[1] ? nameOf(codes[1]) : '',
    titre: song ? first!.reference : '',
    recueil: book?.name ?? '',
    recueil_abrege: book?.abbreviation ?? book?.name ?? '',
    numero: book?.number ? String(book.number) : '',
    recueil_numero: book ? bookEntry(book) : '',
    recueils: books.map(bookEntry).join(' · '),
    section: song?.credits?.section ?? '',
    auteur: song?.credits?.author ?? '',
    droits: song?.credits?.copyright ?? '',
    credits: song?.credits?.text ?? '',
    ccli: song?.credits?.ccli ?? '',
    licence: song?.credits?.license ? `Licence CCLI n° ${song.credits.license}` : '',
    diapo: song ? String(song.slide + 1) : '',
    diapos: song?.credits?.total ? String(song.credits.total) : '',
    etat: publicBlack ? 'Écran noir' : '',
    service: serviceName ?? '',
    sortie: stageName ?? '',
    heure: live.heure ?? '',
    date: live.date ?? '',
    jour: live.jour ?? '',
    date_courte: live.date_courte ?? '',
    minuteur: live.minuteur ?? '',
    minuteur_nom: live.minuteur_nom ?? '',
  }
}

const TITLE_WORD = /\p{L}[\p{L}\p{M}\p{N}'’]*/gu

/** Remplace les variables. Une variable inconnue disparaît : le public ne voit jamais d'accolades. */
export function renderCanvasText(text: CanvasText, values: CanvasValues): string {
  const result = text.content.replace(VARIABLE, (_match, name: string) => values[name.toLowerCase() as CanvasVariable] ?? '')
  if (text.casing === 'upper') return result.toLocaleUpperCase('fr')
  if (text.casing === 'lower') return result.toLocaleLowerCase('fr')
  if (text.casing === 'title') {
    return result.replace(TITLE_WORD, (word) => word.charAt(0).toLocaleUpperCase('fr') + word.slice(1))
  }
  return result
}

const LINE_WEIGHT = 40

/** Place que prend un texte, en caractères. Une ligne courte occupe quand même toute une ligne. */
export const textWeight = (text: string) =>
  text.split('\n').reduce((sum, line) => sum + (line.trim() ? Math.max(LINE_WEIGHT, line.trim().length) : 0), 0) || LINE_WEIGHT

/** Arrangement à montrer pour ce contenu. */
export function canvasLayoutOf(hasContent: boolean, values: CanvasValues, longFrom = DEFAULT_LONG_FROM): CanvasLayout {
  if (!hasContent) return 'empty'
  if (values.texte2) return 'dual'
  // Un verset d'une ligne se mesure à sa vraie longueur : le minimum par ligne ne sert qu'aux chants.
  return (values.texte.includes('\n') ? textWeight(values.texte) : values.texte.length) >= longFrom ? 'long' : 'short'
}

export function isElementShown(element: CanvasElement, state: Pick<DisplayState, 'mode' | 'verses' | 'layout'>, values: CanvasValues, longFrom?: number): boolean {
  if (!element.visible || state.mode === 'black') return false
  const hasContent = state.mode === 'verse' && state.verses.length > 0
  if (element.layout && element.layout !== canvasLayoutOf(hasContent, values, longFrom)) return false
  const credits = state.verses[0]?.song?.credits
  const inMoment = {
    always: true,
    empty: !hasContent,
    content: hasContent,
    single: hasContent && !values.texte2,
    dual: hasContent && Boolean(values.texte2),
    // Un verset est à la fois la première et la dernière diapositive.
    first: hasContent && (credits?.first ?? true),
    last: hasContent && (credits?.last ?? true),
  }[element.layout && element.when !== 'first' && element.when !== 'last' ? 'always' : element.when]
  if (!inMoment) return false
  if (!element.hideWhenEmpty || !element.text) return true
  const names = variablesIn(element.text.content)
  return names.length === 0 || names.some((name) => values[name as CanvasVariable])
}

const VERSE_BODY_VARIABLES = new Set(['texte', 'texte2'])
const VERSE_HEADER_VARIABLES = new Set(['reference', 'titre', 'section', 'auteur'])

export interface CanvasTextZone {
  top: number
  height: number
}

/**
 * Zone utile d'un texte de verset ou de chant. Un titre (référence, titre de chant…)
 * posé sur le haut ou le bas de la zone en est retiré : le texte s'arrête à sa place
 * au lieu de passer dessous, puis rapetisse pour tenir dans ce qui reste.
 */
export function resolveCanvasTextZones(
  elements: CanvasElement[],
  state: Pick<DisplayState, 'mode' | 'verses' | 'layout'>,
  values: CanvasValues,
  longFrom?: number,
): Record<string, CanvasTextZone> {
  const shown = elements.map((element) => isElementShown(element, state, values, longFrom))
  const zones: Record<string, CanvasTextZone> = {}
  elements.forEach((element, index) => {
    const text = element.text
    if (!text || !shown[index]) return
    const names = variablesIn(text.content)
    if (!names.some((name) => VERSE_BODY_VARIABLES.has(name))) return
    const bottom = element.y + element.height
    const middle = element.y + element.height / 2
    let top = element.y
    let end = bottom
    elements.forEach((other, otherIndex) => {
      if (otherIndex === index || !shown[otherIndex] || !other.text) return
      const otherNames = variablesIn(other.text.content)
      if (!otherNames.some((name) => VERSE_HEADER_VARIABLES.has(name))) return
      if (otherNames.some((name) => VERSE_BODY_VARIABLES.has(name))) return
      const overlapX = other.x < element.x + element.width && other.x + other.width > element.x
      if (!overlapX) return
      const otherTop = other.y
      const otherBottom = other.y + other.height
      if (otherBottom <= top || otherTop >= end) return
      if ((otherTop + otherBottom) / 2 <= middle) top = Math.max(top, Math.min(otherBottom, end))
      else end = Math.min(end, Math.max(otherTop, top))
    })
    if (end - top >= 24 && (top !== element.y || end !== bottom)) zones[element.id] = { top, height: end - top }
  })
  return zones
}

// --- Création ---------------------------------------------------------------------------------

export const canvasId = () => `obj-${Math.random().toString(36).slice(2, 10)}`

const NO_FILL: CanvasFill = { type: 'none' }
export const DEFAULT_CANVAS_SHADOW: CanvasShadow = { x: 0, y: 4, blur: 24, color: '#000000', opacity: 0.6 }

export const DEFAULT_CANVAS_FOLLOW: CanvasFollow = { color: '#8a94a6', mark: '#ffb84d', scale: 0.62 }

export function createCanvasText(patch: Partial<CanvasText> = {}): CanvasText {
  return {
    content: 'Texte',
    fontFamily: "'DM Sans', system-ui, sans-serif",
    size: 64,
    weight: 600,
    italic: false,
    underline: false,
    casing: 'none',
    color: '#ffffff',
    align: 'center',
    valign: 'middle',
    lineHeight: 1.3,
    letterSpacing: 0,
    padding: 0,
    fit: 'shrink',
    outlineWidth: 0,
    outlineColor: '#000000',
    shadow: null,
    lineFill: null,
    ...patch,
  }
}

export function createCanvasElement(patch: Partial<CanvasElement> = {}): CanvasElement {
  return {
    id: canvasId(),
    name: 'Objet',
    shape: 'rect',
    x: 660,
    y: 390,
    width: 600,
    height: 300,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    when: 'content',
    hideWhenEmpty: true,
    fill: NO_FILL,
    stroke: { color: '#ffffff', width: 0 },
    radius: 0,
    shadow: null,
    blur: 0,
    text: null,
    ...patch,
  }
}

const label = (name: string, content: string, box: [x: number, y: number, width: number, height: number], text: Partial<CanvasText> = {}, patch: Partial<CanvasElement> = {}) =>
  createCanvasElement({
    name,
    x: box[0],
    y: box[1],
    width: box[2],
    height: box[3],
    text: createCanvasText({ content, ...text }),
    ...patch,
  })

const solid = (color: string, opacity = 1): CanvasFill => ({ type: 'solid', color, opacity })
const gradient = (from: string, to: string, angle: number, opacity = 1): CanvasFill => ({ type: 'gradient', from, to, angle, opacity })

/** Texte à côté de la caméra : dessiné pleine page, puis serré dans sa moitié. */
const besideCamera = (side: CameraSpace['side']) => () =>
  withCameraSpace(
    {
      background: gradient('#14213d', '#0b1220', 170),
      elements: [
        createCanvasElement({ name: 'Filet', x: 150, y: 150, width: 200, height: 8, radius: 4, fill: solid('#f2a93b') }),
        label('Référence', '{{reference}}', [150, 180, 1620, 80], { size: 44, align: 'left', color: '#f2a93b' }),
        label('Texte', '{{texte}}', [150, 290, 1620, 620], { size: 68, align: 'left' }, { when: 'single' }),
        label('Texte, langue 1', '{{texte}}', [150, 290, 1620, 310], { size: 52, align: 'left' }, { when: 'dual' }),
        label('Texte, langue 2', '{{texte2}}', [150, 630, 1620, 280], { size: 44, weight: 400, align: 'left', color: '#c9d4e6' }, { when: 'dual' }),
        label('Traduction', '{{traduction}}  {{traduction2}}', [150, 950, 1620, 46], { size: 26, align: 'left', color: '#8fa3c4' }),
      ],
    },
    { side, share: 'half' },
  )

export interface CanvasTemplate {
  id: string
  name: string
  create: () => CanvasDesign
  /** Modèle qui n'a de sens que sur tous les onglets à la fois. */
  wholePage?: boolean
}

/** Points de départ. Chacun sert aux versets comme aux chants, dans une ou deux langues. */
export const CANVAS_TEMPLATES: CanvasTemplate[] = [
  { id: 'vide', name: 'Page vide', create: () => ({ background: solid('#0f0f14'), elements: [] }) },
  {
    id: 'classique',
    name: 'Classique',
    create: () => ({
      background: gradient('#101828', '#1d2b45', 160),
      elements: [
        label('Référence', '{{reference}}', [160, 130, 1600, 90], { size: 46, color: '#f2c879' }),
        label('Texte', '{{texte}}', [160, 250, 1600, 640], { size: 84, shadow: DEFAULT_CANVAS_SHADOW }, { when: 'single' }),
        label('Texte, langue 1', '{{texte}}', [160, 250, 1600, 330], { size: 68, shadow: DEFAULT_CANVAS_SHADOW }, { when: 'dual' }),
        label('Texte, langue 2', '{{texte2}}', [160, 610, 1600, 300], { size: 56, weight: 400, color: '#c5d3ea' }, { when: 'dual' }),
        label('Traduction', '{{traduction}}  {{traduction2}}', [1460, 970, 380, 50], { size: 26, align: 'right', color: '#8fa3c4' }),
      ],
    }),
  },
  {
    id: 'bandeau',
    name: 'Bandeau vidéo',
    create: () => ({
      background: solid('#000000'),
      elements: [
        createCanvasElement({ name: 'Bandeau', x: 90, y: 770, width: 1740, height: 240, radius: 18, fill: solid('#0b1220', 0.86) }),
        createCanvasElement({ name: 'Accent', x: 90, y: 770, width: 14, height: 240, radius: 7, fill: solid('#f2a93b') }),
        label('Référence', '{{reference}}', [140, 785, 1400, 50], { size: 32, align: 'left', color: '#f2a93b' }),
        label('Texte', '{{texte}}', [140, 838, 1650, 155], { size: 50, align: 'left' }, { when: 'single' }),
        label('Texte, langue 1', '{{texte}}', [140, 838, 810, 155], { size: 38, align: 'left' }, { when: 'dual' }),
        label('Texte, langue 2', '{{texte2}}', [980, 838, 810, 155], { size: 38, align: 'left', weight: 400, color: '#c9d4e6' }, { when: 'dual' }),
      ],
    }),
  },
  { id: 'camera-droite', name: 'Texte et caméra à droite', wholePage: true, create: besideCamera('right') },
  { id: 'camera-gauche', name: 'Texte et caméra à gauche', wholePage: true, create: besideCamera('left') },
  {
    id: 'colonnes',
    name: 'Deux colonnes',
    create: () => ({
      background: solid('#14110f'),
      elements: [
        createCanvasElement({ name: 'Colonne droite', x: 960, y: 0, width: 960, height: 1080, fill: solid('#f1e9dc'), when: 'dual' }),
        label('Référence', '{{reference}}', [110, 90, 740, 80], { size: 42, align: 'left', color: '#e0a458' }),
        label('Texte', '{{texte}}', [110, 200, 1700, 760], { size: 88, align: 'left' }, { when: 'single' }),
        label('Texte, langue 1', '{{texte}}', [110, 200, 740, 760], { size: 64, align: 'left' }, { when: 'dual' }),
        label('Texte, langue 2', '{{texte2}}', [1070, 200, 740, 760], { size: 64, align: 'left', color: '#14110f' }, { when: 'dual' }),
      ],
    }),
  },
  {
    id: 'citation',
    name: 'Grand verset',
    create: () => ({
      background: gradient('#2a1036', '#0c1230', 200),
      elements: [
        label('Chapitre et verset', '{{chapitre}}:{{verset}}', [1090, 40, 700, 250], { size: 230, weight: 800, align: 'right', color: '#5b3a78' }),
        label('Livre', '{{livre}}', [130, 110, 900, 110], { size: 72, align: 'left', casing: 'upper', letterSpacing: 0.12, color: '#f0b6ff' }),
        label('Titre du chant', '{{titre}}', [130, 110, 1600, 110], { size: 60, align: 'left', color: '#f0b6ff' }),
        createCanvasElement({ name: 'Filet', x: 130, y: 250, width: 220, height: 8, radius: 4, fill: solid('#f0b6ff') }),
        label('Texte', '{{texte}}', [130, 320, 1660, 600], { size: 92, weight: 700, align: 'left', valign: 'top' }, { when: 'single' }),
        label('Texte, langue 1', '{{texte}}', [130, 320, 1660, 320], { size: 70, weight: 700, align: 'left', valign: 'top' }, { when: 'dual' }),
        label('Texte, langue 2', '{{texte2}}', [130, 670, 1660, 300], { size: 52, weight: 400, align: 'left', valign: 'top', color: '#d7c6ee' }, { when: 'dual' }),
      ],
    }),
  },
  {
    id: 'surligne',
    name: 'Lignes surlignées',
    create: () => ({
      background: gradient('#0d3b3e', '#0a1f2c', 180),
      elements: [
        label('Texte', '{{texte}}', [140, 180, 1640, 680], { size: 92, weight: 700, color: '#0a1f2c', lineHeight: 1.45, lineFill: { color: '#ffffff', opacity: 1 } }, { when: 'single' }),
        label('Texte, langue 1', '{{texte}}', [140, 140, 1640, 400], { size: 72, weight: 700, color: '#0a1f2c', lineHeight: 1.45, lineFill: { color: '#ffffff', opacity: 1 } }, { when: 'dual' }),
        label('Texte, langue 2', '{{texte2}}', [140, 560, 1640, 320], { size: 56, lineHeight: 1.45, lineFill: { color: '#12808a', opacity: 1 } }, { when: 'dual' }),
        label('Référence', '{{reference}}', [140, 920, 1640, 70], { size: 38, color: '#9fe3df' }),
      ],
    }),
  },
  {
    id: 'accueil',
    name: 'Écran d’accueil',
    create: () => ({
      background: gradient('#1b2a49', '#0b1120', 160),
      elements: [
        label('Bienvenue', 'Bienvenue', [160, 240, 1600, 220], { size: 170, weight: 800 }, { when: 'empty' }),
        label('Date', '{{date}}', [160, 470, 1600, 80], { size: 48, weight: 400, color: '#b8c7e6' }, { when: 'empty' }),
        label('Minuteur', '{{minuteur}}', [660, 620, 600, 180], { size: 140, weight: 800, color: '#ffd27a' }, { when: 'empty' }),
        label('Heure', '{{heure}}', [1580, 50, 280, 70], { size: 44, align: 'right', color: '#b8c7e6' }, { when: 'always' }),
        label('Référence', '{{reference}}', [160, 130, 1300, 80], { size: 44, align: 'left', color: '#ffd27a' }),
        label('Texte', '{{texte}}', [160, 240, 1600, 660], { size: 84 }, { when: 'single' }),
        label('Texte, langue 1', '{{texte}}', [160, 240, 1600, 340], { size: 66 }, { when: 'dual' }),
        label('Texte, langue 2', '{{texte2}}', [160, 610, 1600, 300], { size: 54, weight: 400, color: '#b8c7e6' }, { when: 'dual' }),
      ],
    }),
  },
  {
    id: 'scene',
    name: 'Retour scène',
    create: () => ({
      background: solid('#000000'),
      elements: [
        label('Référence', '{{reference}}', [70, 44, 1000, 64], { size: 40, align: 'left', color: '#9fb0c8' }),
        label('Partie', '{{section}}', [70, 108, 1000, 54], { size: 36, weight: 700, align: 'left', color: '#ffb84d' }),
        label('État', '{{etat}}', [1110, 44, 380, 76], { size: 40, weight: 700, casing: 'upper' }, { when: 'always', radius: 8, fill: solid('#a3231a') }),
        label('Minuteur', '{{minuteur}}', [1530, 40, 320, 90], { size: 72, weight: 700, align: 'right', color: '#ffb84d' }, { when: 'always' }),
        label('Texte et suite', '{{texte}}', [70, 190, 1780, 750], { size: 120, weight: 800, align: 'left', lineHeight: 1.14, follow: DEFAULT_CANVAS_FOLLOW }),
        label('Ensuite', '{{suivant}}', [70, 190, 1780, 750], { size: 80, weight: 600, align: 'left', color: '#8a94a6' }, { when: 'empty' }),
        label('Heure', '{{heure}}', [70, 965, 400, 80], { size: 60, weight: 700, align: 'left' }, { when: 'always' }),
      ],
    }),
  },
  {
    id: 'horloge',
    name: 'Horloge',
    create: () => ({
      background: solid('#000000'),
      elements: [
        label('Date', '{{date}}', [160, 90, 1600, 100], { size: 64, weight: 600, color: '#ffb84d' }, { when: 'always' }),
        label('Heure', '{{heure}}', [110, 200, 1700, 520], { size: 520, weight: 800, lineHeight: 1 }, { when: 'always' }),
        label('Étape', '{{minuteur_nom}}', [160, 750, 1600, 80], { size: 54, weight: 500, color: '#9fb0c8' }, { when: 'always' }),
        label('Minuteur', '{{minuteur}}', [160, 835, 1600, 190], { size: 170, weight: 800, lineHeight: 1, color: '#ffb84d' }, { when: 'always' }),
      ],
    }),
  },
]

export const createTemplateCanvas = (id: string): CanvasDesign => CANVAS_TEMPLATES.find((template) => template.id === id)!.create()

// --- Passage d'un thème classique au canevas ----------------------------------------------------

/** Couleur au format des objets. Un ancien thème peut contenir « #fff » ou « rgba(…) ». */
function hexColor(value: string | null | undefined, fallback: string): string {
  const color = value?.trim() ?? ''
  if (/^#[\da-f]{3,4}$/i.test(color)) return `#${[...color.slice(1, 4)].map((digit) => digit + digit).join('')}`
  if (/^#[\da-f]{6}([\da-f]{2})?$/i.test(color)) return color.slice(0, 7)
  const channels = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(color)
  if (!channels) return fallback
  return `#${channels.slice(1, 4).map((channel) => Math.min(255, Number(channel)).toString(16).padStart(2, '0')).join('')}`
}

const GRADIENT = /^linear-gradient\(\s*(-?[\d.]+)deg\s*,\s*(#[\da-f]{3,8})(?:\s+[\d.]+%)?\s*,\s*(#[\da-f]{3,8})(?:\s+[\d.]+%)?\s*\)$/i

/** Reprend couleurs, police, position, cadres, textes et logo d'un thème classique en objets libres. */
export function canvasFromTheme(theme: ThemeConfig): CanvasDesign {
  const style = theme
  const backdrop = getActiveBackgroundVariant(style)
  const parsed = GRADIENT.exec(backdrop.backgroundGradient ?? '')
  const elements: CanvasElement[] = []
  const background: CanvasFill = parsed
    ? gradient(hexColor(parsed[2], '#000000'), hexColor(parsed[3], '#000000'), Number(parsed[1]))
    : solid(hexColor(backdrop.backgroundColor, '#000000'))

  if (backdrop.backgroundImage) {
    const fit = backdrop.backgroundImageFit
    elements.push(
      createCanvasElement({
        name: 'Image de fond',
        x: 0,
        y: 0,
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        when: 'always',
        locked: true,
        fill: { type: 'image', url: backdrop.backgroundImage, fit: fit === 'contain' || fit === 'fill' ? fit : 'cover', opacity: backdrop.backgroundImageOpacity ?? 1, imageBlur: backdrop.backgroundImageBlur ?? null, adjust: backdrop.backgroundImageAdjust ?? null },
      }),
    )
  }

  const placement = style.versePlacement ?? 'center'
  const sideMargin = style.safePaddingX ?? 80
  const edge = style.safePaddingY ?? 96
  const room = CANVAS_WIDTH - sideMargin * 2
  const width = Math.round((room * (style.contentMaxWidth ?? 88)) / 100)
  const x = placement.endsWith('left') ? sideMargin : placement.endsWith('right') ? CANVAS_WIDTH - sideMargin - width : Math.round((CANVAS_WIDTH - width) / 2)
  const low = placement.startsWith('bottom') || placement.startsWith('lower')
  const high = placement.startsWith('top') || placement.startsWith('upper')
  const top = low ? 620 : edge
  const height = low || high ? CANVAS_HEIGHT - 620 - edge : CANVAS_HEIGHT - edge * 2

  if (placement === 'lower-bar' || (placement === 'lower-third' && backdrop.lowerThirdBar)) {
    elements.push(
      createCanvasElement({
        name: 'Bandeau',
        x: 0,
        y: 580,
        width: CANVAS_WIDTH,
        height: 500,
        fill: solid(hexColor(backdrop.lowerThirdBarColor, '#000000'), backdrop.lowerThirdBarOpacity ?? 0.55),
      }),
    )
  }
  const frame = style.verseContainer
  if (frame?.enabled) {
    elements.push(
      createCanvasElement({
        name: 'Cadre',
        x: x - 20,
        y: top - 20,
        width: width + 40,
        height: height + 40,
        radius: frame.borderRadius ?? 8,
        blur: frame.backdropBlur ?? 0,
        fill: solid(hexColor(frame.backgroundColor, '#000000'), frame.backgroundOpacity ?? 0.65),
      }),
    )
  }

  const params = getTextShadowParams(style)
  const shadow: CanvasShadow | null =
    params.opacity > 0 ? { x: params.offsetX, y: params.offsetY, blur: params.blur, color: hexColor(params.color, '#000000'), opacity: params.opacity } : null
  const base: Partial<CanvasText> = {
    fontFamily: style.fontFamily,
    weight: style.fontWeight,
    italic: Boolean(style.italic),
    casing: style.uppercase ? 'upper' : 'none',
    color: hexColor(style.textColor, '#ffffff'),
    align: style.textAlign ?? 'center',
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing ?? 0,
    fit: style.autoFit === false ? 'none' : 'shrink',
    outlineWidth: style.outlineWidth ?? 0,
    outlineColor: hexColor(style.outlineColor, '#000000'),
    shadow,
  }

  const showReference = style.showReference !== false
  const referenceSize = Math.round(style.fontSize * 0.75 * (style.referenceScale ?? 1))
  const referenceHeight = showReference ? Math.round(referenceSize * 1.7) : 0
  const bodyTop = top + referenceHeight
  const bodyHeight = height - referenceHeight
  if (showReference) {
    const badge = style.referenceBox
    elements.push(
      label('Référence', '{{reference}}', [x, top, width, referenceHeight], {
        ...base,
        casing: 'none',
        color: hexColor(style.referenceColor, '#ffffff'),
        size: referenceSize,
        weight: Math.min(800, style.fontWeight + 100),
        lineFill: badge?.enabled
          ? { color: hexColor(badge.backgroundColor, '#000000'), opacity: badge.backgroundOpacity ?? 0.92 }
          : null,
      }),
    )
  }
  const half = Math.round(bodyHeight / 2)
  const dualSize = Math.round(style.fontSize * 0.72)
  elements.push(
    label('Texte', '{{texte}}', [x, bodyTop, width, bodyHeight], { ...base, size: style.fontSize }, { when: 'single' }),
    label('Texte, langue 1', '{{texte}}', [x, bodyTop, width, half - 12], { ...base, size: dualSize }, { when: 'dual' }),
    label(
      'Texte, langue 2',
      '{{texte2}}',
      [x, bodyTop + half + 12, width, half - 12],
      { ...base, size: Math.round(dualSize * (style.secondaryScale ?? 1)), color: hexColor(style.secondaryColor ?? style.textColor, '#ffffff') },
      { when: 'dual' },
    ),
  )

  if (style.showTranslationBadge !== false) {
    elements.push(
      label('Traduction', '{{traduction}}  {{traduction2}}', [1480, 1000, 400, 48], { ...base, align: 'right', casing: 'upper', size: 20, weight: 700, letterSpacing: 0.14 }),
    )
  }
  const credits = style.songCredits
  if (credits && credits.show !== 'off') {
    const license = credits.license?.trim()
    elements.push(
      label(
        'Crédits',
        `{{credits}}${license ? ` · Licence CCLI n° ${license}` : ' {{licence}}'}`,
        [80, 1010, 1760, 46],
        { ...base, casing: 'none', align: credits.align, size: credits.size, weight: 500 },
        { opacity: 0.75, when: credits.show === 'first' || credits.show === 'last' ? credits.show : 'content' },
      ),
    )
  }
  for (const pane of style.contentPanes ?? []) {
    const box: [number, number, number, number] = [
      Math.round((pane.layout.left / 100) * CANVAS_WIDTH),
      Math.round((pane.layout.top / 100) * CANVAS_HEIGHT),
      Math.round((pane.layout.width / 100) * CANVAS_WIDTH),
      Math.round((pane.layout.height / 100) * CANVAS_HEIGHT),
    ]
    if (pane.type === 'static-text') {
      elements.push(label(pane.name, pane.staticText ?? '', box, { ...base, size: pane.style?.fontSize ?? style.fontSize }, { visible: pane.visible }))
    } else if (pane.type === 'watermark' && style.watermarkUrl) {
      elements.push(
        createCanvasElement({
          name: 'Logo',
          x: box[0],
          y: box[1],
          width: box[2],
          height: box[3],
          visible: pane.visible,
          fill: { type: 'image', url: style.watermarkUrl, fit: 'contain', opacity: style.watermarkOpacity ?? 1 },
        }),
      )
    }
  }
  return { background, elements }
}

/** Formes dessinées par un polygone, en pourcentage du cadre. */
export const CANVAS_POLYGONS: Partial<Record<CanvasShape, Array<[number, number]>>> = {
  triangle: [[50, 0], [100, 100], [0, 100]],
  diamond: [[50, 0], [100, 50], [50, 100], [0, 50]],
  hexagon: [[25, 0], [75, 0], [100, 50], [75, 100], [25, 100], [0, 50]],
  arrow: [[0, 28], [62, 28], [62, 0], [100, 50], [62, 100], [62, 72], [0, 72]],
  star: [[50, 0], [61, 35], [98, 35], [68, 57], [79, 91], [50, 70], [21, 91], [32, 57], [2, 35], [39, 35]],
  slant: [[12, 0], [100, 0], [88, 100], [0, 100]],
}

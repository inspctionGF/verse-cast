import type { ImageAdjust } from './image-adjust.js'
import type { ImageBlur } from './image-blur.js'
import type { SongCredits, SongCue, SongStep } from './song-types.js'
import type { WelcomeScreen } from './welcome-screen.js'
import type { TimerOverlayState, TimerRun } from './timer.js'
import type { TimerLook } from './timer-look.js'
import type { CanvasDesign } from './canvas.js'
import type { MotionProfileId } from './canvas-motion.js'
import type { BackdropLook, ScreenOverlay } from './stage-screen.js'
import type { MediaLayer } from './media-layer.js'
import type { SlideCard } from './slide-card.js'

export type TextAlignOption = 'left' | 'center' | 'right'
export type BackgroundImageFit = 'cover' | 'contain' | 'fill' | 'none'
export type WatermarkPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
export type FontPresetId = 'dm-sans' | 'space-grotesk' | 'jetbrains-mono' | 'playfair' | 'custom'
export type VersePlacement =
  | 'center'
  | 'lower-third'
  | 'upper-third'
  | 'bottom-left'
  | 'bottom-right'
  | 'top-left'
  | 'top-right'
  | 'lower-bar'

export type ContentPaneType =
  | 'reference'
  | 'verse-body'
  | 'translation-badge'
  | 'watermark'
  | 'static-text'
  | 'custom-html'

export type ContentPaneVerseSlot = 0 | 1 | 'all'

export interface ContentPaneLayout {
  top: number
  left: number
  width: number
  height: number
  zIndex?: number
}

export interface ContentPaneStyle {
  fontSize?: number
  fontWeight?: number
  color?: string
  textAlign?: TextAlignOption
  lineHeight?: number
  letterSpacing?: number
  textShadow?: string
  padding?: number
  opacity?: number
}

export interface VerseContentBoxStyle {
  enabled?: boolean
  backgroundColor?: string
  backgroundOpacity?: number
  borderColor?: string
  borderWidth?: number
  borderRadius?: number
  paddingX?: number
  paddingY?: number
  backdropBlur?: number
  layout?: ContentPaneLayout
}

export type VerseContainerContent = 'reference' | 'verse-body' | 'translation-badge'

export interface VerseContainerStyle extends VerseContentBoxStyle {
  /** Éléments inclus dans le conteneur (défaut : référence + corps du verset). */
  contents?: VerseContainerContent[]
  /** Espacement vertical entre les éléments internes (px). */
  gap?: number
}

export interface ContentPane {
  id: string
  name: string
  type: ContentPaneType
  visible: boolean
  layout: ContentPaneLayout
  style?: ContentPaneStyle
  box?: VerseContentBoxStyle
  staticText?: string
  customHtml?: string
  customCss?: string
  verseSlot?: ContentPaneVerseSlot
}

export interface BackgroundVariant {
  id: string
  name: string
  backgroundColor: string
  backgroundGradient?: string | null
  backgroundImage?: string | null
  backgroundImageFit?: BackgroundImageFit
  backgroundImageOpacity?: number
  backgroundImageBlur?: ImageBlur | null
  backgroundImageAdjust?: ImageAdjust | null
  lowerThirdBar?: boolean
  lowerThirdBarOpacity?: number
  lowerThirdBarColor?: string
  customCss?: string
}

export interface SongCreditsStyle {
  show: 'off' | 'first' | 'last' | 'both' | 'always'
  align: TextAlignOption
  size: number
  /** Numéro de licence CCLI de l'église. */
  license?: string
}

/** Style complet des chants ; la transparence vient toujours du thème. */
export type SongStyle = Omit<ThemeConfig, 'song' | 'outputTransparent'>

export interface ThemeConfig {
  /** Style propre aux chants. `null` ou absent : les chants suivent les versets. */
  song?: SongStyle | null
  /** Dessin libre. `null` ou absent : mise en page classique, réglée par les champs ci-dessous. */
  canvas?: CanvasDesign | null
  italic?: boolean
  uppercase?: boolean
  outlineWidth?: number
  outlineColor?: string
  /** Deuxième langue : couleur (`null` = celle du texte) et taille par rapport à la première. */
  secondaryColor?: string | null
  secondaryScale?: number
  /** Référence biblique ou titre du chant. */
  showReference?: boolean
  /** Réduit le texte qui dépasse au lieu de le laisser sortir de l'écran. */
  autoFit?: boolean
  songCredits?: SongCreditsStyle
  fontFamily: string
  fontSize: number
  fontWeight: number
  lineHeight: number
  textColor: string
  referenceColor: string
  backgroundColor: string
  textShadow: string
  transitionMs: number
  transitionType?: 'fade' | 'slide'
  backgroundGradient?: string | null
  backgroundImage?: string | null
  backgroundImageFit?: BackgroundImageFit
  backgroundImageOpacity?: number
  backgroundImageBlur?: ImageBlur | null
  backgroundImageAdjust?: ImageAdjust | null
  watermarkUrl?: string | null
  watermarkOpacity?: number
  textAlign?: TextAlignOption
  watermarkPosition?: WatermarkPosition
  outputTransparent?: boolean
  fontPreset?: FontPresetId
  versePlacement?: VersePlacement
  contentMaxWidth?: number
  safePaddingX?: number
  safePaddingY?: number
  lowerThirdBar?: boolean
  lowerThirdBarOpacity?: number
  lowerThirdBarColor?: string
  referenceScale?: number
  letterSpacing?: number
  textShadowOffsetX?: number
  textShadowOffsetY?: number
  textShadowBlur?: number
  textShadowOpacity?: number
  textShadowColor?: string
  showTranslationBadge?: boolean
  backgroundVariants?: BackgroundVariant[]
  activeBackgroundVariantId?: string
  contentPanes?: ContentPane[]
  customCss?: string
  referenceBox?: VerseContentBoxStyle
  verseBodyBox?: VerseContentBoxStyle
  verseContainer?: VerseContainerStyle
}

export interface ThemeDraft {
  themeId: string
  theme: ThemeConfig
  updatedAt: string
}

export interface VersePayload {
  reference: string
  text: string
  translationCode: string
  /** Nom complet de la traduction : « Louis Segond 1910 ». */
  translationName?: string
  /** Référence dans la langue de la traduction : « John 3:16 ». */
  localReference?: string
  bookId: number
  chapter: number
  verse: number
  /** Présent pour un chant : le texte garde alors ses retours à la ligne. */
  /** `step` : repère de la régie, jamais dessiné sur une sortie. */
  /** `screen` : écran de cette sortie ; il reste le même quand une sortie plus fine avance seule. */
  song?: SongCue & { label: string; credits?: SongCredits; next?: string; screen?: string; step?: SongStep }
  /** Présent pour une annonce ou un média : le texte garde aussi ses retours à la ligne. */
  card?: SlideCard
}

export interface DisplayState {
  mode: 'verse' | 'black' | 'empty'
  layout: 'single' | 'dual'
  verses: VersePayload[]
  theme: ThemeConfig
  transition?: DisplayTransition
  timer?: TimerOverlayState
  /** Image de la sortie, entre le fond et le texte. */
  overlay?: ScreenOverlay
  /** Média envoyé seul, à la place du fond du thème. */
  media?: MediaLayer
  mediaTransition?: DisplayTransition
  /** Effets de fond du thème, quand le fond de la sortie les a effacés de `theme`. */
  backdropLooks?: Record<'verse' | 'song', BackdropLook>
  /** Rien à l'antenne, et la sortie ne garde pas son fond dans ce cas. */
  noBackground?: boolean
  /** Ce qui vient après, sur un retour scène : titre et texte du prochain élément du déroulé, sinon versets suivants. */
  next?: string
  /** Nom de la sortie et du service chargé, seulement pour un canevas qui les affiche. */
  stageName?: string
  serviceName?: string
  /** L'écran noir est mis pour le public, mais cette sortie continue. */
  publicBlack?: boolean
  /** Sortie désactivée : aucun objet du canevas ne doit s'afficher. */
  off?: boolean
  /** Écran d'accueil VerseCast : rien n'a encore été projeté. */
  welcome?: WelcomeScreen
  /** Animations de cette sortie. Absent : état composé par la page elle-même, sans animation. */
  motionProfile?: MotionProfileId
  /** Minuteur en cours, pour un canevas qui l'affiche lui-même. */
  clock?: { run: TimerRun; serverNow: number; look?: TimerLook }
}

/** `cut` ignore la durée de transition du thème pour cet affichage. */
export type DisplayTransition = 'cut' | 'fade'

export interface Translation {
  id: number
  code: string
  name: string
  language: string
  /** Traduction ajoutée depuis le catalogue ou un fichier (base complémentaire, supprimable). */
  imported?: boolean
}

export interface Book {
  id: number
  translationId: number
  order: number
  nameFr: string
  nameEn: string
  nameHt: string
  abbrFr: string
  abbrEn: string
  abbrHt: string
  chapterCount: number
}

export interface VerseResult {
  id: number
  bookId: number
  chapter: number
  verse: number
  text: string
  reference: string
  translationCode: string
  bookName: string
  song?: SongCue
  card?: SlideCard
}

export interface ParsedReference {
  bookOrder: number
  chapter: number
  verseStart: number
  verseEnd: number
}

export interface SearchResult extends VerseResult {
  snippet: string
}

export interface BookTreeItem {
  id: number
  order: number
  nameFr: string
  nameEn: string
  nameHt: string
  abbrFr: string
  abbrEn: string
  abbrHt: string
  chapterCount: number
}

export type MediaKind = 'image' | 'video'

export interface MediaCredit {
  author: string
  source: string
  url: string
}

export type MediaSourceId = 'commons' | 'pexels' | 'pixabay'

/** Sites de médias libres. `keyUrl` : page où l'église obtient sa clé gratuite. */
export const MEDIA_SOURCES: ReadonlyArray<{ id: MediaSourceId; label: string; homeUrl: string; keyUrl: string | null; credit: string }> = [
  { id: 'commons', label: 'Wikimedia', homeUrl: 'https://commons.wikimedia.org', keyUrl: null, credit: 'Médias du domaine public sur Wikimedia Commons' },
  { id: 'pexels', label: 'Pexels', homeUrl: 'https://www.pexels.com', keyUrl: 'https://www.pexels.com/api/', credit: 'Photos et vidéos fournies par Pexels' },
  { id: 'pixabay', label: 'Pixabay', homeUrl: 'https://pixabay.com', keyUrl: 'https://pixabay.com/api/docs/', credit: 'Photos et vidéos fournies par Pixabay' },
]

/** Résultat d'une recherche en ligne, avant sa copie sur l'ordinateur. */
export interface OnlineMedia {
  id: string
  kind: MediaKind
  title: string
  thumb: string
  width: number
  height: number
  seconds?: number
  author: string
  pageUrl: string
}

/** Image ou vidéo de la médiathèque. */
export interface MediaItem {
  url: string
  name: string
  kind: MediaKind
  credit?: MediaCredit
  /** Fond fourni avec VerseCast, impossible à supprimer. */
  bundled: boolean
  size: number
  addedAt: number
  /** Thèmes et sorties qui s'en servent. */
  usedBy: string[]
}

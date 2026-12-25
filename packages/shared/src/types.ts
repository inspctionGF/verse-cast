import type { SongCredits, SongCue } from './song-types.js'
import type { TimerOverlayState } from './timer.js'
import type { CanvasDesign } from './canvas.js'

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
  bookId: number
  chapter: number
  verse: number
  /** Présent pour un chant : le texte garde alors ses retours à la ligne. */
  song?: SongCue & { label: string; credits?: SongCredits; next?: string }
}

export interface DisplayState {
  mode: 'verse' | 'black' | 'empty'
  layout: 'single' | 'dual'
  verses: VersePayload[]
  theme: ThemeConfig
  transition?: DisplayTransition
  timer?: TimerOverlayState
  /** Ce qui vient après, sur un retour scène : élément suivant du déroulé. */
  next?: string
  /** L'écran noir est mis pour le public, mais cette sortie continue. */
  publicBlack?: boolean
  /** Sortie désactivée : aucun objet du canevas ne doit s'afficher. */
  off?: boolean
  /** Minuteur en cours, pour un canevas qui l'affiche lui-même. */
  clock?: Pick<TimerOverlayState, 'run' | 'serverNow'>
}

/** `cut` ignore la durée de transition du thème pour cet affichage. */
export type DisplayTransition = 'cut' | 'fade'

export interface Translation {
  id: number
  code: string
  name: string
  language: string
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

import { createCanvasElement, CANVAS_HEIGHT, CANVAS_WIDTH } from './canvas.js'
import type { ThemeConfig, VersePayload } from './types.js'

export interface CardMedia {
  url: string
  /** `contain` montre l'image entière ; `cover` remplit l'écran quitte à la rogner. */
  fit: 'contain' | 'cover'
}

/** Contenu écrit pour un service : une annonce (titre et texte), ou une image ou une vidéo plein écran. */
export interface SlideCard {
  title: string
  text: string
  media?: CardMedia
}

export const MAX_CARD_TITLE = 120
export const MAX_CARD_TEXT = 2000

export function normalizeSlideCard(raw: unknown): SlideCard | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const { title, text, media } = raw as Partial<SlideCard>
  const url = media && typeof media === 'object' && typeof media.url === 'string' ? media.url : ''
  const card: SlideCard = {
    title: typeof title === 'string' ? title.trim().slice(0, MAX_CARD_TITLE) : '',
    text: typeof text === 'string' ? text.replace(/\r\n?/g, '\n').trim().slice(0, MAX_CARD_TEXT) : '',
    ...(/^\/(uploads|fonds)\/[\w.-]+$/.test(url) ? { media: { url, fit: media!.fit === 'cover' ? 'cover' : 'contain' } } : {}),
  }
  return card.title || card.text || card.media ? card : undefined
}

export const cardLabel = (card: SlideCard): string => card.title || card.text.split('\n')[0]!.slice(0, 60) || (card.media ? 'Média' : 'Annonce')

/** Carte sous la forme commune à toutes les sorties. Le nom d'un média n'est jamais projeté : il n'a pas de texte. */
export const cardVerses = (card: SlideCard): VersePayload[] => [
  { reference: cardLabel(card), text: card.media ? '' : card.text, translationCode: '', bookId: 0, chapter: 0, verse: 0, card },
]

/**
 * Un média occupe l'écran seul. Il est posé comme un objet, et non comme un fond :
 * une sortie transparente cache son fond, mais doit montrer la vidéo qu'on lui envoie.
 */
export function applyCardTheme(theme: ThemeConfig, card: SlideCard | undefined): ThemeConfig {
  if (!card?.media) return theme
  const { url, fit } = card.media
  return {
    ...theme,
    canvas: {
      background: { type: 'solid', color: '#000000', opacity: 1 },
      elements: [createCanvasElement({ id: 'media', name: 'Média', x: 0, y: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT, fill: { type: 'image', url, fit, opacity: 1 } })],
    },
  }
}

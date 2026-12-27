import { collapseBackgroundVariants } from './theme-background-variants.js'
import { DEFAULT_THEME } from './themes.js'
import type { DisplayState, SongStyle, ThemeConfig, VersePayload } from './types.js'

/** Ce que la sortie affiche : chaque nature de contenu a son propre style dans le thème. */
export type ContentKind = 'verse' | 'song'
/** Un média remplace toute l'image : chacun a sa propre scène, pour fondre de l'un à l'autre. */
export type SceneKind = ContentKind | `media:${string}`

export function contentKindOf(verses: VersePayload[]): SceneKind | null {
  const media = verses[0]?.card?.media
  if (media) return `media:${media.url}`
  return verses[0] ? (verses[0].song ? 'song' : 'verse') : null
}

/** Style à appliquer pour ce contenu. La transparence reste un réglage de la sortie entière. */
export function resolveContentTheme(theme: ThemeConfig, kind: SceneKind): ThemeConfig {
  const { song, ...base } = theme
  // Le style des chants est autonome : rien ne doit lui venir des versets.
  return kind === 'song' && song ? { ...DEFAULT_THEME, ...song, outputTransparent: base.outputTransparent } : base
}

/** Range un style modifié à sa place. Modifier les chants les détache des versets. */
export function withContentTheme(theme: ThemeConfig, kind: ContentKind, edited: ThemeConfig): ThemeConfig {
  const { song: _song, outputTransparent: _transparent, ...style } = collapseBackgroundVariants(edited)
  if (kind === 'song') return { ...theme, song: style satisfies SongStyle }
  return { ...style, outputTransparent: theme.outputTransparent, song: theme.song ?? null }
}

/** « Titre — Auteur · © 2004 Éditeur · CCLI n° 22025 », suivi de la licence de l'église. */
export function songCreditsLine(state: Pick<DisplayState, 'verses'>, theme: ThemeConfig): string | null {
  const credits = state.verses[0]?.song?.credits
  const settings = theme.songCredits
  if (!credits || !settings || settings.show === 'off') return null
  const visible =
    settings.show === 'always' ||
    (settings.show !== 'last' && credits.first) ||
    (settings.show !== 'first' && credits.last)
  if (!visible || !credits.text) return null
  const license = settings.license?.trim() || credits.license
  return license ? `${credits.text} · Licence CCLI n° ${license}` : credits.text
}

export function formatSongCredits(song: { title: string; author?: string; copyright?: string; ccli?: string }): string {
  const copyright = song.copyright?.trim()
  return [
    [song.title, song.author?.trim()].filter(Boolean).join(' — '),
    copyright && (/^(©|\(c\)|copyright|domaine public|public domain)/i.test(copyright) ? copyright : `© ${copyright}`),
    song.ccli?.trim() && `CCLI n° ${song.ccli.trim()}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

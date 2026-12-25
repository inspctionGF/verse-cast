import { memo, useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { LayoutGrid, ListPlus, Send, ZoomIn } from 'lucide-react'
import {
  normalizeThemeConfig,
  resolveOverlayBackground,
  resolveOverlayBackgroundImage,
  type QueuedVerse,
  type SearchResult,
  type ThemeConfig,
  type VerseResult,
} from '@verse-cast/shared'
import { VERSES_PER_SCREEN } from '../../hooks/useDeckSettings'
import { targetCovers, type SlideTarget } from '../../lib/verse-utils'
import { Combobox } from '../Combobox'

export type Slide = (SearchResult | VerseResult) & { label?: string }

interface SlideGridProps {
  slides: Slide[]
  title: string
  source: 'chapter' | 'results'
  resultCount: number
  hasChapter: boolean
  /** La grille montre un chant ouvert à la place d'un chapitre. */
  isSong: boolean
  emptyState: ReactNode
  theme: ThemeConfig
  columns: number
  preview: SlideTarget | null
  previewTranslation: string | null
  /** Plage sélectionnée, projetée écran par écran. */
  range: SlideTarget | null
  versesPerScreen: number
  program: SlideTarget | null
  programTranslation: string | null
  queue: QueuedVerse[]
  canSend: boolean
  onSourceChange: (source: 'chapter' | 'results') => void
  onColumnsChange: (columns: number) => void
  onVersesPerScreenChange: (count: number) => void
  onSelect: (slide: Slide, extend: boolean) => void
  onQueue: (slide: Slide) => void
  onSend: (slide: Slide) => void
}

const PER_SCREEN_OPTIONS = VERSES_PER_SCREEN.map((count) => ({
  value: String(count),
  label: count === 0 ? 'Tout ensemble' : `${count} par écran`,
}))

export const GRID_COLUMNS = { min: 2, max: 10 } as const

interface SlideCardProps {
  slide: Slide
  label: string
  isPreview: boolean
  isProgram: boolean
  inRange: boolean
  queueIndex: number
  canSend: boolean
  onSelect: SlideGridProps['onSelect']
  onQueue: SlideGridProps['onQueue']
  onSend: SlideGridProps['onSend']
}

const SlideCard = memo(function SlideCard({
  slide,
  label,
  isPreview,
  isProgram,
  inRange,
  queueIndex,
  canSend,
  onSelect,
  onQueue,
  onSend,
}: SlideCardProps) {
  const queueLabel = inRange ? 'Ajouter la sélection au déroulé' : 'Ajouter au déroulé'
  const states = [isProgram ? 'au programme' : '', isPreview ? 'en aperçu' : '', inRange ? 'dans la sélection' : ''].filter(Boolean).join(', ')

  return (
    <li className="rg-slide" data-range={inRange || undefined} data-preview={isPreview || undefined} data-program={isProgram || undefined}>
      <button
        type="button"
        className="rg-slide-main"
        data-hot
        data-current={isPreview || undefined}
        aria-label={`${slide.reference}${states ? `, ${states}` : ''}. ${slide.text}`}
        onClick={(event) => onSelect(slide, event.shiftKey)}
        onContextMenu={(event) => {
          event.preventDefault()
          event.currentTarget.blur()
          onQueue(slide)
        }}
      >
        <span className="rg-slide-picture">
          <span className="rg-slide-text">{slide.text}</span>
        </span>
        <span className="rg-slide-foot">
          <span className="rg-ref">{label}</span>
          <span className="rg-badges">
            {queueIndex >= 0 ? <span className="rg-badge rg-badge-cue">{queueIndex + 1}</span> : null}
            {isPreview ? <span className="rg-badge rg-badge-preview">A</span> : null}
            {isProgram ? <span className="rg-badge rg-badge-program">P</span> : null}
          </span>
        </span>
      </button>
      <span className="rg-slide-actions">
        <button
          type="button"
          title={queueLabel}
          aria-label={inRange ? queueLabel : `Ajouter ${slide.reference} au déroulé`}
          onClick={() => onQueue(slide)}
        >
          <ListPlus className="rg-icon-sm" />
        </button>
        {canSend ? (
          <button
            type="button"
            title="Envoyer directement au programme"
            aria-label={`Envoyer ${slide.reference} au programme`}
            onClick={() => onSend(slide)}
          >
            <Send className="rg-icon-sm" />
          </button>
        ) : null}
      </span>
    </li>
  )
})

export function SlideGrid({
  slides,
  title,
  source,
  resultCount,
  hasChapter,
  isSong,
  emptyState,
  theme,
  columns,
  preview,
  previewTranslation,
  range,
  versesPerScreen,
  program,
  programTranslation,
  queue,
  canSend,
  onSourceChange,
  onColumnsChange,
  onVersesPerScreenChange,
  onSelect,
  onQueue,
  onSend,
}: SlideGridProps) {
  const listRef = useRef<HTMLUListElement>(null)
  const manyTranslations = useMemo(
    () => new Set(slides.map((slide) => slide.translationCode)).size > 1,
    [slides],
  )

  const slideStyle = useMemo(() => {
    const normalized = normalizeThemeConfig(theme)
    const transparent = Boolean(normalized.outputTransparent)
    return {
      '--slide-bg': transparent ? undefined : resolveOverlayBackground(normalized, false),
      '--slide-image': transparent ? undefined : resolveOverlayBackgroundImage(normalized, false),
      '--slide-image-opacity': normalized.backgroundImageOpacity ?? 1,
      '--slide-ink': transparent ? undefined : normalized.textColor,
      '--slide-columns': columns,
      fontFamily: normalized.fontFamily,
    } as CSSProperties
  }, [theme, columns])

  useEffect(() => {
    listRef.current?.querySelector('[data-preview]')?.scrollIntoView({ block: 'nearest' })
  }, [preview, slides])

  const matches = (slide: Slide, target: SlideTarget | null, translation: string | null) =>
    targetCovers(target, slide) && (!manyTranslations || slide.translationCode === translation)

  return (
    <div className="rg-panel">
      <header className="rg-panel-head">
        <LayoutGrid className="rg-icon-sm" aria-hidden="true" />
        <h2 className="rg-label">{title}</h2>
        {hasChapter && resultCount > 0 ? (
          <div className="rg-segment rg-segment-sm" role="group" aria-label="Contenu de la grille">
            <button type="button" aria-pressed={source === 'chapter'} onClick={() => onSourceChange('chapter')}>
              {isSong ? 'Chant' : 'Chapitre'}
            </button>
            <button type="button" aria-pressed={source === 'results'} onClick={() => onSourceChange('results')}>
              Résultats
              <span className="rg-count">{resultCount}</span>
            </button>
          </div>
        ) : null}
        <span className="rg-spacer" />
        {source === 'chapter' && !isSong && slides.length > 0 ? (
          <>
            <span className="rg-hint rg-hint-optional">Maj+clic pour une plage</span>
            <span className="rg-per-screen" title="Versets d'une plage affichés ensemble">
              <Combobox
                value={String(versesPerScreen)}
                options={PER_SCREEN_OPTIONS}
                ariaLabel="Versets par écran"
                onChange={(value) => onVersesPerScreenChange(Number(value))}
              />
            </span>
          </>
        ) : null}
        <label className="rg-zoom" title="Nombre de colonnes">
          <ZoomIn className="rg-icon-sm" aria-hidden="true" />
          <span className="sr-only">Taille des diapositives</span>
          <input
            type="range"
            min={GRID_COLUMNS.min}
            max={GRID_COLUMNS.max}
            value={GRID_COLUMNS.max + GRID_COLUMNS.min - columns}
            aria-valuetext={`${columns} colonnes`}
            onChange={(event) => onColumnsChange(GRID_COLUMNS.max + GRID_COLUMNS.min - Number(event.target.value))}
          />
        </label>
      </header>
      {slides.length === 0 ? (
        <div className="rg-empty">{emptyState}</div>
      ) : (
        <ul ref={listRef} className="rg-slides vc-scroll" style={slideStyle}>
          {slides.map((slide) => (
            <SlideCard
              key={`${slide.song?.id ?? slide.translationCode}-${slide.id}`}
              slide={slide}
              label={slide.label ? slide.label : source === 'chapter' ? String(slide.verse) : `${slide.reference}${manyTranslations ? ` · ${slide.translationCode}` : ''}`}
              isPreview={matches(slide, preview, previewTranslation)}
              isProgram={matches(slide, program, programTranslation)}
              inRange={source === 'chapter' && targetCovers(range, slide)}
              queueIndex={queue.findIndex((item) => targetCovers(item, slide))}
              canSend={canSend}
              onSelect={onSelect}
              onQueue={onQueue}
              onSend={onSend}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

import { memo, useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { LayoutGrid, ListPlus, Send, ZoomIn } from 'lucide-react'
import {
  normalizeThemeConfig,
  resolveOverlayBackground,
  resolveOverlayBackgroundImage,
  type QueuedVerse,
  type SearchResult,
  type SongStep,
  type ThemeConfig,
  type VerseResult,
} from '@verse-cast/shared'
import { VERSES_PER_SCREEN } from '../../hooks/useDeckSettings'
import { targetCovers, type SlideTarget } from '../../lib/verse-utils'
import { SERVICE_DRAG_TYPE } from '../../lib/service-items'
import { Combobox } from '../Combobox'
import { TrackSlider } from '../design/TrackSlider'

export type Slide = (SearchResult | VerseResult) & { label?: string; screenId?: string; screen?: { text: string; step: SongStep } }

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
  /** Faux en mode direct : le simple clic envoie déjà. */
  sendOnDoubleClick: boolean
  onSourceChange: (source: 'chapter' | 'results') => void
  onColumnsChange: (columns: number) => void
  onVersesPerScreenChange: (count: number) => void
  onSelect: (slide: Slide, extend: boolean) => void
  onQueue: (slide: Slide) => void
  onSend: (slide: Slide) => void
  /** Données d'une diapositive qu'on glisse vers le service ; absent : rien ne se glisse. */
  toDragData?: (slide: Slide) => string
  addLabel?: string
  /** Commandes propres au contenu ouvert. */
  tools?: ReactNode
}

const PER_SCREEN_OPTIONS = VERSES_PER_SCREEN.map((count) => ({
  value: String(count),
  label: count === 0 ? 'Tout ensemble' : `${count} par écran`,
}))

/** Au-delà, les lignes d'une carte seraient illisibles : on montre celles qui entourent l'étape. */
const MAX_CARD_LINES = 6

/** L'écran de la sortie suivie ; seules les lignes de cette étape sont pleinement visibles. */
function ScreenLines({ text, step }: { text: string; step: SongStep }) {
  const lines = text.split('\n')
  const size = Math.max(MAX_CARD_LINES, step.count)
  const start = Math.max(0, Math.min(step.line - Math.floor((size - step.count) / 2), lines.length - size))
  const shown = lines.slice(start, start + size)
  return (
    <span className="rg-slide-lines" style={{ '--slide-lines': shown.length } as CSSProperties}>
      {shown.map((line, index) => {
        const at = start + index
        return (
          <span key={at} data-active={(at >= step.line && at < step.line + step.count) || undefined}>
            {line}
          </span>
        )
      })}
    </span>
  )
}

export const GRID_COLUMNS = { min: 2, max: 10 } as const

interface SlideCardProps {
  slide: Slide
  label: string
  isPreview: boolean
  isProgram: boolean
  inRange: boolean
  queueIndex: number
  canSend: boolean
  sendOnDoubleClick: boolean
  onSelect: SlideGridProps['onSelect']
  onQueue: SlideGridProps['onQueue']
  onSend: SlideGridProps['onSend']
  toDragData: SlideGridProps['toDragData']
  addLabel: string
}

const SlideCard = memo(function SlideCard({
  slide,
  label,
  isPreview,
  isProgram,
  inRange,
  queueIndex,
  canSend,
  sendOnDoubleClick,
  onSelect,
  onQueue,
  onSend,
  toDragData,
  addLabel,
}: SlideCardProps) {
  const queueLabel = inRange ? addLabel.replace('Ajouter', 'Ajouter la sélection') : addLabel
  const states = [isProgram ? 'au programme' : '', isPreview ? 'en aperçu' : '', inRange ? 'dans la sélection' : ''].filter(Boolean).join(', ')

  return (
    <li className="rg-slide" data-range={inRange || undefined} data-preview={isPreview || undefined} data-program={isProgram || undefined}
      draggable={toDragData !== undefined}
      onDragStart={(event) => {
        if (!toDragData) return
        event.dataTransfer.effectAllowed = 'copyMove'
        event.dataTransfer.setData(SERVICE_DRAG_TYPE, toDragData(slide))
      }}
    >
      <button
        type="button"
        className="rg-slide-main"
        data-hot
        data-current={isPreview || undefined}
        aria-label={`${slide.reference}${states ? `, ${states}` : ''}. ${slide.text}`}
        onClick={(event) => onSelect(slide, event.shiftKey)}
        onDoubleClick={(event) => sendOnDoubleClick && !event.shiftKey && onSend(slide)}
        onContextMenu={(event) => {
          event.preventDefault()
          event.currentTarget.blur()
          onQueue(slide)
        }}
      >
        <span className="rg-slide-picture">
          {slide.screen ? <ScreenLines {...slide.screen} /> : <span className="rg-slide-text">{slide.text}</span>}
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
          data-tip={queueLabel}
          aria-label={inRange ? queueLabel : addLabel.replace('Ajouter', `Ajouter ${slide.reference}`)}
          onClick={() => onQueue(slide)}
        >
          <ListPlus className="rg-icon-sm" />
        </button>
        {canSend ? (
          <button
            type="button"
            data-tip="Envoyer directement au programme"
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
  sendOnDoubleClick,
  onSourceChange,
  onColumnsChange,
  onVersesPerScreenChange,
  onSelect,
  onQueue,
  onSend,
  tools,
  toDragData,
  addLabel = 'Ajouter au déroulé',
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
            <span className="rg-per-screen" data-tip="Versets d'une plage affichés ensemble">
              <Combobox
                value={String(versesPerScreen)}
                options={PER_SCREEN_OPTIONS}
                ariaLabel="Versets par écran"
                onChange={(value) => onVersesPerScreenChange(Number(value))}
              />
            </span>
          </>
        ) : null}
        <div className="rg-zoom" data-tip="Nombre de colonnes">
          <ZoomIn className="rg-icon-sm" aria-hidden="true" />
          <TrackSlider
            label="Nombre de colonnes"
            value={GRID_COLUMNS.max + GRID_COLUMNS.min - columns}
            min={GRID_COLUMNS.min}
            max={GRID_COLUMNS.max}
            step={1}
            valueText={`${columns} colonnes`}
            onChange={(value) => onColumnsChange(GRID_COLUMNS.max + GRID_COLUMNS.min - value)}
          />
        </div>
        {tools}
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
              sendOnDoubleClick={sendOnDoubleClick}
              onSelect={onSelect}
              onQueue={onQueue}
              onSend={onSend}
              toDragData={toDragData}
              addLabel={addLabel}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

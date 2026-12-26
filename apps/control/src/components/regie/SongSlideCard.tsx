import { useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react'
import { ArrowDown, ArrowUp, Info, Scissors, Trash2, type LucideIcon } from 'lucide-react'
import { reviewSlide, type DraftSlide } from '@verse-cast/shared'

export type SlideField = 'lyrics' | 'translation'

interface SongSlideCardProps {
  slide: DraftSlide
  number: number
  selected: boolean
  showTranslation: boolean
  /** Position du curseur à prendre dès l'affichage ; `null` si cette carte n'est pas concernée. */
  caret: number | null
  onCaretPlaced: () => void
  onSelect: () => void
  onEdit: (field: SlideField, value: string) => void
  onPaste: (text: string) => boolean
  onCut: (caret: number) => void
  onJoin: () => void
  onShift: (step: 1 | -1) => void
  onStartSection: () => void
  onRemove: () => void
}

export function SongSlideCard({
  slide,
  number,
  selected,
  showTranslation,
  caret,
  onCaretPlaced,
  onSelect,
  onEdit,
  onPaste,
  onCut,
  onJoin,
  onShift,
  onStartSection,
  onRemove,
}: SongSlideCardProps) {
  const lyricsRef = useRef<HTMLTextAreaElement>(null)
  const rows = Math.max(2, slide.lyrics.split('\n').length, showTranslation ? slide.translation.split('\n').length : 0)
  const remark = reviewSlide(slide)

  useLayoutEffect(() => {
    if (caret === null) return
    lyricsRef.current?.focus()
    lyricsRef.current?.setSelectionRange(caret, caret)
    onCaretPlaced()
  }, [caret, onCaretPlaced])

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    const { selectionStart, selectionEnd } = event.currentTarget
    const command =
      event.key === 'Enter' && (event.ctrlKey || event.metaKey)
        ? () => onCut(selectionStart)
        : event.key === 'Backspace' && selectionStart === 0 && selectionEnd === 0
          ? onJoin
          : event.altKey && event.key === 'ArrowUp'
            ? () => onShift(-1)
            : event.altKey && event.key === 'ArrowDown'
              ? () => onShift(1)
              : null
    if (!command) return
    event.preventDefault()
    command()
  }

  function handlePaste(event: ClipboardEvent) {
    if (onPaste(event.clipboardData.getData('text/plain'))) event.preventDefault()
  }

  const action = (label: string, Icon: LucideIcon, run: () => void) => (
    <button
      type="button"
      className="rg-btn rg-btn-icon rg-btn-quiet"
      data-tip={label}
      aria-label={`${label} (diapositive ${number})`}
      onClick={run}
    >
      <Icon className="rg-icon-sm" />
    </button>
  )

  return (
    <li className="rg-draft-slide" data-selected={selected || undefined} onFocus={onSelect}>
      <span className="rg-count">{number}</span>
      <div className="rg-draft-texts" data-dual={showTranslation || undefined}>
        <textarea
          ref={lyricsRef}
          value={slide.lyrics}
          rows={rows}
          placeholder="Paroles"
          aria-label={`Paroles, diapositive ${number}`}
          onChange={(event) => onEdit('lyrics', event.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
        />
        {showTranslation ? (
          <textarea
            value={slide.translation}
            rows={rows}
            placeholder="Traduction, ligne à ligne"
            aria-label={`Traduction, diapositive ${number}`}
            onChange={(event) => onEdit('translation', event.target.value)}
          />
        ) : null}
        {slide.notes ? <p className="rg-hint">Note masquée : {slide.notes}</p> : null}
        {remark ? (
          <p className="rg-draft-remark">
            <Info className="rg-icon-sm" aria-hidden="true" />
            {remark}
          </p>
        ) : null}
      </div>
      <div className="rg-draft-actions">
        {action('Monter (Alt+↑)', ArrowUp, () => onShift(-1))}
        {action('Descendre (Alt+↓)', ArrowDown, () => onShift(1))}
        {action('Commencer une section ici', Scissors, onStartSection)}
        {action('Supprimer', Trash2, onRemove)}
      </div>
    </li>
  )
}

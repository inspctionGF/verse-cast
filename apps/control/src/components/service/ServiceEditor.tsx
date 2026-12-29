import { useState, type DragEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Clapperboard, Clock, FileDown, Heading, Hourglass, ImagePlus, Megaphone, Play, Redo2, TriangleAlert, Undo2, X } from 'lucide-react'
import { MAX_ITEM_MINUTES, planService, serviceItemKind, type AgendaVerseItem, type StageConfig } from '@verse-cast/shared'
import type { ServiceEditorState } from '../../hooks/useServiceEditor'
import { formatMinutes, readDraggedItem, SERVICE_DRAG_TYPE } from '../../lib/service-items'
import { useReorder } from '../../hooks/useReorder'
import { DropSlot } from '../DropSlot'
import { ContentIcon } from '../regie/ContentIcon'

interface ServiceEditorProps {
  editor: ServiceEditorState
  stages: StageConfig[]
  busy: boolean
  onSelect: (item: AgendaVerseItem) => void
  onAddMedia: () => void
  onSaveFile: () => void
  onPlay: () => void
  onSendToTimer: () => void
  onClose: () => void
}

/** Place ouverte pour un chant ou un verset qui arrive de la recherche. */
const ROOM_PX = 44
const blank = { translation: '', dual: false }

const KIND_ICONS = { section: Heading, step: Clock, card: Megaphone } as const

function ItemIcon({ item }: { item: AgendaVerseItem }) {
  const kind = serviceItemKind(item)
  if (kind === 'song' || kind === 'verse') return <ContentIcon song={kind === 'song'} />
  const Icon = item.card?.media ? Clapperboard : KIND_ICONS[kind]
  return <Icon className="rg-icon-sm rg-content-icon" aria-hidden="true" />
}

function describe(item: AgendaVerseItem, stages: StageConfig[]): string {
  const targets = item.stageIds?.length ? stages.filter((stage) => item.stageIds!.includes(stage.id)).map((stage) => stage.name).join(', ') : ''
  const version = [item.translation, item.dual ? item.secondaryTranslation : ''].filter(Boolean).join(' + ')
  const content = item.kind ? '' : item.card ? (item.card.media ? '' : item.card.text.replace(/\s*\n\s*/g, ' / ')) : item.song ? '' : version
  return [content, targets && `→ ${targets}`].filter(Boolean).join(' ')
}

export function ServiceEditor({ editor, stages, busy, onSelect, onAddMedia, onSaveFile, onPlay, onSendToTimer, onClose }: ServiceEditorProps) {
  const { problems, saveState, selectedId } = editor
  const content = editor.content!
  const { items } = content
  const [incoming, setIncoming] = useState<{ at: number; y: number; width: number } | null>(null)
  const plan = planService(content)
  const playable = items.filter((item) => !item.kind).length
  const issues = Object.keys(problems).filter((id) => items.some((item) => item.id === id)).length

  const pick = (item: AgendaVerseItem) => {
    editor.select(item.id!)
    onSelect(item)
  }
  const add = (item: AgendaVerseItem) => editor.insert([item])

  // `moveItem` attend une place comptée avant le retrait de l'élément.
  const { listRef, itemProps, slot } = useReorder<HTMLOListElement>({
    ids: items.map((item) => item.id!),
    onMove: (id, to) => editor.moveItem(id, to > items.findIndex((item) => item.id === id) ? to + 1 : to),
  })

  /** Bords des rangées au repos : `offsetTop` ignore l'écart déjà ouvert, la place visée ne tremble pas. */
  const rowsOf = () => [...listRef.current!.children].filter((child): child is HTMLElement => child instanceof HTMLElement && child.dataset.reorder !== undefined)
  function handleDragOver(event: DragEvent) {
    if (!event.dataTransfer.types.includes(SERVICE_DRAG_TYPE)) return
    event.preventDefault()
    const list = listRef.current!
    const y = event.clientY - list.getBoundingClientRect().top - list.clientTop + list.scrollTop
    const rows = rowsOf()
    const at = rows.filter((row) => row.offsetTop + row.offsetHeight / 2 < y).length
    const before = rows[at - 1]
    setIncoming({ at, y: rows[at]?.offsetTop ?? (before ? before.offsetTop + before.offsetHeight : 4), width: list.clientWidth - 8 })
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault()
    const dropped = readDraggedItem(event.dataTransfer)
    if (dropped) editor.insert([dropped], incoming?.at ?? items.length)
    setIncoming(null)
  }

  function handleKeyDown(event: KeyboardEvent, item: AgendaVerseItem, index: number) {
    const run: (() => void) | undefined =
      event.altKey && event.key === 'ArrowUp'
        ? () => editor.moveItem(item.id!, index - 1)
        : event.altKey && event.key === 'ArrowDown'
          ? () => editor.moveItem(item.id!, index + 2)
          : event.key === 'ArrowUp' || event.key === 'ArrowDown'
            ? () => {
                const next = items[index + (event.key === 'ArrowUp' ? -1 : 1)]
                if (!next) return
                pick(next)
                document.getElementById(`service-${next.id}`)?.focus()
              }
            : event.key === 'Delete'
              ? () => editor.removeItem(item.id!)
              : undefined
    if (!run) return
    event.preventDefault()
    run()
  }

  return (
    <div className="rg-panel rg-service">
      <header className="rg-service-head">
        <input
          className="rg-service-name"
          value={content.name}
          maxLength={120}
          aria-label="Nom du service"
          onChange={(event) => editor.change({ name: event.target.value }, 'name')}
        />
        <label className="rg-service-start">
          <span>Début</span>
          <input type="time" value={content.startsAt ?? ''} onChange={(event) => editor.change({ startsAt: event.target.value }, 'startsAt')} />
        </label>
        <p className="rg-service-total">
          {plan.total > 0 ? formatMinutes(plan.total) : 'Durée à préciser'}
          {plan.endsAt ? <strong> Fin vers {plan.endsAt}</strong> : null}
        </p>
        <span className="rg-spacer" />
        <button type="button" className="rg-btn rg-service-play" disabled={busy || playable === 0} onClick={onPlay}>
          <Play className="rg-icon-sm" aria-hidden="true" />
          Passer au Direct
        </button>
        <ToolButton label="Fermer le service" onClick={onClose}>
          <X className="rg-icon-sm" />
        </ToolButton>
      </header>

      <div className="rg-service-add" role="group" aria-label="Ajouter au service">
        <button type="button" className="rg-btn" onClick={() => add({ ...blank, kind: 'section', reference: 'Nouvelle partie' })}>
          <Heading className="rg-icon-sm" aria-hidden="true" />
          Partie
        </button>
        <button type="button" className="rg-btn" data-tip="Prière, message, offrande : une durée, sans rien projeter" onClick={() => add({ ...blank, kind: 'step', reference: 'Nouveau temps', minutes: 5 })}>
          <Clock className="rg-icon-sm" aria-hidden="true" />
          Temps
        </button>
        <button type="button" className="rg-btn" onClick={() => add({ ...blank, reference: 'Nouvelle annonce', card: { title: 'Nouvelle annonce', text: '' } })}>
          <Megaphone className="rg-icon-sm" aria-hidden="true" />
          Annonce
        </button>
        <button type="button" className="rg-btn" onClick={onAddMedia}>
          <ImagePlus className="rg-icon-sm" aria-hidden="true" />
          Image ou vidéo
        </button>
        <span className="rg-hint rg-hint-optional">Versets et chants : glissez-les ici, ou appuyez sur Q</span>
        {issues > 0 ? (
          <span className="rg-service-issues" role="status">
            <TriangleAlert className="rg-icon-sm" aria-hidden="true" />
            {issues} à vérifier
          </span>
        ) : null}
        <span className="rg-spacer" />
        <SaveStatus state={saveState} onRetry={editor.retry} />
        <ToolButton label="Annuler (Ctrl+Z)" disabled={!editor.canUndo} onClick={editor.undo}>
          <Undo2 className="rg-icon-sm" />
        </ToolButton>
        <ToolButton label="Rétablir (Ctrl+Y)" disabled={!editor.canRedo} onClick={editor.redo}>
          <Redo2 className="rg-icon-sm" />
        </ToolButton>
        <ToolButton label="Envoyer les durées au Minuteur" disabled={busy || plan.total === 0} onClick={onSendToTimer}>
          <Hourglass className="rg-icon-sm" />
        </ToolButton>
        <ToolButton label="Enregistrer en fichier .vsct" disabled={busy} onClick={onSaveFile}>
          <FileDown className="rg-icon-sm" />
        </ToolButton>
      </div>

      <ol
        ref={listRef}
        className="rg-service-list vc-scroll"
        data-receiving={incoming !== null || undefined}
        aria-label="Contenu du service"
        // La rangée sous le pointeur change quand la place s'ouvre : l'entrée doit être acceptée elle aussi.
        onDragEnter={handleDragOver}
        onDragOver={handleDragOver}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIncoming(null)
        }}
        onDrop={handleDrop}
      >
        {items.map((item, index) => {
          const { at, sectionMinutes } = plan.rows[index]!
          const problem = problems[item.id!]
          const reorder = itemProps(item.id!)
          return (
            <li
              key={item.id}
              className="rg-service-row"
              data-kind={serviceItemKind(item)}
              data-selected={selectedId === item.id || undefined}
              {...reorder}
              style={incoming && index >= incoming.at ? { translate: `0 ${ROOM_PX}px` } : reorder.style}
            >
              <button
                id={`service-${item.id}`}
                type="button"
                className="rg-service-main"
                aria-current={selectedId === item.id || undefined}
                data-tip="Alt+↑ ou ↓ pour déplacer, Suppr pour retirer"
                onClick={() => pick(item)}
                onKeyDown={(event) => handleKeyDown(event, item, index)}
              >
                <span className="rg-service-time">{at ?? ''}</span>
                <ItemIcon item={item} />
                <span className="rg-service-text">
                  <span className="rg-service-title">{item.reference}</span>
                  {problem ? (
                    <span className="rg-service-problem">{problem}</span>
                  ) : (
                    <span className="rg-service-detail">{[item.note, describe(item, stages)].filter(Boolean).join(' · ')}</span>
                  )}
                </span>
              </button>
              {item.kind === 'section' ? (
                <span className="rg-service-sum">{sectionMinutes ? formatMinutes(sectionMinutes) : ''}</span>
              ) : (
                <label className="rg-service-minutes">
                  <input
                    type="number"
                    min={0}
                    max={MAX_ITEM_MINUTES}
                    value={item.minutes ?? ''}
                    placeholder="0"
                    aria-label={`Durée de ${item.reference}, en minutes`}
                    onChange={(event) => {
                      const minutes = Math.min(MAX_ITEM_MINUTES, Math.max(0, Math.round(Number(event.target.value))))
                      editor.updateItem(item.id!, { minutes: minutes || undefined })
                    }}
                  />
                  <span>min</span>
                </label>
              )}
            </li>
          )
        })}
        <DropSlot box={incoming ? { x: 4, y: incoming.y, width: incoming.width, height: ROOM_PX - 4 } : slot} />
        {items.length === 0 && !incoming ? <li className="rg-empty">Ajoutez une partie, ou cherchez un premier chant ou verset.</li> : null}
      </ol>
    </div>
  )
}

function ToolButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tip={label} aria-label={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  )
}

function SaveStatus({ state, onRetry }: { state: ServiceEditorState['saveState']; onRetry: () => void }) {
  if (typeof state === 'object') {
    return (
      <span className="rg-service-save" role="alert" data-error>
        {state.error}
        <button type="button" onClick={onRetry}>
          Réessayer
        </button>
      </span>
    )
  }
  return (
    <span className="rg-service-save" role="status">
      {state === 'saving' ? 'Enregistrement…' : 'Enregistré'}
    </span>
  )
}

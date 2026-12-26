import { useState, type DragEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Clapperboard, Clock, FileDown, Heading, Hourglass, ImagePlus, Megaphone, Play, Redo2, TriangleAlert, Undo2, X } from 'lucide-react'
import { MAX_ITEM_MINUTES, planService, serviceItemKind, type AgendaVerseItem, type StageConfig } from '@verse-cast/shared'
import type { ServiceEditorState } from '../../hooks/useServiceEditor'
import { formatMinutes, readDraggedItem, SERVICE_DRAG_TYPE } from '../../lib/service-items'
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

const MOVE_TYPE = 'application/x-versecast-move'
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
  const [dropAt, setDropAt] = useState<number | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const plan = planService(content)
  const playable = items.filter((item) => !item.kind).length
  const issues = Object.keys(problems).filter((id) => items.some((item) => item.id === id)).length

  const pick = (item: AgendaVerseItem) => {
    editor.select(item.id!)
    onSelect(item)
  }
  const add = (item: AgendaVerseItem) => editor.insert([item])

  function handleDragOver(event: DragEvent, index: number) {
    const { types } = event.dataTransfer
    if (!types.includes(MOVE_TYPE) && !types.includes(SERVICE_DRAG_TYPE)) return
    event.preventDefault()
    event.stopPropagation()
    const { top, height } = event.currentTarget.getBoundingClientRect()
    setDropAt(index < items.length && event.clientY > top + height / 2 ? index + 1 : index)
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault()
    event.stopPropagation()
    const moved = event.dataTransfer.getData(MOVE_TYPE)
    const dropped = readDraggedItem(event.dataTransfer)
    if (moved) editor.moveItem(moved, dropAt ?? items.length)
    else if (dropped) editor.insert([dropped], dropAt ?? items.length)
    setDropAt(null)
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
        className="rg-service-list vc-scroll"
        aria-label="Contenu du service"
        onDragOver={(event) => handleDragOver(event, items.length)}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropAt(null)
        }}
        onDrop={handleDrop}
      >
        {items.map((item, index) => {
          const { at, sectionMinutes } = plan.rows[index]!
          const problem = problems[item.id!]
          return (
            <li
              key={item.id}
              className="rg-service-row"
              data-kind={serviceItemKind(item)}
              data-selected={selectedId === item.id || undefined}
              data-dragging={dragging === item.id || undefined}
              data-drop={dropAt === index ? 'before' : dropAt === items.length && index === items.length - 1 ? 'after' : undefined}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move'
                event.dataTransfer.setData(MOVE_TYPE, item.id!)
                setDragging(item.id!)
              }}
              onDragEnd={() => {
                setDragging(null)
                setDropAt(null)
              }}
              onDragOver={(event) => handleDragOver(event, index)}
              onDrop={handleDrop}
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
        {items.length === 0 ? <li className="rg-empty">Ajoutez une partie, ou cherchez un premier chant ou verset.</li> : null}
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

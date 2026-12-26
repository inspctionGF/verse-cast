import { useState } from 'react'
import { Eye, EyeOff, Image, Lock, LockOpen, Type } from 'lucide-react'
import type { CanvasElement } from '@verse-cast/shared'
import { CANVAS_SHAPES } from './canvas-shapes'

interface CanvasLayersProps {
  elements: CanvasElement[]
  selection: string[]
  /** Objets visibles avec l'exemple choisi. */
  shownIds: Set<string>
  onSelect: (ids: string[]) => void
  onReorder: (elements: CanvasElement[]) => void
  onPatch: (id: string, patch: Partial<CanvasElement>) => void
}

const iconOf = (element: CanvasElement) =>
  element.text ? Type : element.fill.type === 'image' ? Image : CANVAS_SHAPES.find((item) => item.shape === element.shape)!.Icon

/** Calques, celui de devant en premier. */
export function CanvasLayers({ elements, selection, shownIds, onSelect, onReorder, onPatch }: CanvasLayersProps) {
  const [renaming, setRenaming] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropId, setDropId] = useState<string | null>(null)

  const drop = (targetId: string) => {
    const moved = elements.find((element) => element.id === dragId)
    const from = elements.findIndex((element) => element.id === dragId)
    const to = elements.findIndex((element) => element.id === targetId)
    setDragId(null)
    setDropId(null)
    if (!moved || from === to) return
    const next = elements.filter((element) => element !== moved)
    next.splice(to, 0, moved)
    onReorder(next)
  }

  return (
    <aside className="rg-panel rg-canvas-layers" aria-label="Objets">
      <header className="rg-panel-head">
        <h2 className="rg-label">Objets</h2>
        <span className="rg-count">{elements.length}</span>
      </header>
      {elements.length === 0 ? (
        <p className="rg-empty">Page vide. Ajoutez un texte, une forme ou une variable.</p>
      ) : (
        <ul className="vc-scroll">
          {[...elements].reverse().map((element) => {
            const Icon = iconOf(element)
            return (
              <li
                key={element.id}
                data-selected={selection.includes(element.id) || undefined}
                data-off={!shownIds.has(element.id) || undefined}
                data-drop={(dropId === element.id && dragId !== element.id) || undefined}
                draggable={renaming !== element.id}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = 'move'
                  setDragId(element.id)
                }}
                onDragEnd={() => {
                  setDragId(null)
                  setDropId(null)
                }}
                onDragOver={(event) => {
                  if (!dragId) return
                  event.preventDefault()
                  setDropId(element.id)
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  drop(element.id)
                }}
              >
                {renaming === element.id ? (
                  <input
                    autoFocus
                    defaultValue={element.name}
                    maxLength={80}
                    aria-label="Nom de l'objet"
                    onFocus={(event) => event.target.select()}
                    onBlur={(event) => {
                      const name = event.target.value.trim()
                      if (name && name !== element.name) onPatch(element.id, { name })
                      setRenaming(null)
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') event.currentTarget.value = element.name
                      if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur()
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    data-tip="Double-clic pour renommer, glisser pour changer l'ordre"
                    aria-pressed={selection.includes(element.id)}
                    onClick={(event) =>
                      onSelect(
                        !event.shiftKey && !event.ctrlKey
                          ? [element.id]
                          : selection.includes(element.id)
                            ? selection.filter((id) => id !== element.id)
                            : [...selection, element.id],
                      )
                    }
                    onDoubleClick={() => setRenaming(element.id)}
                  >
                    <Icon className="rg-icon-sm" aria-hidden="true" />
                    <span>{element.name}</span>
                  </button>
                )}
                <button
                  type="button"
                  className="rg-canvas-flag"
                  data-on={element.locked || undefined}
                  aria-label={element.locked ? `Déverrouiller ${element.name}` : `Verrouiller ${element.name}`}
                  data-tip={element.locked ? 'Déverrouiller' : 'Verrouiller'}
                  onClick={() => onPatch(element.id, { locked: !element.locked })}
                >
                  {element.locked ? <Lock className="rg-icon-sm" /> : <LockOpen className="rg-icon-sm" />}
                </button>
                <button
                  type="button"
                  className="rg-canvas-flag"
                  data-on={!element.visible || undefined}
                  aria-label={element.visible ? `Masquer ${element.name}` : `Afficher ${element.name}`}
                  data-tip={element.visible ? 'Masquer partout' : 'Afficher'}
                  onClick={() => onPatch(element.id, { visible: !element.visible })}
                >
                  {element.visible ? <Eye className="rg-icon-sm" /> : <EyeOff className="rg-icon-sm" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </aside>
  )
}

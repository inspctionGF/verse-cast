import { useMemo, useState, type KeyboardEvent, type RefObject } from 'react'
import { BookOpen, CalendarDays, Search, X, Zap, type LucideIcon } from 'lucide-react'
import { suggestBooks, type ServiceAgendaSummary } from '@verse-cast/shared'

export interface OmniboxCommand {
  id: string
  label: string
  shortcut?: string
  run: () => void
}

interface OmniboxProps {
  value: string
  error: string | null
  loading: boolean
  inputRef: RefObject<HTMLInputElement | null>
  commands: OmniboxCommand[]
  agendas: ServiceAgendaSummary[]
  onChange: (value: string) => void
  onSubmit: () => void
  onQueue: () => void
  onLoadAgenda: (id: string) => void
}

interface OmniboxItem {
  id: string
  group: string
  label: string
  hint?: string
  icon: LucideIcon
  run: () => void
}

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()

const matchesWords = (label: string, query: string) =>
  normalize(label)
    .split(/[\s']+/)
    .some((_, index, words) => words.slice(index).join(' ').startsWith(query))

export function Omnibox({
  value,
  error,
  loading,
  inputRef,
  commands,
  agendas,
  onChange,
  onSubmit,
  onQueue,
  onLoadAgenda,
}: OmniboxProps) {
  const [open, setOpen] = useState(false)
  const [moved, setMoved] = useState<number | null>(null)

  const commandMode = value.startsWith('>')
  const query = normalize(commandMode ? value.slice(1) : value)

  const items = useMemo<OmniboxItem[]>(() => {
    const matching = commands.filter((command) => (commandMode && !query) || matchesWords(command.label, query))
    const commandItems = matching.map((command) => ({
      id: `command-${command.id}`,
      group: 'Commandes',
      label: command.label,
      hint: command.shortcut,
      icon: Zap,
      run: () => {
        onChange('')
        command.run()
      },
    }))
    if (commandMode) return commandItems
    if (query.length < 2) return []

    const books = /\d\s*$/.test(query)
      ? []
      : suggestBooks(query, 5).map((book) => ({
          id: `book-${book.order}`,
          group: 'Livres',
          label: book.nameFr,
          hint: `${book.chapterCount} chap.`,
          icon: BookOpen,
          run: () => onChange(`${book.nameFr} `),
        }))
    const agendaItems = agendas
      .filter((agenda) => agenda.itemCount > 0 && matchesWords(agenda.name, query))
      .slice(0, 4)
      .map((agenda) => ({
        id: `agenda-${agenda.id}`,
        group: 'Agendas',
        label: agenda.name,
        hint: 'Charger',
        icon: CalendarDays,
        run: () => {
          onChange('')
          onLoadAgenda(agenda.id)
        },
      }))
    return [...books, ...agendaItems, ...commandItems.slice(0, 5)]
  }, [query, commandMode, commands, agendas, onChange, onLoadAgenda])

  // Un nom de livre déjà complété (« Jean ») n'a plus rien à proposer.
  const complete = items.length === 1 && normalize(items[0]!.label) === query
  const visible = open && items.length > 0 && !complete
  // Une commande ne s'exécute jamais par défaut pendant une recherche de mot-clé.
  const defaultIndex = commandMode || items[0]?.group === 'Livres' ? 0 : -1
  const activeIndex = Math.min(moved ?? defaultIndex, items.length - 1)

  function handleChange(next: string) {
    setMoved(null)
    setOpen(true)
    onChange(next)
  }

  function run(item: OmniboxItem) {
    item.run()
    setMoved(null)
    setOpen(item.group === 'Livres')
    if (item.group === 'Livres') inputRef.current?.focus()
    else inputRef.current?.blur()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const active = visible ? items[activeIndex] : undefined
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!visible) return
      const delta = event.key === 'ArrowDown' ? 1 : -1
      setMoved((activeIndex + delta + items.length) % items.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (event.repeat) return
      if (event.shiftKey) onQueue()
      else if (active) run(active)
      else {
        setOpen(false)
        onSubmit()
      }
    } else if (event.key === 'Tab' && !event.shiftKey && active?.group === 'Livres') {
      event.preventDefault()
      run(active)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      if (visible) setOpen(false)
      else if (value) onChange('')
      else event.currentTarget.blur()
    }
  }

  return (
    <div className="rg-omnibox">
      <div className="rg-omnibox-field" data-error={error ? true : undefined}>
        <Search className={`rg-icon${loading ? ' rg-pulse' : ''}`} aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          value={value}
          placeholder="Jean 3:16, un mot, ou > pour une commande"
          aria-label="Rechercher une référence, un mot ou une commande"
          aria-expanded={visible}
          aria-controls="rg-omnibox-list"
          aria-activedescendant={visible && activeIndex >= 0 ? items[activeIndex]!.id : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'rg-omnibox-error' : undefined}
          onChange={(event) => handleChange(event.target.value)}
          onFocus={(event) => {
            setOpen(true)
            event.currentTarget.select()
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
        />
        {value ? (
          <button
            type="button"
            className="rg-btn rg-btn-icon rg-btn-quiet"
            aria-label="Effacer la recherche"
            onClick={() => {
              onChange('')
              inputRef.current?.focus()
            }}
          >
            <X className="rg-icon-sm" />
          </button>
        ) : (
          <kbd>Ctrl+K</kbd>
        )}
      </div>

      {visible ? (
        <ul id="rg-omnibox-list" className="rg-menu rg-omnibox-list" role="listbox" aria-label="Suggestions">
          {items.map((item, index) => {
            const Icon = item.icon
            return (
              <li key={item.id} role="presentation">
                {items[index - 1]?.group !== item.group ? <p className="rg-label">{item.group}</p> : null}
                <div
                  id={item.id}
                  role="option"
                  aria-selected={index === activeIndex}
                  className="rg-menu-item"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => run(item)}
                >
                  <Icon className="rg-icon" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.hint ? <kbd>{item.hint}</kbd> : null}
                </div>
              </li>
            )
          })}
        </ul>
      ) : error ? (
        <p id="rg-omnibox-error" className="rg-omnibox-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

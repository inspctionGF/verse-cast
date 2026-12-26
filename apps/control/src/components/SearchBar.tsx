import { Search, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { suggestBooks } from '@verse-cast/shared'
import type { BookTreeItem } from '@verse-cast/shared'

interface SearchBarProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  suggestions: BookTreeItem[]
  onSelectSuggestion: (book: BookTreeItem) => void
  inputRef?: React.RefObject<HTMLInputElement | null>
  error?: string | null
}

export function SearchBar({
  value,
  onChange,
  onSubmit,
  suggestions,
  onSelectSuggestion,
  inputRef,
  error,
}: SearchBarProps) {
  const localRef = useRef<HTMLInputElement>(null)
  const ref = inputRef ?? localRef
  const bookSuggestions = value.length >= 1 ? suggestBooks(value, 6) : []
  const hasValue = value.length > 0

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        ref.current?.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [ref])

  function handleClear(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    onChange('')
    requestAnimationFrame(() => {
      ref.current?.focus({ preventScroll: true })
    })
  }

  return (
    <div className="vc-search-inline">
      <div className="vc-search-field-wrap">
        <div className="vc-search-field">
          <Search className="vc-search-field-icon" strokeWidth={2} aria-hidden="true" />
          <input
            ref={ref}
            type="text"
            role="searchbox"
            autoComplete="off"
            spellCheck={false}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                onSubmit()
              }
            }}
            placeholder="Référence ou mot-clé…"
            aria-label="Rechercher un verset ou une référence"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'vc-search-error' : undefined}
            className={`vc-input vc-input-search${hasValue ? ' vc-input-search-has-value' : ''}`}
          />
          {hasValue ? (
            <button
              type="button"
              className="vc-search-field-clear"
              onMouseDown={handleClear}
              aria-label="Effacer la recherche"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            </button>
          ) : (
            <kbd className="vc-search-field-hint hidden sm:inline">Ctrl+K</kbd>
          )}
        </div>

        {bookSuggestions.length > 0 && value.length >= 1 && !value.includes(':') && (
          <ul className="vc-search-suggestions vc-scroll">
            {bookSuggestions.map((book) => (
              <li key={book.order}>
                <button
                  type="button"
                  onClick={() =>
                    onSelectSuggestion(
                      suggestions.find((b) => b.order === book.order) ?? {
                        id: 0,
                        order: book.order,
                        nameFr: book.nameFr,
                        nameEn: book.nameEn,
                        nameHt: book.nameHt,
                        abbrFr: book.abbrFr,
                        abbrEn: book.abbrEn,
                        abbrHt: book.abbrHt,
                        chapterCount: book.chapterCount,
                      },
                    )
                  }
                  className="vc-search-suggestion-item"
                >
                  <span>{book.nameFr}</span>
                  <span className="vc-ref">{book.abbrFr}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error ? (
        <p id="vc-search-error" className="vc-search-error" role="alert" data-tip={error}>
          {error}
        </p>
      ) : null}
    </div>
  )
}

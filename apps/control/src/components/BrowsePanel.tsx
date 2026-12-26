import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Grid3x3,
  List,
  ListPlus,
  Search,
} from 'lucide-react'
import type { BookTreeItem, VerseResult } from '@verse-cast/shared'
import { CollapsiblePane } from './CollapsiblePane'
import { Tooltip } from './Tooltip'
import { useShakeClass } from '../hooks/useShakeClass'

interface BrowsePanelProps {
  books: BookTreeItem[]
  selectedBook: BookTreeItem | null
  selectedChapter: number | null
  chapterVerses: VerseResult[]
  activeVerseRef: string | null
  onSelectBook: (book: BookTreeItem) => void
  onSelectChapter: (chapter: number) => void
  onSelectVerse: (verse: VerseResult) => void
  onQueueVerse: (verse: VerseResult) => void
  busy?: boolean
  queueDuplicateShake?: { source: string; token: number } | null
  onBack: () => void
  onNavigateBooks: () => void
  onNavigateBook: () => void
}

type TestamentFilter = 'all' | 'ot' | 'nt'
type NavStep = 'books' | 'chapters' | 'verses'
type VerseView = 'grid' | 'list'
type NavDensity = 'compact' | 'comfortable'

function filterBooks(books: BookTreeItem[], testament: TestamentFilter): BookTreeItem[] {
  if (testament === 'ot') return books.filter((book) => book.order <= 39)
  if (testament === 'nt') return books.filter((book) => book.order >= 40)
  return books
}

function matchesBookQuery(book: BookTreeItem, query: string): boolean {
  const normalized = query.trim().toLowerCase()
  if (!normalized) return true
  return [book.nameFr, book.abbrFr, book.nameEn, book.abbrEn].some((value) =>
    value.toLowerCase().includes(normalized),
  )
}

function isActiveVerse(verse: VerseResult, activeVerseRef: string | null): boolean {
  if (!activeVerseRef) return false
  return verse.reference.toLowerCase() === activeVerseRef.toLowerCase()
}

function BrowseVerseQueueButton({
  reference,
  busy,
  shakeToken,
  onQueue,
}: {
  reference: string
  busy: boolean
  shakeToken?: number
  onQueue: () => void
}) {
  const queueShakeClass = useShakeClass(shakeToken)

  return (
    <Tooltip label="Ajouter à la file">
      <button
        type="button"
        className={`vc-btn vc-btn-ghost vc-btn-icon vc-nav-verse-queue-btn vc-queue-add-btn ${queueShakeClass}`.trim()}
        disabled={busy}
        aria-label={`Ajouter ${reference} à la file`}
        onClick={(event) => {
          event.stopPropagation()
          onQueue()
        }}
      >
        <ListPlus className="h-3 w-3" strokeWidth={2} />
      </button>
    </Tooltip>
  )
}

function handleVerseQueueContextMenu(
  event: React.MouseEvent,
  onQueue: () => void,
) {
  event.preventDefault()
  event.stopPropagation()
  onQueue()
}

export function BrowsePanel({
  books,
  selectedBook,
  selectedChapter,
  chapterVerses,
  activeVerseRef,
  onSelectBook,
  onSelectChapter,
  onSelectVerse,
  onQueueVerse,
  busy = false,
  queueDuplicateShake = null,
  onBack,
  onNavigateBooks,
  onNavigateBook,
}: BrowsePanelProps) {
  const [testament, setTestament] = useState<TestamentFilter>('all')
  const [bookQuery, setBookQuery] = useState('')
  const [chapterJump, setChapterJump] = useState('')
  const [verseView, setVerseView] = useState<VerseView>('grid')
  const [density, setDensity] = useState<NavDensity>('comfortable')
  const [step, setStep] = useState<NavStep>('books')

  useEffect(() => {
    if (!selectedBook) setStep('books')
    else if (!selectedChapter) setStep('chapters')
    else setStep('verses')
  }, [selectedBook, selectedChapter])

  const filteredBooks = useMemo(() => {
    return filterBooks(books, testament).filter((book) => matchesBookQuery(book, bookQuery))
  }, [books, testament, bookQuery])

  function handleSelectBook(book: BookTreeItem) {
    onSelectBook(book)
    setStep('chapters')
    setChapterJump('')
  }

  function handleSelectChapter(chapter: number) {
    onSelectChapter(chapter)
    setStep('verses')
  }

  function handleBack() {
    if (step === 'verses') {
      onNavigateBook()
      setStep('chapters')
      return
    }
    if (step === 'chapters') {
      onNavigateBooks()
      setStep('books')
      return
    }
    onBack()
  }

  function handleChapterJumpSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!selectedBook) return
    const chapter = Number(chapterJump)
    if (!Number.isFinite(chapter) || chapter < 1 || chapter > selectedBook.chapterCount) return
    handleSelectChapter(chapter)
  }

  const showBack = step !== 'books' || Boolean(selectedBook)

  return (
    <CollapsiblePane id="panel-navigation" className="vc-collapsible-pane-fill">
      <CollapsiblePane.Header className="vc-panel-header vc-nav-panel-header">
        <div className="vc-nav-heading">
          {showBack ? (
            <button
              type="button"
              onClick={handleBack}
              className="vc-btn vc-btn-ghost vc-btn-icon vc-nav-back-btn"
              data-tip="Retour"
              aria-label="Retour"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2} />
            </button>
          ) : (
            <span className="vc-nav-heading-icon" aria-hidden="true">
              <BookOpen className="h-3.5 w-3.5" strokeWidth={2} />
            </span>
          )}
          <span className="vc-nav-heading-copy">
            <span className="vc-nav-kicker">Sélection biblique</span>
            <span className="vc-nav-title">Navigation</span>
          </span>
        </div>
        <div className="vc-nav-density">
          <button
            type="button"
            className={`vc-nav-density-btn${density === 'compact' ? ' vc-nav-density-btn-active' : ''}`}
            onClick={() => setDensity('compact')}
            aria-pressed={density === 'compact'}
          >
            Dense
          </button>
          <button
            type="button"
            className={`vc-nav-density-btn${density === 'comfortable' ? ' vc-nav-density-btn-active' : ''}`}
            onClick={() => setDensity('comfortable')}
            aria-pressed={density === 'comfortable'}
          >
            Aéré
          </button>
        </div>
      </CollapsiblePane.Header>

      <CollapsiblePane.Body className="vc-collapsible-pane-body-stack">
      <div className="vc-nav-tabs" role="tablist" aria-label="Étapes de navigation">
        <button
          type="button"
          role="tab"
          aria-selected={step === 'books'}
          className={`vc-nav-tab${step === 'books' ? ' vc-nav-tab-active' : ''}`}
          onClick={() => {
            onNavigateBooks()
            setStep('books')
          }}
        >
          <span className="vc-nav-tab-label">Livres</span>
          <span className="vc-nav-tab-meta">{filteredBooks.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={step === 'chapters'}
          disabled={!selectedBook}
          className={`vc-nav-tab${step === 'chapters' ? ' vc-nav-tab-active' : ''}`}
          onClick={() => {
            if (!selectedBook) return
            onNavigateBook()
            setStep('chapters')
          }}
        >
          <span className="vc-nav-tab-label">{selectedBook ? selectedBook.abbrFr : 'Chapitres'}</span>
          <span className="vc-nav-tab-meta">
            {selectedBook ? `${selectedBook.chapterCount} ch.` : 'Livre'}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={step === 'verses'}
          disabled={!selectedBook || !selectedChapter}
          className={`vc-nav-tab${step === 'verses' ? ' vc-nav-tab-active' : ''}`}
          onClick={() => {
            if (!selectedChapter) return
            setStep('verses')
          }}
        >
          <span className="vc-nav-tab-label">{selectedChapter ? `Chap. ${selectedChapter}` : 'Versets'}</span>
          <span className="vc-nav-tab-meta">
            {selectedChapter ? `${chapterVerses.length} vers.` : 'Chapitre'}
          </span>
        </button>
      </div>

      <div className={`vc-panel-body vc-scroll vc-nav-body vc-nav-body-${density}`}>
        {step === 'books' && (
          <div className="vc-nav-step">
            <div className="vc-nav-toolbar vc-nav-toolbar-card">
              <div className="vc-nav-search">
                <Search className="vc-nav-search-icon" strokeWidth={2} aria-hidden="true" />
                <input
                  type="search"
                  value={bookQuery}
                  onChange={(event) => setBookQuery(event.target.value)}
                  placeholder="Filtrer un livre…"
                  className="vc-input vc-nav-search-input"
                  aria-label="Filtrer les livres"
                />
              </div>
              <div className="vc-nav-chip-row vc-nav-chip-row-inline">
                {([
                  ['all', 'Tous'],
                  ['ot', 'Ancien'],
                  ['nt', 'Nouveau'],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTestament(value)}
                    className={`vc-chip vc-nav-filter-chip ${testament === value ? 'vc-chip-active' : ''}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredBooks.length === 0 && books.length > 0 && (
              <p className="vc-nav-hint">Aucun livre ne correspond au filtre.</p>
            )}

            <div className={`vc-nav-grid vc-nav-grid-books vc-nav-grid-${density}`}>
              {filteredBooks.map((book) => (
                <button
                  key={book.id}
                  type="button"
                  data-tip={book.nameFr}
                  onClick={() => handleSelectBook(book)}
                  className={`vc-nav-cell${selectedBook?.id === book.id ? ' vc-nav-cell-active' : ''}`}
                >
                  <span className="vc-nav-cell-abbr">{book.abbrFr}</span>
                  <span className="vc-nav-cell-sub">{book.nameFr}</span>
                </button>
              ))}
            </div>

            {books.length === 0 && (
              <div className="vc-nav-empty">
                <BookMarked className="h-4 w-4 shrink-0 text-[var(--vc-text-faint)]" strokeWidth={2} />
                <p>Aucun livre chargé. Vérifiez la connexion au serveur.</p>
              </div>
            )}
          </div>
        )}

        {step === 'chapters' && selectedBook && (
          <div className="vc-nav-step">
            <div className="vc-nav-context-card">
              <div>
                <p className="vc-nav-context">
                  {selectedBook.nameFr}
                  <span className="vc-nav-context-meta">{selectedBook.chapterCount} chapitres</span>
                </p>
                <p className="vc-nav-hint">Choisissez un chapitre ou ouvrez-le directement.</p>
              </div>

              <form className="vc-nav-jump" onSubmit={handleChapterJumpSubmit}>
                <label className="vc-nav-jump-label" htmlFor="chapter-jump">
                  <span>Aller au chapitre</span>
                  <span className="vc-nav-jump-range">1 à {selectedBook.chapterCount}</span>
                </label>
                <div className="vc-nav-jump-row">
                  <input
                    id="chapter-jump"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={selectedBook.chapterCount}
                    value={chapterJump}
                    onChange={(event) => setChapterJump(event.target.value)}
                    className="vc-input vc-nav-jump-input"
                  />
                  <button type="submit" className="vc-btn vc-btn-secondary text-xs">
                    Ouvrir
                  </button>
                </div>
              </form>
            </div>

            <div className={`vc-nav-grid vc-nav-grid-chapters vc-nav-grid-${density}`}>
              {Array.from({ length: selectedBook.chapterCount }, (_, index) => {
                const chapter = index + 1
                return (
                  <button
                    key={chapter}
                    type="button"
                    onClick={() => handleSelectChapter(chapter)}
                    className={`vc-nav-cell vc-nav-cell-num${
                      selectedChapter === chapter ? ' vc-nav-cell-active' : ''
                    }`}
                  >
                    {chapter}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {step === 'verses' && selectedBook && selectedChapter && (
          <div className="vc-nav-step">
            <div className="vc-nav-toolbar vc-nav-context-card vc-nav-context-card-verse">
              <div>
                <p className="vc-nav-context">
                  {selectedBook.nameFr}
                  <span className="vc-nav-context-meta">Chapitre {selectedChapter}</span>
                </p>
                <p className="vc-nav-hint">
                  {chapterVerses.length > 0
                    ? 'Prévisualisez un verset ou ajoutez-le à la file.'
                    : 'Chargement des versets.'}
                </p>
              </div>
              <div className="vc-nav-view-toggle">
                <button
                  type="button"
                  data-tip="Grille"
                  className={`vc-btn vc-btn-ghost vc-btn-icon${verseView === 'grid' ? ' vc-nav-view-active' : ''}`}
                  onClick={() => setVerseView('grid')}
                >
                  <Grid3x3 className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  data-tip="Liste"
                  className={`vc-btn vc-btn-ghost vc-btn-icon${verseView === 'list' ? ' vc-nav-view-active' : ''}`}
                  onClick={() => setVerseView('list')}
                >
                  <List className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              </div>
            </div>

            {chapterVerses.length === 0 && (
              <p className="vc-nav-hint">Chargement des versets…</p>
            )}

            {verseView === 'grid' ? (
              <div className={`vc-nav-grid vc-nav-grid-verses vc-nav-grid-${density}`}>
                {chapterVerses.map((verse) => {
                  const active = isActiveVerse(verse, activeVerseRef)
                  const queueShakeToken =
                    queueDuplicateShake?.source === verse.reference
                      ? queueDuplicateShake.token
                      : undefined

                  return (
                    <div
                      key={verse.id}
                      className={`vc-nav-verse-cell${active ? ' vc-nav-verse-cell-active' : ''}`}
                      onContextMenu={(event) =>
                        handleVerseQueueContextMenu(event, () => onQueueVerse(verse))
                      }
                    >
                      <button
                        type="button"
                        data-tip={verse.text}
                        onClick={() => onSelectVerse(verse)}
                        className={`vc-nav-cell vc-nav-cell-num${active ? ' vc-nav-cell-active' : ''}`}
                      >
                        {verse.verse}
                      </button>
                      <BrowseVerseQueueButton
                        reference={verse.reference}
                        busy={busy}
                        shakeToken={queueShakeToken}
                        onQueue={() => onQueueVerse(verse)}
                      />
                    </div>
                  )
                })}
              </div>
            ) : (
              <ul className="vc-nav-verse-list">
                {chapterVerses.map((verse) => {
                  const active = isActiveVerse(verse, activeVerseRef)
                  const queueShakeToken =
                    queueDuplicateShake?.source === verse.reference
                      ? queueDuplicateShake.token
                      : undefined

                  return (
                    <li
                      key={verse.id}
                      className={`vc-nav-verse-list-item${active ? ' vc-nav-verse-list-item-active' : ''}`}
                      onContextMenu={(event) =>
                        handleVerseQueueContextMenu(event, () => onQueueVerse(verse))
                      }
                    >
                      <button
                        type="button"
                        onClick={() => onSelectVerse(verse)}
                        className={`vc-nav-verse-row${active ? ' vc-nav-verse-row-active' : ''}`}
                      >
                        <span className="vc-nav-verse-num">{verse.verse}</span>
                        <span className="vc-nav-verse-text">{verse.text}</span>
                      </button>
                      <BrowseVerseQueueButton
                        reference={verse.reference}
                        busy={busy}
                        shakeToken={queueShakeToken}
                        onQueue={() => onQueueVerse(verse)}
                      />
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </div>
      </CollapsiblePane.Body>
    </CollapsiblePane>
  )
}

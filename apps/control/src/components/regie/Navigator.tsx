import { useMemo, useState, type ReactNode } from 'react'
import { BookOpen, CalendarDays, ChevronRight, History, Music, Search } from 'lucide-react'
import type { BookTreeItem, HistoryEntry } from '@verse-cast/shared'
import { formatRelativeTime } from '../../lib/companion-verse-utils'

export type NavigatorTab = 'library' | 'songs' | 'agendas' | 'history'

interface NavigatorProps {
  tab: NavigatorTab
  onTabChange: (tab: NavigatorTab) => void
  books: BookTreeItem[]
  openBook: number | null
  openChapter: number | null
  onOpenChapter: (book: BookTreeItem, chapter: number) => void
  history: HistoryEntry[]
  onSelectHistory: (entry: HistoryEntry) => void
  songs: ReactNode
  agendas: ReactNode
}

const TABS = [
  { id: 'library', label: 'Bible', icon: BookOpen },
  { id: 'songs', label: 'Chants', icon: Music },
  { id: 'agendas', label: 'Agendas', icon: CalendarDays },
  { id: 'history', label: 'Historique', icon: History },
] as const

const TESTAMENTS = [
  { id: 'all', label: 'Tous', test: () => true },
  { id: 'ot', label: 'Ancien', test: (order: number) => order <= 39 },
  { id: 'nt', label: 'Nouveau', test: (order: number) => order >= 40 },
] as const

const fold = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

function Library({
  books,
  openBook,
  openChapter,
  onOpenChapter,
}: Pick<NavigatorProps, 'books' | 'openBook' | 'openChapter' | 'onOpenChapter'>) {
  const [filter, setFilter] = useState('')
  const [testament, setTestament] = useState<(typeof TESTAMENTS)[number]['id']>('all')
  const [expanded, setExpanded] = useState<number | null>(openBook)
  const [followed, setFollowed] = useState(openBook)

  // Le livre ouvert depuis la recherche se déplie aussi dans la liste.
  if (followed !== openBook) {
    setFollowed(openBook)
    setExpanded(openBook)
  }

  const visible = useMemo(() => {
    const query = fold(filter.trim())
    const inTestament = TESTAMENTS.find((item) => item.id === testament)!.test
    return books.filter(
      (book) =>
        inTestament(book.order) &&
        [book.nameFr, book.abbrFr, book.nameEn, book.nameHt].some((name) => fold(name).includes(query)),
    )
  }, [books, filter, testament])

  return (
    <>
      <div className="rg-nav-tools">
        <div className="rg-field">
          <Search className="rg-icon-sm" aria-hidden="true" />
          <input
            type="search"
            value={filter}
            placeholder="Filtrer les livres"
            aria-label="Filtrer les livres"
            onChange={(event) => setFilter(event.target.value)}
          />
        </div>
        <div className="rg-segment rg-segment-sm" role="group" aria-label="Testament">
          {TESTAMENTS.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={testament === id} onClick={() => setTestament(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {visible.length === 0 ? (
        <p className="rg-empty">
          {books.length === 0 ? 'Aucun livre chargé. Vérifiez la connexion au serveur.' : 'Aucun livre ne correspond.'}
        </p>
      ) : (
        <ul className="rg-books vc-scroll">
          {visible.map((book) => {
            const open = expanded === book.order
            return (
              <li key={book.id}>
                <button
                  type="button"
                  className="rg-row"
                  aria-expanded={open}
                  data-current={openBook === book.order || undefined}
                  onClick={() => setExpanded(open ? null : book.order)}
                >
                  <ChevronRight className="rg-icon-sm rg-chevron" aria-hidden="true" />
                  <span className="rg-row-title">{book.nameFr}</span>
                  <span className="rg-row-meta">{book.chapterCount}</span>
                </button>
                {open ? (
                  <div className="rg-chapters" role="group" aria-label={`Chapitres de ${book.nameFr}`}>
                    {Array.from({ length: book.chapterCount }, (_, index) => index + 1).map((chapter) => (
                      <button
                        key={chapter}
                        type="button"
                        aria-label={`${book.nameFr} ${chapter}`}
                        aria-pressed={openBook === book.order && openChapter === chapter}
                        onClick={() => onOpenChapter(book, chapter)}
                      >
                        {chapter}
                      </button>
                    ))}
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

export function Navigator({ tab, onTabChange, history, onSelectHistory, songs, agendas, ...library }: NavigatorProps) {
  return (
    <div className="rg-panel">
      <div className="rg-tabs" role="tablist" aria-label="Navigateur">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => onTabChange(id)}>
            <Icon className="rg-icon-sm" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="rg-nav-body" role="tabpanel" hidden={tab !== 'library'}>
        <Library {...library} />
      </div>
      <div className="rg-nav-body" role="tabpanel" hidden={tab !== 'songs'}>
        {songs}
      </div>
      <div className="rg-nav-body rg-agendas vc-scroll" role="tabpanel" hidden={tab !== 'agendas'}>
        {agendas}
      </div>
      <div className="rg-nav-body" role="tabpanel" hidden={tab !== 'history'}>
        {history.length === 0 ? (
          <p className="rg-empty">Les versets et chants envoyés au programme apparaîtront ici.</p>
        ) : (
          <ul className="rg-books vc-scroll">
            {history.map((entry) => (
              <li key={entry.id}>
                <button type="button" className="rg-row rg-row-tall" title={entry.text} onClick={() => onSelectHistory(entry)}>
                  <span className="rg-row-title rg-ref">{entry.reference}</span>
                  <span className="rg-row-meta">{entry.song ? 'Chant' : entry.translation}</span>
                  <span className="rg-row-sub">{formatRelativeTime(entry.displayedAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

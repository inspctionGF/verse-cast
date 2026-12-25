import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Search } from 'lucide-react'
import { formatReference, getBookByOrder, parseReference, type BookTreeItem, type SearchResult, type VerseResult } from '@verse-cast/shared'
import { VERSES_PER_SCREEN } from '../../hooks/useDeckSettings'
import { fetchBooks, fetchChapter, searchVersesAll } from '../../lib/api'
import { searchCompanionVerses } from '../../lib/companion-api'
import { parseQuery } from '../../lib/verse-utils'
import { Combobox } from '../Combobox'
import { CompanionLanguages, type Languages } from './CompanionLanguages'
import { CompanionRow } from './CompanionRow'

const SEARCH_DELAY_MS = 280
const SCREEN_OPTIONS = VERSES_PER_SCREEN.map((count) => ({
  value: String(count),
  label: count === 0 ? 'Tout ensemble' : `${count} par écran`,
}))

interface Place {
  book: number
  chapter: number
  /** Verset demandé par la recherche : la liste s'ouvre dessus. */
  verse?: number
}

interface CompanionBibleProps {
  token: string
  languages: Languages
  onLanguagesChange: (languages: Languages) => void
  versesPerScreen: number
  onVersesPerScreenChange: (count: number) => void
  disabled: boolean
  previewReference?: string
  liveReference?: string
  /** Une référence par écran : un passage long en compte plusieurs. */
  onPick: (references: string[], translation?: string) => void
  onQueue: (references: string[], translation?: string) => void
}

function covers(reference: string | undefined, { book, chapter }: Place, verse: number): boolean {
  const range = reference ? parseReference(reference) : null
  return range?.bookOrder === book && range.chapter === chapter && verse >= range.verseStart && verse <= range.verseEnd
}

/** Découpe un passage en écrans ; 0 le garde entier. */
function screensOf({ book, chapter }: Place, start: number, end: number, perScreen: number): string[] {
  const canonical = getBookByOrder(book)
  if (!canonical) return []
  const size = perScreen || end - start + 1
  return Array.from({ length: Math.ceil((end - start + 1) / size) }, (_, index) => {
    const first = start + index * size
    return formatReference(canonical, chapter, first, Math.min(end, first + size - 1))
  })
}

function Chapter({ place, onBack, ...props }: CompanionBibleProps & { place: Place; onBack: () => void }) {
  const { languages, disabled, versesPerScreen } = props
  const [verses, setVerses] = useState<VerseResult[] | null>(null)
  const [failed, setFailed] = useState(false)
  /** Choix d'un passage : `true` attend le premier verset, un nombre attend le dernier. */
  const [range, setRange] = useState<true | number | null>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const { book, chapter, verse: target } = place

  useEffect(() => {
    let cancelled = false
    setFailed(false)
    fetchChapter(languages.translation, book, chapter)
      .then((found) => {
        if (!cancelled) setVerses(found)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [languages.translation, book, chapter])

  const loaded = verses !== null
  useEffect(() => {
    if (loaded && target) listRef.current?.children[target - 1]?.scrollIntoView({ block: 'center' })
  }, [loaded, target])

  function pick(verse: number) {
    if (range === true) {
      setRange(verse)
      return
    }
    const other = range ?? verse
    setRange(null)
    props.onPick(screensOf(place, Math.min(other, verse), Math.max(other, verse), versesPerScreen))
  }

  return (
    <section>
      <div className="cp-crumb">
        <button type="button" aria-label="Retour aux chapitres" onClick={onBack}>
          <ArrowLeft className="rg-icon-lg" />
        </button>
        <h2>
          {getBookByOrder(book)?.nameFr} {chapter}
        </h2>
        <button type="button" className="cp-chip" aria-pressed={range !== null} onClick={() => setRange(range === null ? true : null)}>
          Passage
        </button>
      </div>
      {range !== null ? (
        <div className="cp-languages cp-inset">
          <span role="status">{range === true ? 'Touchez le premier verset' : `À partir du verset ${range}. Touchez le dernier`}</span>
          <Combobox
            value={String(versesPerScreen)}
            options={SCREEN_OPTIONS}
            ariaLabel="Versets par écran"
            onChange={(value) => props.onVersesPerScreenChange(Number(value))}
          />
        </div>
      ) : null}
      {failed ? <p className="cp-empty">Ce chapitre ne s’ouvre pas en {languages.translation}.</p> : null}
      <ul ref={listRef}>
        {verses?.map((verse) => (
          <CompanionRow
            key={verse.id}
            mark={verse.verse}
            text={verse.text}
            state={covers(props.liveReference, place, verse.verse) ? 'program' : covers(props.previewReference, place, verse.verse) || range === verse.verse ? 'preview' : undefined}
            disabled={disabled}
            onPick={() => pick(verse.verse)}
            onQueue={() => props.onQueue([verse.reference])}
          />
        ))}
      </ul>
    </section>
  )
}

/** Toute la Bible : chercher, ou ouvrir un livre, un chapitre, puis toucher un verset. */
export function CompanionBible(props: CompanionBibleProps) {
  const { token, languages, disabled } = props
  const { translation } = languages
  const [query, setQuery] = useState('')
  const [books, setBooks] = useState<BookTreeItem[]>([])
  const [book, setBook] = useState<number | null>(null)
  const [place, setPlace] = useState<Place | null>(null)
  const [found, setFound] = useState<{ key: string; verses: SearchResult[] } | null>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const intent = useMemo(() => parseQuery(query), [query])
  const text = intent?.kind === 'text' ? intent.text : null
  const searchKey = `${translation}:${text}`

  useEffect(() => {
    fetchBooks(translation).then(setBooks).catch(console.error)
  }, [translation])

  useEffect(() => {
    if (!text) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      // Rien dans cette version : le mot est peut-être d'une autre langue.
      searchCompanionVerses(token, text, translation)
        .then((verses) => (verses.length > 0 ? verses : searchVersesAll(text)))
        .catch(() => [])
        .then((verses) => {
          if (!cancelled) setFound({ key: `${translation}:${text}`, verses })
        })
    }, SEARCH_DELAY_MS)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [token, text, translation])

  // Chaque niveau s'ouvre en haut ; le chapitre descend ensuite de lui-même au verset demandé.
  useEffect(() => {
    topRef.current?.parentElement?.scrollTo(0, 0)
  }, [book, place, text])

  function open(next: Place) {
    setBook(next.book)
    setPlace(next)
    setQuery('')
  }

  const elsewhere = found?.key === searchKey && found.verses.some((verse) => verse.translationCode !== translation)
  const target = intent && intent.kind !== 'text' ? intent.target : null
  const targetBook = target && getBookByOrder(target.bookOrder)
  const matching = text ? books.filter((item) => [item.nameFr, item.abbrFr].some((name) => name.toLowerCase().startsWith(text.toLowerCase()))) : books
  const opened = books.find((item) => item.order === book)

  const bookButtons = (list: BookTreeItem[]) => (
    <div className="cp-books">
      {list.map((item) => (
        <button
          key={item.order}
          type="button"
          onClick={() => {
            setBook(item.order)
            setPlace(null)
            setQuery('')
          }}
        >
          {item.nameFr}
        </button>
      ))}
    </div>
  )

  return (
    <>
      <div ref={topRef} className="cp-search">
        <label>
          <Search className="rg-icon" aria-hidden="true" />
          <input type="search" value={query} placeholder="Jean 3 16, ou un mot" aria-label="Chercher dans la Bible" onChange={(event) => setQuery(event.target.value)} />
        </label>
        <CompanionLanguages value={languages} onChange={props.onLanguagesChange} />
      </div>

      {target && targetBook ? (
        <section>
          <h2>Référence</h2>
          <ul>
            {intent?.kind === 'reference' ? (
              <CompanionRow
                title={formatReference(targetBook, target.chapter, target.verseStart, target.verseEnd)}
                disabled={disabled}
                onPick={() => {
                  props.onPick(screensOf({ book: target.bookOrder, chapter: target.chapter }, target.verseStart, target.verseEnd, props.versesPerScreen))
                  open({ book: target.bookOrder, chapter: target.chapter, verse: target.verseStart })
                }}
                onQueue={() => props.onQueue(screensOf({ book: target.bookOrder, chapter: target.chapter }, target.verseStart, target.verseEnd, props.versesPerScreen))}
              />
            ) : null}
            <CompanionRow
              title={`Ouvrir ${targetBook.nameFr} ${target.chapter}`}
              disabled={false}
              onPick={() => open({ book: target.bookOrder, chapter: target.chapter, verse: intent?.kind === 'reference' ? target.verseStart : undefined })}
            />
          </ul>
        </section>
      ) : text ? (
        <section>
          {matching.length > 0 ? bookButtons(matching) : null}
          <h2>{elsewhere && found.verses.length > 0 ? `Rien en ${translation}. Dans les autres versions` : 'Versets'}</h2>
          {found?.key !== searchKey ? (
            <p className="cp-empty">Recherche…</p>
          ) : found.verses.length === 0 ? (
            <p className="cp-empty">
              Aucun verset pour « {text} », dans aucune version.
            </p>
          ) : (
            <ul>
              {found.verses.map((verse) => (
                <CompanionRow
                  key={verse.id}
                  title={elsewhere ? `${verse.reference}, ${verse.translationCode}` : verse.reference}
                  text={verse.text}
                  disabled={disabled}
                  onPick={() => props.onPick([verse.reference], verse.translationCode)}
                  onQueue={() => props.onQueue([verse.reference], verse.translationCode)}
                />
              ))}
            </ul>
          )}
        </section>
      ) : place ? (
        <Chapter key={`${place.book}:${place.chapter}`} {...props} place={place} onBack={() => setPlace(null)} />
      ) : opened ? (
        <section>
          <div className="cp-crumb">
            <button type="button" aria-label="Retour aux livres" onClick={() => setBook(null)}>
              <ArrowLeft className="rg-icon-lg" />
            </button>
            <h2>{opened.nameFr}</h2>
          </div>
          <div className="cp-chapters">
            {Array.from({ length: opened.chapterCount }, (_, index) => index + 1).map((chapter) => (
              <button key={chapter} type="button" aria-label={`Chapitre ${chapter}`} onClick={() => open({ book: opened.order, chapter })}>
                {chapter}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section>
          <h2>Ancien Testament</h2>
          {bookButtons(books.filter((item) => item.order <= 39))}
          <h2>Nouveau Testament</h2>
          {bookButtons(books.filter((item) => item.order > 39))}
        </section>
      )}
    </>
  )
}

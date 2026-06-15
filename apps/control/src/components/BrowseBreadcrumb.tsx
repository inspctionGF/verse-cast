import { ChevronRight } from 'lucide-react'
import type { BookTreeItem } from '@verse-cast/shared'

interface BrowseBreadcrumbProps {
  selectedBook: BookTreeItem | null
  selectedChapter: number | null
  onNavigateBooks: () => void
  onNavigateBook: () => void
}

export function BrowseBreadcrumb({
  selectedBook,
  selectedChapter,
  onNavigateBooks,
  onNavigateBook,
}: BrowseBreadcrumbProps) {
  return (
    <nav className="vc-breadcrumb" aria-label="Fil d'Ariane">
      <button type="button" className="vc-breadcrumb-link" onClick={onNavigateBooks}>
        Livres
      </button>
      {selectedBook && (
        <>
          <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
          {selectedChapter ? (
            <button type="button" className="vc-breadcrumb-link" onClick={onNavigateBook}>
              {selectedBook.nameFr}
            </button>
          ) : (
            <span>{selectedBook.nameFr}</span>
          )}
        </>
      )}
      {selectedBook && selectedChapter && (
        <>
          <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Ch. {selectedChapter}</span>
        </>
      )}
    </nav>
  )
}

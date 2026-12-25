import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Save, Trash2, X } from 'lucide-react'
import {
  buildSongSlides,
  DEFAULT_LINES_PER_SLIDE,
  findUnknownSections,
  MAX_LINES_PER_SLIDE,
  parseArrangement,
  type Song,
  type SongInput,
} from '@verse-cast/shared'

interface SongEditorProps {
  song: Song | null
  onSave: (id: string | null, input: SongInput) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onClose: () => void
}

const LYRICS_PLACEHOLDER = `[Couplet 1]
Première ligne en français
> Premye liy an kreyòl

[Refrain]
…`

export function SongEditor({ song, onSave, onDelete, onClose }: SongEditorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState(song?.title ?? '')
  const [author, setAuthor] = useState(song?.author ?? '')
  const [copyright, setCopyright] = useState(song?.copyright ?? '')
  const [ccli, setCcli] = useState(song?.ccli ?? '')
  const [lyrics, setLyrics] = useState(song?.lyrics ?? '')
  const [order, setOrder] = useState(song?.arrangement.join(', ') ?? '')
  const [linesPerSlide, setLinesPerSlide] = useState(song?.linesPerSlide ?? DEFAULT_LINES_PER_SLIDE)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const input = useMemo<SongInput>(
    () => ({ title, author, copyright, ccli, lyrics, arrangement: parseArrangement(order), linesPerSlide }),
    [title, author, copyright, ccli, lyrics, order, linesPerSlide],
  )
  const [initial] = useState(() => JSON.stringify(input))
  const slides = useMemo(() => buildSongSlides(input), [input])
  const unknown = useMemo(() => findUnknownSections(input), [input])

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  function requestClose() {
    const dirty = JSON.stringify(input) !== initial
    if (!saving && (!dirty || window.confirm('Fermer sans enregistrer les modifications ?'))) onClose()
  }

  async function attempt(action: () => Promise<void>) {
    setSaving(true)
    setError(null)
    try {
      await action()
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Enregistrement impossible.')
      setSaving(false)
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void attempt(() => onSave(song?.id ?? null, input))
  }

  return (
    <dialog
      ref={dialogRef}
      className="rg-dialog rg-song-dialog"
      aria-labelledby="rg-song-title"
      onCancel={(event) => {
        event.preventDefault()
        requestClose()
      }}
    >
      <form className="rg-dialog-body rg-song-form" onSubmit={handleSubmit}>
        <header>
          <h2 id="rg-song-title">{song ? 'Modifier le chant' : 'Nouveau chant'}</h2>
          <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={requestClose}>
            <X className="rg-icon" />
          </button>
        </header>

        <div className="rg-song-columns">
          <div className="rg-song-fields">
            <label>
              <span>Titre</span>
              <input value={title} maxLength={200} required autoFocus onChange={(event) => setTitle(event.target.value)} />
            </label>
            <label className="rg-song-lyrics">
              <span>Paroles</span>
              <textarea
                value={lyrics}
                placeholder={LYRICS_PLACEHOLDER}
                spellCheck={false}
                required
                aria-describedby="rg-song-help"
                onChange={(event) => setLyrics(event.target.value)}
              />
            </label>
            <p id="rg-song-help" className="rg-song-help">
              Une ligne vide change de diapositive. <kbd>[Refrain]</kbd> nomme une section ; répété seul, il la rejoue.{' '}
              <kbd>&gt;</kbd> ajoute la traduction de la ligne au-dessus.
            </p>
            <div className="rg-song-pair">
              <label>
                <span>Ordre de passage (facultatif)</span>
                <input
                  value={order}
                  placeholder="Couplet 1, Refrain, Couplet 2, Refrain"
                  onChange={(event) => setOrder(event.target.value)}
                />
              </label>
              <label>
                <span>Lignes par diapositive</span>
                <input
                  type="number"
                  min={0}
                  max={MAX_LINES_PER_SLIDE}
                  value={linesPerSlide}
                  title="0 : ne jamais découper"
                  onChange={(event) =>
                    setLinesPerSlide(Math.min(MAX_LINES_PER_SLIDE, Math.max(0, Math.trunc(Number(event.target.value)))))
                  }
                />
              </label>
            </div>
            {unknown.length > 0 ? (
              <p className="rg-error-text">Section absente des paroles : {unknown.join(', ')}.</p>
            ) : null}
            <div className="rg-song-trio">
              <label>
                <span>Auteur</span>
                <input value={author} maxLength={300} onChange={(event) => setAuthor(event.target.value)} />
              </label>
              <label>
                <span>Droits d&apos;auteur</span>
                <input value={copyright} maxLength={500} onChange={(event) => setCopyright(event.target.value)} />
              </label>
              <label>
                <span>Numéro CCLI</span>
                <input value={ccli} maxLength={40} inputMode="numeric" onChange={(event) => setCcli(event.target.value)} />
              </label>
            </div>
          </div>

          <section className="rg-song-preview" aria-label="Diapositives obtenues">
            <h3 className="rg-label">Diapositives · {slides.length}</h3>
            <ol className="vc-scroll">
              {slides.map((slide, index) => (
                <li key={index}>
                  <span className="rg-label">{slide.label}</span>
                  <p>{slide.text}</p>
                  {slide.translation ? <p className="rg-song-translation">{slide.translation}</p> : null}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <footer>
          {song ? (
            <button
              type="button"
              className="rg-btn rg-btn-quiet"
              disabled={saving}
              onClick={() => {
                if (window.confirm(`Supprimer « ${song.title} » de la bibliothèque ?`)) {
                  void attempt(() => onDelete(song.id))
                }
              }}
            >
              <Trash2 className="rg-icon-sm" aria-hidden="true" />
              Supprimer
            </button>
          ) : null}
          <span className="rg-spacer" />
          {error ? (
            <p className="rg-error-text" role="alert">
              {error}
            </p>
          ) : null}
          <button type="button" className="rg-btn rg-btn-quiet" disabled={saving} onClick={requestClose}>
            Annuler
          </button>
          <button type="submit" className="rg-btn" disabled={saving}>
            <Save className="rg-icon-sm" aria-hidden="true" />
            Enregistrer
          </button>
        </footer>
      </form>
    </dialog>
  )
}

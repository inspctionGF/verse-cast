import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ClipboardPaste, Languages, Plus, Redo2, Save, Trash2, Undo2, X } from 'lucide-react'
import { redo, redoDepth, undo, undoDepth } from '@tiptap/pm/history'
import {
  buildSongSlides,
  DEFAULT_APP_PREFERENCES,
  insertRows,
  outlineRows,
  parseSongFile,
  polishLyrics,
  readRows,
  reviewDraft,
  screenRows,
  sectionNames,
  tidyLyrics,
  typedHeading,
  writeRows,
  type DisplayState,
  type DraftRow,
  type Song,
  type Songbook,
  type SongInput,
  type SongOutput,
  type ThemeConfig,
  type VersePayload,
} from '@verse-cast/shared'
import { useAppPreferences } from '../../hooks/useAppPreferences'
import { useStableCallback } from '../../hooks/useStableCallback'
import { PreviewStage } from '../PreviewStage'
import { applyRows, openTranslation, setOrder } from './song-canvas/canvas-model'
import { SongCanvas, useSongCanvas } from './song-canvas/SongCanvas'
import { useDialogs } from '../dialogs/DialogsProvider'

interface SongEditorProps {
  song: Song | null
  /** Contenu de départ d'un nouveau chant. */
  initial?: SongInput
  /** Thème de la sortie suivie : l'aperçu montre l'image réelle. */
  theme: ThemeConfig
  /** Sorties en service, avec leur nombre de lignes. */
  outputs: SongOutput[]
  /** Sortie que montre l'aperçu. */
  followedId: string
  /** Recueils auxquels rattacher le chant. */
  recueils?: {
    songbooks: Songbook[]
    selected: string[]
    onToggle: (id: string) => void
  }
  onSave: (id: string | null, input: SongInput) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onClose: () => void
}

const DETAILS = [
  { key: 'author', label: 'Auteur', maxLength: 300 },
  { key: 'copyright', label: "Droits d'auteur", maxLength: 500 },
  { key: 'ccli', label: 'Numéro CCLI', maxLength: 40 },
] as const
/** Raccourcis de la régie qui masqueraient l'éditeur ou changeraient d'espace en pleine saisie. */
const REGIE_KEYS = 'kbi,12345'

const NEW_SONG: DraftRow[] = [{ kind: 'section', text: 'Couplet 1' }, { kind: 'line', text: '' }]

export function SongEditor({ song, initial, theme, outputs, followedId, recueils, onSave, onDelete, onClose }: SongEditorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const opened = song ?? initial ?? null
  const [initialRows] = useState(() => (opened ? readRows(opened) : NEW_SONG))
  const { editor, menuRef, rows, sections, order, caret } = useSongCanvas(initialRows, opened?.arrangement ?? [], outputs, (text) => insertLyrics(text))
  const [details, setDetails] = useState(() => ({
    title: opened?.title ?? '',
    author: opened?.author ?? '',
    copyright: opened?.copyright ?? '',
    ccli: opened?.ccli ?? '',
  }))
  const [saving, setSaving] = useState(false)
  const { confirm } = useDialogs()
  const paste = (useAppPreferences().preferences ?? DEFAULT_APP_PREFERENCES).paste
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)

  const input = useMemo<SongInput>(
    () => ({ ...details, lyrics: writeRows(rows), arrangement: order.filter((name) => name.trim()), linesPerSlide: 0 }),
    [details, rows, order],
  )
  const [original] = useState(() => JSON.stringify(input))
  const played = useMemo(() => buildSongSlides(input).length, [input])
  const problems = useMemo(() => reviewDraft(rows, order), [rows, order])
  const slides = sections.flatMap((section) => section.slides)
  // Entre deux diapositives, l'aperçu garde celle qu'on vient de quitter ; sur un titre, il montre la suivante.
  const selected = (rows[caret]?.kind === 'section' ? slides.find(({ from }) => from > caret) : undefined) ?? slides.filter(({ from }) => from <= caret).pop() ?? slides[0]
  const followed = outputs.find(({ id }) => id === followedId)
  const shownLyrics = selected ? writeRows(screenRows(rows.slice(selected.from, selected.to), followed?.lines ?? null, caret - selected.from)) : ''
  const names = sectionNames(rows)

  const preview = useMemo((): DisplayState => {
    const line = { translationCode: '', bookId: 0, chapter: 0, verse: 1, song: { id: 'apercu', slide: 0, label: '' } }
    const shown = buildSongSlides({ lyrics: shownLyrics, arrangement: [], linesPerSlide: 0 })[0]
    const verses: VersePayload[] = shown ? [{ ...line, reference: details.title.trim(), text: shown.text }] : []
    if (shown?.translation) verses.push({ ...line, reference: '', text: shown.translation })
    return { mode: shown ? 'verse' : 'black', layout: verses.length > 1 ? 'dual' : 'single', verses, theme, transition: 'cut' }
  }, [shownLyrics, details.title, theme])

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  // --- Collage -----------------------------------------------------------------------------

  /** Range des paroles venues d'ailleurs et les insère au curseur. */
  function insertLyrics(text: string): boolean {
    const file = /^\s*#LDSONG\s/i.test(text) ? parseSongFile('', text) : null
    const tidy = paste.tidy ? tidyLyrics(file?.lyrics ?? text) : { lyrics: text.replace(/\r\n?/g, '\n'), details: {}, notes: [] }
    let incoming = readRows({ lyrics: file?.lyrics ?? polishLyrics(tidy.lyrics, paste), linesPerSlide: file ? 0 : paste.lines })
    const plan = outlineRows(incoming)
    const slideCount = plan.reduce((count, section) => count + section.slides.length, 0)
    if (slideCount === 0) return false

    const fresh = slides.length === 0
    // Quelques lignes copiées d'ailleurs restent telles quelles.
    const small = !fresh && slideCount === 1 && plan.every(({ name }) => name === null)
    if (small) incoming = readRows({ lyrics: text, linesPerSlide: 0 })
    else if (!file) {
      const known: string[] = []
      incoming = incoming.map((row) => {
        if (row.kind !== 'section') return row
        const name = typedHeading(`[${row.text}]`, known) ?? row.text
        known.push(name)
        return { ...row, text: name }
      })
    }
    applyRows(editor.view, insertRows(rows, caret, incoming), fresh && file ? file.arrangement : undefined, true)
    editor.view.focus()
    if (small) return true
    if (fresh) {
      const found = file ?? tidy.details
      setDetails((current) => ({
        title: current.title || (found.title ?? ''),
        author: current.author || (found.author ?? ''),
        copyright: current.copyright || (found.copyright ?? ''),
        ccli: current.ccli || (found.ccli ?? ''),
      }))
    }
    setMessage({ text: [`${slideCount} diapositive(s) ajoutée(s)`, ...(file ? [] : tidy.notes), 'Ctrl+Z pour annuler'].join(' · ') })
    return true
  }

  async function pasteClipboard() {
    const text = await navigator.clipboard.readText().catch(() => null)
    if (text === null) setMessage({ text: 'Collage refusé par le navigateur : utilisez Ctrl+V dans la page.', error: true })
    else if (!insertLyrics(text)) setMessage({ text: 'Le presse-papiers ne contient pas de paroles.' })
  }

  // --- Fenêtre -----------------------------------------------------------------------------

  async function attempt(action: () => Promise<void>) {
    if (saving) return
    setSaving(true)
    try {
      await action()
      onClose()
    } catch (reason) {
      setMessage({ text: reason instanceof Error ? reason.message : 'Enregistrement impossible.', error: true })
      setSaving(false)
    }
  }

  const save = () => void attempt(() => onSave(song?.id ?? null, input))

  async function requestClose() {
    if (saving) return
    const unchanged = JSON.stringify(input) === original
    if (unchanged || (await confirm({ title: 'Fermer sans enregistrer ?', message: 'Les modifications de ce chant seront perdues.', confirmLabel: 'Fermer sans enregistrer', danger: true }))) onClose()
  }

  const travel = (step: typeof undo) => () => {
    step(editor.state, editor.view.dispatch)
    editor.view.focus()
  }

  // Sur la fenêtre : Ctrl+S et Ctrl+Z répondent aussi quand le focus est dans la colonne de droite.
  const handleKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return
    const key = event.key.toLowerCase()
    const inDetails = event.target instanceof Element && event.target.closest('[data-details]')
    const run =
      key === 's'
        ? save
        : key === 'z' && !inDetails
          ? event.shiftKey
            ? travel(redo)
            : travel(undo)
          : key === 'y' && !inDetails
            ? travel(redo)
            : REGIE_KEYS.includes(key)
              ? () => event.stopPropagation()
              : null
    if (!run) return
    event.preventDefault()
    run()
  })

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [handleKeyDown])

  return (
    <dialog
      ref={dialogRef}
      className="rg-dialog rg-draft-dialog"
      aria-label={song ? `Modifier ${song.title}` : 'Nouveau chant'}
      onCancel={(event) => {
        event.preventDefault()
        void requestClose()
      }}
    >
      <form
        className="rg-draft"
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          save()
        }}
      >
        <header className="rg-draft-bar">
          <input
            data-details
            className="rg-draft-title"
            value={details.title}
            maxLength={200}
            placeholder="Titre du chant"
            aria-label="Titre du chant"
            required
            autoFocus={!song}
            onChange={(event) => setDetails({ ...details, title: event.target.value })}
          />
          <button type="button" className="rg-btn" onClick={() => void pasteClipboard()}>
            <ClipboardPaste className="rg-icon-sm" aria-hidden="true" />
            Coller des paroles
          </button>
          <button type="button" className="rg-btn" data-tip="Traduire la ligne du curseur ; Entrée passe à la suivante"
            disabled={slides.length === 0}
            onClick={() => {
              openTranslation(editor.view)
              editor.view.focus()
            }}
          >
            <Languages className="rg-icon-sm" aria-hidden="true" />
            Traduction
          </button>
          <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tip="Annuler (Ctrl+Z)" aria-label="Annuler" disabled={undoDepth(editor.state) === 0} onClick={travel(undo)}>
            <Undo2 className="rg-icon-sm" />
          </button>
          <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tip="Rétablir (Ctrl+Y)" aria-label="Rétablir" disabled={redoDepth(editor.state) === 0} onClick={travel(redo)}>
            <Redo2 className="rg-icon-sm" />
          </button>
          <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={() => void requestClose()}>
            <X className="rg-icon" />
          </button>
        </header>

        <div className="rg-draft-body">
          <SongCanvas editor={editor} menuRef={menuRef} />

          <aside className="rg-draft-side vc-scroll">
            <PreviewStage state={preview} />
            <div>
              <h3 className="rg-label">Ordre de passage</h3>
              <div className="rg-draft-order">
                {order.map((name, index) => (
                  <button
                    key={`${name}-${index}`}
                    type="button"
                    className="rg-btn"
                    data-tip="Retirer de l'ordre"
                    aria-label={`Retirer ${name} de l'ordre, position ${index + 1}`}
                    onClick={() => setOrder(editor.view, order.filter((_, at) => at !== index))}
                  >
                    {name}
                    <X className="rg-icon-sm" aria-hidden="true" />
                  </button>
                ))}
                {order.length === 0 ? <p className="rg-hint">Comme écrit à gauche. Ajoutez des sections pour le changer.</p> : null}
              </div>
              <div className="rg-draft-order">
                {names.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className="rg-btn rg-btn-quiet"
                    aria-label={`Ajouter ${name} à l'ordre de passage`}
                    onClick={() => setOrder(editor.view, [...order, name])}
                  >
                    <Plus className="rg-icon-sm" aria-hidden="true" />
                    {name}
                  </button>
                ))}
              </div>
            </div>
            {recueils && recueils.songbooks.length > 0 ? (
              <div>
                <h3 className="rg-label">Recueils</h3>
                <div className="rg-draft-order">
                  {recueils.songbooks.map((book) => (
                    <button
                      key={book.id}
                      type="button"
                      className="rg-btn"
                      aria-pressed={recueils.selected.includes(book.id)}
                      onClick={() => recueils.onToggle(book.id)}
                    >
                      {book.name}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {DETAILS.map(({ key, label, maxLength }) => (
              <label key={key}>
                {label}
                <input data-details value={details[key]} maxLength={maxLength} onChange={(event) => setDetails({ ...details, [key]: event.target.value })} />
              </label>
            ))}
            {problems.map((problem) => (
              <p key={problem} className="rg-error-text">
                {problem}
              </p>
            ))}
          </aside>
        </div>

        <footer className="rg-draft-bar">
          {song ? (
            <button
              type="button"
              className="rg-btn rg-btn-quiet"
              disabled={saving}
              onClick={() => {
                void confirm({ title: `Supprimer « ${song.title} » ?`, message: 'Le chant quittera la bibliothèque et les agendas ne pourront plus l’afficher.', confirmLabel: 'Supprimer', danger: true }).then((accepted) => (accepted ? attempt(() => onDelete(song.id)) : undefined))
              }}
            >
              <Trash2 className="rg-icon-sm" aria-hidden="true" />
              Supprimer le chant
            </button>
          ) : null}
          <p className={message?.error ? 'rg-error-text' : 'rg-hint'} role="status">
            {message?.text ?? `${played} diapositive${played > 1 ? 's' : ''} à l’écran`}
          </p>
          <span className="rg-spacer" />
          <button type="button" className="rg-btn rg-btn-quiet" disabled={saving} onClick={() => void requestClose()}>
            Fermer
          </button>
          <button type="submit" className="rg-btn" disabled={saving}>
            <Save className="rg-icon-sm" aria-hidden="true" />
            Enregistrer
            <kbd>Ctrl+S</kbd>
          </button>
        </footer>
      </form>
    </dialog>
  )
}

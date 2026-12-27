import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, ClipboardPaste, Languages, Plus, Redo2, Repeat, Save, Trash2, Undo2, X } from 'lucide-react'
import {
  blankSection,
  blankSlide,
  buildSongSlides,
  cutAtBlankLines,
  cutAtCaret,
  DEFAULT_APP_PREFERENCES,
  freeSectionName,
  joinWithPrevious,
  parseSongFile,
  polishLyrics,
  readDraft,
  renameSection,
  replaceSection,
  replaceSlide,
  reviewDraft,
  sectionFrom,
  shiftSection,
  shiftSlide,
  tidyLyrics,
  writeDraft,
  type DisplayState,
  type DraftSection,
  type Song,
  type Songbook,
  type SongInput,
  type ThemeConfig,
  type VersePayload,
} from '@verse-cast/shared'
import { useAppPreferences } from '../../hooks/useAppPreferences'
import { useStableCallback } from '../../hooks/useStableCallback'
import { useUndoable } from '../../hooks/useUndoable'
import { PreviewStage } from '../PreviewStage'
import { SongSlideCard, type SlideField } from './SongSlideCard'
import { useDialogs } from '../dialogs/DialogsProvider'

interface SongEditorProps {
  song: Song | null
  /** Contenu de départ d'un nouveau chant. */
  initial?: SongInput
  /** Thème de la sortie suivie : l'aperçu montre l'image réelle. */
  theme: ThemeConfig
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

interface Draft {
  sections: DraftSection[]
  order: string[]
}

const NEW_SECTIONS = ['Couplet', 'Refrain', 'Pré-refrain', 'Pont', 'Final']
const DETAILS = [
  { key: 'author', label: 'Auteur', maxLength: 300 },
  { key: 'copyright', label: "Droits d'auteur", maxLength: 500 },
  { key: 'ccli', label: 'Numéro CCLI', maxLength: 40 },
] as const
/** Raccourcis de la régie qui masqueraient l'éditeur ou changeraient d'espace en pleine saisie. */
const REGIE_KEYS = 'kbi,12345'

const isEmpty = (sections: DraftSection[]) =>
  sections.every((section) => section.slides.every((slide) => !slide.lyrics.trim() && !slide.translation.trim()))

const openDraft = (song: SongInput | null): Draft =>
  song
    ? { sections: readDraft(song), order: song.arrangement }
    : { sections: [blankSection('Couplet 1')], order: [] }

export function SongEditor({ song, initial, theme, recueils, onSave, onDelete, onClose }: SongEditorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const draft = useUndoable<Draft>(() => openDraft(song ?? initial ?? null))
  const { sections, order } = draft.value
  const [details, setDetails] = useState(() => ({
    title: (song ?? initial)?.title ?? '',
    author: (song ?? initial)?.author ?? '',
    copyright: (song ?? initial)?.copyright ?? '',
    ccli: (song ?? initial)?.ccli ?? '',
  }))
  const [showTranslation, setShowTranslation] = useState(() =>
    sections.some((section) => section.slides.some((slide) => slide.translation)),
  )
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [caret, setCaret] = useState<{ slideId: string; at: number } | null>(null)
  const [saving, setSaving] = useState(false)
  const { confirm } = useDialogs()
  const paste = (useAppPreferences().preferences ?? DEFAULT_APP_PREFERENCES).paste
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)

  const input = useMemo<SongInput>(
    () => ({ ...details, lyrics: writeDraft(sections), arrangement: order.filter((name) => name.trim()), linesPerSlide: 0 }),
    [details, sections, order],
  )
  const [original] = useState(() => JSON.stringify(input))
  const played = useMemo(() => buildSongSlides(input).length, [input])
  const problems = useMemo(() => reviewDraft(sections, order), [sections, order])
  const allSlides = sections.flatMap((section) => section.slides)
  const selected = allSlides.find((slide) => slide.id === selectedId) ?? allSlides[0]
  const names = [...new Set(sections.map((section) => section.name.trim()).filter(Boolean))]

  const preview = useMemo((): DisplayState => {
    const line = { translationCode: '', bookId: 0, chapter: 0, verse: 1, song: { id: 'apercu', slide: 0, label: '' } }
    const shown = selected ? buildSongSlides({ lyrics: writeDraft([blankSection('', [selected])]), arrangement: [], linesPerSlide: 0 })[0] : undefined
    const verses: VersePayload[] = shown ? [{ ...line, reference: details.title.trim(), text: shown.text }] : []
    if (shown?.translation) verses.push({ ...line, reference: '', text: shown.translation })
    return { mode: shown ? 'verse' : 'black', layout: verses.length > 1 ? 'dual' : 'single', verses, theme, transition: 'cut' }
  }, [selected, details.title, theme])

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const change = (next: DraftSection[], burst?: string) => draft.set({ sections: next, order }, burst)
  const placeCaret = (slideId: string | undefined, at = 0) => {
    if (!slideId) return
    setSelectedId(slideId)
    setCaret({ slideId, at })
  }
  const caretPlaced = useCallback(() => setCaret(null), [])

  // --- Diapositives ------------------------------------------------------------------------

  function editSlide(slideId: string, field: SlideField, value: string) {
    let opened: string | undefined
    const next = replaceSlide(sections, slideId, (slide) => {
      const pieces = field === 'lyrics' ? cutAtBlankLines({ ...slide, lyrics: value }) : [{ ...slide, translation: value }]
      opened = pieces[1]?.id
      return pieces
    })
    change(next, opened ? undefined : `${slideId}:${field}`)
    placeCaret(opened)
  }

  function cutSlide(slideId: string, at: number) {
    let opened: string | undefined
    change(
      replaceSlide(sections, slideId, (slide) => {
        const pieces = cutAtCaret(slide, at)
        opened = pieces[1]?.id
        return pieces
      }),
    )
    placeCaret(opened)
  }

  function joinSlide(slideId: string) {
    const joined = joinWithPrevious(sections, slideId)
    if (!joined) return
    change(joined.sections)
    placeCaret(joined.slideId, joined.caret)
  }

  function removeSlide(section: DraftSection, slideId: string) {
    // La dernière diapositive emporte sa section, qui deviendrait sinon un simple rappel.
    change(
      section.slides.length > 1
        ? replaceSlide(sections, slideId, () => [])
        : replaceSection(sections, section.id, () => []),
    )
  }

  function addSection(base: string) {
    const section = blankSection(freeSectionName(sections, base))
    change([...sections, section])
    placeCaret(section.slides[0]!.id)
  }

  // --- Collage -----------------------------------------------------------------------------

  /** Range des paroles entières. Renvoie faux pour un petit collage, laissé au champ. */
  function insertLyrics(text: string, afterSlideId?: string): boolean {
    const structured = /^\s*#LDSONG\s/i.test(text)
    const file = structured ? parseSongFile('', text) : null
    const tidy = paste.tidy ? tidyLyrics(file?.lyrics ?? text) : { lyrics: text.replace(/\r\n?/g, '\n'), details: {}, notes: [] }
    const incoming = readDraft({
      lyrics: file?.lyrics ?? polishLyrics(tidy.lyrics, paste),
      linesPerSlide: file ? 0 : paste.lines,
    })
    const slideCount = incoming.reduce((count, section) => count + section.slides.length, 0)
    if (slideCount === 0 || (afterSlideId && slideCount === 1 && !incoming[0]!.name)) return false

    const fresh = isEmpty(sections)
    if (fresh && !incoming[0]!.name) incoming[0]!.name = 'Couplet 1'
    const owner = sections.find((section) => section.slides.some((slide) => slide.id === afterSlideId))
    draft.set({
      sections: fresh ? incoming : owner ? replaceSection(sections, owner.id, (section) => [section, ...incoming]) : [...sections, ...incoming],
      order: fresh && file ? file.arrangement : order,
    })
    if (fresh) {
      const found = file ?? tidy.details
      setDetails((current) => ({
        title: current.title || (found.title ?? ''),
        author: current.author || (found.author ?? ''),
        copyright: current.copyright || (found.copyright ?? ''),
        ccli: current.ccli || (found.ccli ?? ''),
      }))
    }
    if (incoming.some((section) => section.slides.some((slide) => slide.translation))) setShowTranslation(true)
    placeCaret(incoming.find((section) => section.slides.length > 0)?.slides[0]?.id)
    setMessage({ text: [`${slideCount} diapositive(s) ajoutée(s)`, ...(file ? [] : tidy.notes), 'Ctrl+Z pour annuler'].join(' · ') })
    return true
  }

  async function pasteClipboard() {
    const text = await navigator.clipboard.readText().catch(() => null)
    if (text === null) setMessage({ text: 'Collage refusé par le navigateur : utilisez Ctrl+V dans une diapositive.', error: true })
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

  // Sur la fenêtre : annuler peut retirer le champ actif, et le focus quitte alors l'éditeur.
  const handleKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return
    const key = event.key.toLowerCase()
    const inDetails = event.target instanceof Element && event.target.closest('[data-details]')
    const run =
      key === 's'
        ? save
        : key === 'z' && !inDetails
          ? event.shiftKey
            ? draft.redo
            : draft.undo
          : key === 'y' && !inDetails
            ? draft.redo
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

  let slideNumber = 0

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
          <button type="button" className="rg-btn" aria-pressed={showTranslation} onClick={() => setShowTranslation(!showTranslation)}>
            <Languages className="rg-icon-sm" aria-hidden="true" />
            Traduction
          </button>
          <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tip="Annuler (Ctrl+Z)" aria-label="Annuler" disabled={!draft.canUndo} onClick={draft.undo}>
            <Undo2 className="rg-icon-sm" />
          </button>
          <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" data-tip="Rétablir (Ctrl+Y)" aria-label="Rétablir" disabled={!draft.canRedo} onClick={draft.redo}>
            <Redo2 className="rg-icon-sm" />
          </button>
          <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={() => void requestClose()}>
            <X className="rg-icon" />
          </button>
        </header>

        <div className="rg-draft-body">
          <div className="rg-draft-sections vc-scroll">
            {sections.map((section, index) => (
              <section key={section.id} className="rg-draft-section" aria-label={section.name || 'Section sans nom'}>
                <div className="rg-draft-section-head">
                  <input
                    value={section.name}
                    maxLength={60}
                    placeholder="Nom de la section"
                    aria-label="Nom de la section"
                    onChange={(event) =>
                      draft.set(renameSection(sections, order, section.id, event.target.value), `nom:${section.id}`)
                    }
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') event.preventDefault()
                    }}
                  />
                  <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={`Monter ${section.name}`} disabled={index === 0} onClick={() => change(shiftSection(sections, section.id, -1))}>
                    <ArrowUp className="rg-icon-sm" />
                  </button>
                  <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={`Descendre ${section.name}`} disabled={index === sections.length - 1} onClick={() => change(shiftSection(sections, section.id, 1))}>
                    <ArrowDown className="rg-icon-sm" />
                  </button>
                  <button
                    type="button"
                    className="rg-btn rg-btn-quiet"
                    data-tip="Rejouer cette section à la fin du chant, sans recopier ses paroles"
                    disabled={!section.name.trim()}
                    onClick={() => change([...sections, blankSection(section.name, [])])}
                  >
                    <Repeat className="rg-icon-sm" aria-hidden="true" />
                    Répéter à la fin
                  </button>
                  <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label={`Supprimer ${section.name}`} onClick={() => change(replaceSection(sections, section.id, () => []))}>
                    <Trash2 className="rg-icon-sm" />
                  </button>
                </div>
                {section.slides.length === 0 ? (
                  <p className="rg-hint">Rappel : les paroles viennent de la section du même nom.</p>
                ) : (
                  <ol>
                    {section.slides.map((slide) => {
                      slideNumber += 1
                      return (
                        <SongSlideCard
                          key={slide.id}
                          slide={slide}
                          number={slideNumber}
                          selected={slide.id === selected?.id}
                          showTranslation={showTranslation}
                          caret={caret?.slideId === slide.id ? caret.at : null}
                          onCaretPlaced={caretPlaced}
                          onSelect={() => setSelectedId(slide.id)}
                          onEdit={(field, value) => editSlide(slide.id, field, value)}
                          onPaste={(text) => insertLyrics(text, slide.id)}
                          onCut={(at) => cutSlide(slide.id, at)}
                          onJoin={() => joinSlide(slide.id)}
                          onShift={(step) => {
                            change(shiftSlide(sections, slide.id, step))
                            placeCaret(slide.id)
                          }}
                          onStartSection={() => change(sectionFrom(sections, slide.id, freeSectionName(sections, 'Couplet')))}
                          onRemove={() => removeSlide(section, slide.id)}
                        />
                      )
                    })}
                  </ol>
                )}
                <button
                  type="button"
                  className="rg-btn rg-btn-quiet"
                  onClick={() => {
                    const slide = blankSlide()
                    change(replaceSection(sections, section.id, (current) => [{ ...current, slides: [...current.slides, slide] }]))
                    placeCaret(slide.id)
                  }}
                >
                  <Plus className="rg-icon-sm" aria-hidden="true" />
                  Diapositive
                </button>
              </section>
            ))}
            <div className="rg-draft-add">
              {NEW_SECTIONS.map((base) => (
                <button key={base} type="button" className="rg-btn" onClick={() => addSection(base)}>
                  <Plus className="rg-icon-sm" aria-hidden="true" />
                  {base}
                </button>
              ))}
            </div>
            <p className="rg-hint">
              Une ligne vide ou <kbd>Ctrl+Entrée</kbd> ouvre une diapositive. <kbd>Retour arrière</kbd> au tout début la
              réunit avec la précédente.
            </p>
          </div>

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
                    onClick={() => draft.set({ sections, order: order.filter((_, at) => at !== index) })}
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
                    onClick={() => draft.set({ sections, order: [...order, name] })}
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

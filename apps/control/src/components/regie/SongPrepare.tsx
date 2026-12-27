import { useMemo, useState } from 'react'
import { FileDown, Upload } from 'lucide-react'
import { buildSongPrompt, SONG_TEXT_TEMPLATE, songJsonTemplate } from '@verse-cast/shared'
import { downloadBlob } from '../../lib/download'
import { CopyButton } from '../preferences/layout'

interface SongPrepareProps {
  busy: boolean
  /** `false` : rien n'a été importé, le texte collé est gardé. */
  onImport: (text: string) => Promise<boolean>
  onPickFiles: () => void
}

const download = (content: string, name: string, type: string) =>
  downloadBlob(new Blob([content], { type: `${type};charset=utf-8` }), name)

/** Modèles à remplir, prompt pour une IA et retour de sa réponse. */
export function SongPrepare({ busy, onImport, onPickFiles }: SongPrepareProps) {
  const [songbook, setSongbook] = useState('')
  const [answer, setAnswer] = useState('')
  const prompt = useMemo(() => buildSongPrompt(songbook), [songbook])

  return (
    <div className="rg-prepare">
      <section aria-labelledby="rg-prepare-template">
        <h3 id="rg-prepare-template">Remplir un modèle</h3>
        <p>Le modèle texte sert à un seul chant. Le modèle JSON en contient plusieurs, avec leur recueil.</p>
        <div className="rg-prepare-actions">
          <button type="button" className="rg-btn" onClick={() => download(`\uFEFF${SONG_TEXT_TEMPLATE}`, 'modele-chant.txt', 'text/plain')}>
            <FileDown className="rg-icon-sm" aria-hidden="true" />
            Modèle texte
          </button>
          <button type="button" className="rg-btn" onClick={() => download(songJsonTemplate(songbook), 'modele-chants.json', 'application/json')}>
            <FileDown className="rg-icon-sm" aria-hidden="true" />
            Modèle JSON
          </button>
        </div>
      </section>

      <section aria-labelledby="rg-prepare-prompt">
        <h3 id="rg-prepare-prompt">Confier la mise en forme à une IA</h3>
        <p>Copiez ce prompt dans votre assistant IA, puis ajoutez vos chants à la suite ou en pièce jointe.</p>
        <div className="rg-prepare-actions">
          <input
            value={songbook}
            maxLength={200}
            placeholder="Nom du recueil (facultatif)"
            aria-label="Nom du recueil"
            onChange={(event) => setSongbook(event.target.value)}
          />
          <CopyButton value={prompt} label="le prompt" />
        </div>
        <textarea className="vc-scroll" readOnly rows={5} value={prompt} aria-label="Prompt pour l’IA" />
      </section>

      <section aria-labelledby="rg-prepare-answer">
        <h3 id="rg-prepare-answer">Importer le résultat</h3>
        <p>Collez chaque réponse de l’IA, puis écrivez-lui « suite » pour recevoir les chants suivants. Relisez les paroles avant de les projeter.</p>
        <textarea
          className="vc-scroll"
          rows={4}
          value={answer}
          spellCheck={false}
          placeholder="Collez ici la réponse de l’IA"
          aria-label="Réponse de l’IA"
          onChange={(event) => setAnswer(event.target.value)}
        />
        <div className="rg-prepare-actions">
          <button
            type="button"
            className="rg-btn"
            disabled={busy || !answer.trim()}
            onClick={() => void onImport(answer).then((done) => done && setAnswer(''))}
          >
            Importer la réponse
          </button>
          <button type="button" className="rg-btn" disabled={busy} onClick={onPickFiles}>
            <Upload className="rg-icon-sm" aria-hidden="true" />
            Choisir des fichiers
          </button>
        </div>
      </section>
    </div>
  )
}

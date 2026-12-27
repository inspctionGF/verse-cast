import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, Clapperboard, Eye, EyeOff, TriangleAlert, X } from 'lucide-react'
import type { ObsScenes, StageConfig, StageDisplayState } from '@verse-cast/shared'
import { fetchNetworkInfo, fetchObs, fetchObsScenes, saveObsSource } from '../../lib/api'
import { stageOutputUrl } from '../../lib/stage-outputs'
import { Combobox } from '../Combobox'
import { PreviewStage } from '../PreviewStage'
import { CopyButton } from '../preferences/layout'

const isLocal = (host: string) => /^(localhost|127\.)/.test(host)

/** Crée dans OBS la source Navigateur de cette sortie, à la bonne taille. */
export function ObsDialog({ stage, state, onClose }: { stage: StageConfig; state: StageDisplayState | undefined; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const [host, setHost] = useState('127.0.0.1')
  const [port, setPort] = useState('4455')
  /** `null` : garder le mot de passe déjà enregistré. */
  const [password, setPassword] = useState<string | null>('')
  const [revealed, setRevealed] = useState(false)
  const [scenes, setScenes] = useState<ObsScenes | null>(null)
  const [scene, setScene] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const passwordRefused = !scenes && error !== null && /mot de passe/i.test(error)
  const link = busy ? 'busy' : error ? 'error' : scenes ? 'on' : 'off'
  const { width, height, transparent } = stage.output
  const dockUrl = `${window.location.protocol}//127.0.0.1:${window.location.port}/dock`
  const connection = { host: host.trim(), port: Number(port), ...(password === null ? {} : { password }) }

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
    fetchObs()
      .then((saved) => {
        setHost(saved.host)
        setPort(String(saved.port))
        if (saved.hasPassword) setPassword(null)
      })
      .catch(() => setError('Le serveur VerseCast ne répond pas.'))
  }, [])

  useEffect(() => {
    if (passwordRefused) passwordRef.current?.select()
  }, [passwordRefused])

  async function attempt(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      await action()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Action impossible.')
    } finally {
      setBusy(false)
    }
  }

  const connect = (event: FormEvent) => {
    event.preventDefault()
    void attempt(async () => {
      const found = await fetchObsScenes(connection)
      setScenes(found)
      setScene(found.current)
    })
  }

  const create = () =>
    attempt(async () => {
      const url = new URL(stageOutputUrl(stage))
      url.hostname = isLocal(connection.host) ? '127.0.0.1' : (await fetchNetworkInfo()).lanHost
      const name = `VerseCast · ${stage.name}`
      const { result } = await saveObsSource({ ...connection, scene, name, url: url.href, width, height })
      setDone(result === 'created' ? `« ${name} » est dans la scène « ${scene} ».` : `« ${name} » existait déjà : son adresse est à jour, sa place n’a pas changé.`)
    })

  const image = state ? <PreviewStage state={state} still /> : null
  const problem = error ? (
    <p id="rg-obs-error" className="rg-obs-message rg-error-text" role="alert">
      <TriangleAlert className="rg-icon-sm" aria-hidden="true" />
      {error}
    </p>
  ) : null

  return (
    <dialog ref={ref} className="rg-dialog rg-obs" aria-labelledby="rg-obs-title" onClose={onClose}>
      <header>
        <h2 id="rg-obs-title">Ajouter « {stage.name} » à OBS</h2>
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={() => ref.current?.close()}>
          <X className="rg-icon" />
        </button>
      </header>

      <div className="rg-obs-route" data-link={link}>
        <figure>
          <div className="rg-previews-screen rg-obs-screen" data-backdrop={transparent || undefined} aria-hidden="true">
            {image}
          </div>
          <figcaption>
            <strong>{stage.name}</strong>
            <span>
              {width} × {height}, fond {transparent ? 'transparent' : 'opaque'}
            </span>
          </figcaption>
        </figure>
        <span className="rg-obs-link" aria-hidden="true" />
        <figure>
          <div className="rg-previews-screen rg-obs-screen" data-backdrop={(done && transparent) || undefined} aria-hidden="true">
            {done ? (
              image
            ) : (
              <span className="rg-obs-target">
                <Clapperboard className="rg-icon-lg" />
                {scenes ? <span>{scene}</span> : null}
              </span>
            )}
          </div>
          <figcaption>
            <strong>OBS</strong>
            <span role="status">{scenes ? `Connecté, ${scenes.width} × ${scenes.height}` : busy ? 'Connexion en cours' : 'Non connecté'}</span>
          </figcaption>
        </figure>
      </div>

      {scenes ? (
        <div className="rg-obs-body">
          <div className="rg-obs-field">
            <span>Scène qui recevra la source</span>
            <Combobox
              fullWidth
              disabled={busy}
              value={scene}
              options={scenes.scenes.map((name) => ({ value: name, label: name, description: name === scenes.current ? 'À l’écran' : undefined }))}
              ariaLabel="Scène OBS"
              onChange={(name) => {
                setScene(name)
                setDone(null)
                setError(null)
              }}
            />
          </div>
          {done ? (
            <p className="rg-obs-message" role="status">
              <Check className="rg-icon-sm" aria-hidden="true" />
              {done}
            </p>
          ) : (
            <p className="rg-hint">
              La source sera ajustée à l’image d’OBS.
              {transparent ? '' : ' Cette sortie a un fond opaque : elle cachera votre vidéo.'}
            </p>
          )}
          {problem}
          <footer>
            <button
              type="button"
              className="rg-btn rg-btn-quiet"
              disabled={busy}
              onClick={() => {
                setScenes(null)
                setDone(null)
                setError(null)
              }}
            >
              Changer d’OBS
            </button>
            {done ? (
              <button type="button" className="rg-btn rg-obs-go" onClick={() => ref.current?.close()}>
                Terminer
              </button>
            ) : (
              <button type="button" className="rg-btn rg-obs-go" disabled={busy || !scene} onClick={() => void create()}>
                {busy ? 'Création…' : 'Créer la source'}
              </button>
            )}
          </footer>
        </div>
      ) : (
        <form className="rg-obs-body" onSubmit={connect}>
          <p className="rg-hint">
            Dans OBS, ouvrez <b>Outils</b>, puis <b>Paramètres du serveur WebSocket</b>, et activez le serveur. Le mot de passe s’y trouve aussi.
          </p>
          <div className="rg-obs-fields">
            <label className="rg-obs-field">
              <span>Adresse</span>
              <input type="text" required pattern="[\w.\-]+" spellCheck={false} value={host} onChange={(event) => setHost(event.target.value)} />
            </label>
            <label className="rg-obs-field">
              <span>Port</span>
              <input type="number" required min={1} max={65535} value={port} onChange={(event) => setPort(event.target.value)} />
            </label>
            <div className="rg-obs-field" data-wide>
              <label htmlFor="rg-obs-password">Mot de passe</label>
              <div className="rg-obs-password">
                <input
                  ref={passwordRef}
                  id="rg-obs-password"
                  type={revealed ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={passwordRefused || undefined}
                  aria-describedby={passwordRefused ? 'rg-obs-error' : undefined}
                  value={password ?? ''}
                  placeholder={password === null ? 'Déjà enregistré' : ''}
                  onChange={(event) => setPassword(event.target.value)}
                />
                {password ? (
                  <button
                    type="button"
                    className="rg-btn rg-btn-icon rg-btn-quiet"
                    aria-label={revealed ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    onClick={() => setRevealed(!revealed)}
                  >
                    {revealed ? <EyeOff className="rg-icon-sm" /> : <Eye className="rg-icon-sm" />}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
          {problem}
          <footer>
            <button type="submit" className="rg-btn rg-obs-go" disabled={busy}>
              {busy ? 'Connexion…' : 'Se connecter'}
            </button>
          </footer>
        </form>
      )}

      <div className="rg-obs-dock">
        <div>
          <strong>Piloter VerseCast depuis OBS</strong>
          <p className="rg-hint">Dans OBS, ouvrez Docks, puis Docks de navigateur personnalisés, et collez cette adresse.</p>
          <code>{dockUrl}</code>
        </div>
        <CopyButton value={dockUrl} label="l'adresse du panneau OBS" />
      </div>
    </dialog>
  )
}

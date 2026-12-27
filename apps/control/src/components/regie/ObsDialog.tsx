import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, Clapperboard, ExternalLink, Eye, EyeOff, TriangleAlert, X } from 'lucide-react'
import type { ObsFit, ObsScenes, StageConfig, StageDisplayState } from '@verse-cast/shared'
import { fetchNetworkInfo, fetchObs, fetchObsScenes, saveObsSource } from '../../lib/api'
import { stageOutputUrl } from '../../lib/stage-outputs'
import { Combobox } from '../Combobox'
import { PreviewStage } from '../PreviewStage'
import { SegmentField, SwitchField } from '../design/fields'
import { CopyButton, NumberSetting } from '../preferences/layout'

const isLocal = (host: string) => /^(localhost|127\.)/.test(host)

const FITS: Array<{ value: ObsFit; label: string }> = [
  { value: 'contain', label: 'Ajuster' },
  { value: 'stretch', label: 'Étirer' },
  { value: 'none', label: 'Taille réelle' },
]
type SourceHost = 'local' | 'lan'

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
  const [name, setName] = useState(`VerseCast · ${stage.name}`)
  const [fps, setFps] = useState(30)
  const [fit, setFit] = useState<ObsFit>('contain')
  const [locked, setLocked] = useState(false)
  const [source, setSource] = useState<SourceHost>('local')
  const [lanHost, setLanHost] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const passwordRefused = !scenes && error !== null && /mot de passe/i.test(error)
  const link = busy ? 'busy' : error ? 'error' : scenes ? 'on' : 'off'
  const { width, height, transparent } = stage.output
  const dockUrl = `${window.location.protocol}//127.0.0.1:${window.location.port}/dock`
  const sourceUrl = (() => {
    const url = new URL(stageOutputUrl(stage))
    url.hostname = source === 'lan' && lanHost ? lanHost : '127.0.0.1'
    return url.href
  })()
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
    fetchNetworkInfo().then((network) => setLanHost(network.lanHost), () => undefined)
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
      setSource(isLocal(connection.host) ? 'local' : 'lan')
    })
  }

  const create = () =>
    attempt(async () => {
      if (source === 'lan' && !lanHost) throw new Error('L’adresse de cet ordinateur sur le réseau est introuvable.')
      const { result } = await saveObsSource({ ...connection, scene, name: name.trim(), url: sourceUrl, width, height, fps, fit, locked })
      setDone(result === 'created' ? `« ${name.trim()} » est dans la scène « ${scene} ».` : `« ${name.trim()} » existait déjà : son adresse est à jour, sa place n’a pas changé.`)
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
              options={scenes.scenes.map((item) => ({ value: item, label: item, description: item === scenes.current ? 'À l’écran' : undefined }))}
              ariaLabel="Scène OBS"
              onChange={(next) => {
                setScene(next)
                setDone(null)
                setError(null)
              }}
            />
          </div>
          {done ? null : (
            <>
              <label className="rg-obs-field">
                <span>Nom de la source</span>
                <input type="text" maxLength={200} disabled={busy} value={name} onChange={(event) => setName(event.target.value)} />
              </label>
              <details className="rg-obs-more">
                <summary>Autres réglages</summary>
                <div className="rg-obs-options">
                  <div className="rg-form-row">
                    <span>Taille dans l’image d’OBS</span>
                    <SegmentField label="Taille dans l’image d’OBS" value={fit} options={FITS} onChange={setFit} />
                  </div>
                  <div className="rg-form-row">
                    <span>Images par seconde</span>
                    <NumberSetting label="Images par seconde" value={fps} min={1} max={60} onSave={setFps} />
                  </div>
                  <SwitchField label="Verrouiller la nouvelle source" checked={locked} onChange={setLocked} />
                  <div className="rg-form-row">
                    <span>OBS se trouve</span>
                    <SegmentField
                      label="Emplacement d’OBS"
                      value={source}
                      options={[
                        { value: 'local', label: 'Sur cet ordinateur' },
                        { value: 'lan', label: 'Sur le réseau' },
                      ]}
                      onChange={setSource}
                    />
                  </div>
                  <div className="rg-obs-address">
                    <code>{sourceUrl}</code>
                    <CopyButton value={sourceUrl} label="l’adresse de la source" />
                    <a className="rg-btn" href={sourceUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="rg-icon-sm" aria-hidden="true" />
                      Ouvrir
                    </a>
                  </div>
                </div>
              </details>
            </>
          )}
          {done ? (
            <p className="rg-obs-message" role="status">
              <Check className="rg-icon-sm" aria-hidden="true" />
              {done}
            </p>
          ) : (
            <p className="rg-hint">
              Si une source porte déjà ce nom, seule son adresse est mise à jour : sa place dans OBS ne change pas.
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
              <button type="button" className="rg-btn rg-obs-go" disabled={busy || !scene || !name.trim()} onClick={() => void create()}>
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

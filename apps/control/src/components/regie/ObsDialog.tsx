import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, X } from 'lucide-react'
import type { ObsScenes, StageConfig } from '@verse-cast/shared'
import { fetchNetworkInfo, fetchObs, fetchObsScenes, saveObsSource } from '../../lib/api'
import { stageOutputUrl } from '../../lib/stage-outputs'
import { Combobox } from '../Combobox'
import { CopyButton } from '../preferences/layout'

const isLocal = (host: string) => /^(localhost|127\.)/.test(host)

/** Crée dans OBS la source Navigateur de cette sortie, à la bonne taille. */
export function ObsDialog({ stage, onClose }: { stage: StageConfig; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [host, setHost] = useState('127.0.0.1')
  const [port, setPort] = useState('4455')
  /** `null` : garder le mot de passe déjà enregistré. */
  const [password, setPassword] = useState<string | null>('')
  const [scenes, setScenes] = useState<ObsScenes | null>(null)
  const [scene, setScene] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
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
      const { width, height } = stage.output
      const name = `VerseCast · ${stage.name}`
      const { result } = await saveObsSource({ ...connection, scene, name, url: url.href, width, height })
      setDone(result === 'created' ? `« ${name} » est dans la scène « ${scene} ».` : `« ${name} » existait déjà : son adresse est à jour, sa place n’a pas changé.`)
    })

  return (
    <dialog ref={ref} className="rg-dialog rg-obs" aria-labelledby="rg-obs-title" onClose={onClose}>
      <header>
        <h2 id="rg-obs-title">Ajouter « {stage.name} » à OBS</h2>
        <button type="button" className="rg-btn rg-btn-icon rg-btn-quiet" aria-label="Fermer" onClick={() => ref.current?.close()}>
          <X className="rg-icon" />
        </button>
      </header>
      {scenes ? (
        <div className="rg-obs-body">
          <div className="rg-form-row">
            <span>Scène</span>
            <Combobox fullWidth value={scene} options={scenes.scenes.map((name) => ({ value: name, label: name, description: name === scenes.current ? 'À l’écran' : undefined }))} ariaLabel="Scène OBS" onChange={setScene} />
          </div>
          <p className="rg-hint">
            Source de {stage.output.width} × {stage.output.height}, ajustée à votre image OBS de {scenes.width} × {scenes.height}.
            {stage.output.transparent ? '' : ' Cette sortie a un fond opaque : elle cachera votre vidéo.'}
          </p>
          {done ? (
            <p className="rg-obs-done" role="status">
              <Check className="rg-icon-sm" aria-hidden="true" />
              {done}
            </p>
          ) : null}
          {error ? <p className="rg-error-text">{error}</p> : null}
          <footer>
            <button type="button" className="rg-btn rg-btn-quiet" disabled={busy} onClick={() => setScenes(null)}>
              Autre OBS
            </button>
            <button type="button" className="rg-btn" disabled={busy || !scene} onClick={() => void create()}>
              {busy ? 'Envoi…' : done ? 'Refaire' : 'Créer la source'}
            </button>
          </footer>
        </div>
      ) : (
        <form className="rg-obs-body" onSubmit={connect}>
          <p className="rg-hint">Dans OBS : menu Outils, Paramètres du serveur WebSocket, puis activez le serveur. Le mot de passe s’y trouve aussi.</p>
          <label className="rg-form-row">
            <span>Adresse</span>
            <input type="text" required pattern="[\w.\-]+" value={host} onChange={(event) => setHost(event.target.value)} />
          </label>
          <label className="rg-form-row">
            <span>Port</span>
            <input type="number" required min={1} max={65535} value={port} onChange={(event) => setPort(event.target.value)} />
          </label>
          <label className="rg-form-row">
            <span>Mot de passe</span>
            <input type="password" autoComplete="off" value={password ?? ''} placeholder={password === null ? 'Déjà enregistré' : ''} onChange={(event) => setPassword(event.target.value)} />
          </label>
          {error ? <p className="rg-error-text">{error}</p> : null}
          <footer>
            <button type="submit" className="rg-btn" disabled={busy}>
              {busy ? 'Connexion…' : 'Se connecter'}
            </button>
          </footer>
        </form>
      )}
      <div className="rg-obs-dock">
        <div>
          <strong>Piloter VerseCast depuis OBS</strong>
          <p className="rg-hint">Menu Docks, Docks de navigateur personnalisés, puis collez cette adresse.</p>
        </div>
        <CopyButton value={`${window.location.protocol}//127.0.0.1:${window.location.port}/dock`} label="l'adresse du panneau OBS" />
      </div>
    </dialog>
  )
}

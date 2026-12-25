import { useEffect, useState } from 'react'
import { OSC_ADDRESSES, type OscSettings, type OscStatus } from '@verse-cast/shared'
import { fetchNetworkInfo, fetchOsc, saveOsc } from '../../lib/api'
import { forgetMidi, learnMidi, MIDI_ACTIONS, setMidiEnabled, useMidi } from '../../lib/midi'
import { Switch } from '../regie/Switch'
import { CopyButton, SettingGroup, SettingRow } from './layout'

const REFRESH_MS = 1500

/** Matériel et logiciels qui pilotent VerseCast : clicker, MIDI, OSC. */
export function ControlSection() {
  return (
    <>
      <SettingGroup title="Télécommande de présentation" hint="Elle marche sans réglage dans l’espace Direct.">
        <SettingRow label="Page suivante" hint="Envoie l’aperçu ; la suite se prépare seule." />
        <SettingRow label="Page précédente" hint="Revient à la diapositive ou au verset d’avant." />
        <SettingRow label="Écran noir" hint="Touche B ou point, selon le modèle." />
      </SettingGroup>
      <MidiGroup />
      <OscGroup />
    </>
  )
}

function MidiGroup() {
  const { enabled, devices, bindings, learning, lastSignal, error } = useMidi()
  useEffect(() => () => learnMidi(null), [])

  return (
    <SettingGroup title="MIDI" hint="Console, pédale ou clavier de boutons branché à cet ordinateur.">
      <SettingRow
        label="Écouter les contrôleurs MIDI"
        hint={!enabled ? undefined : (error ?? (devices.length > 0 ? devices.join(', ') : 'Aucun contrôleur branché.'))}
      >
        <Switch checked={enabled} label="Écouter les contrôleurs MIDI" onChange={setMidiEnabled} />
      </SettingRow>
      {enabled && !error ? (
        <>
          {MIDI_ACTIONS.map(({ id, label }) => (
            <SettingRow key={id} label={label} hint={learning === id ? 'Pressez le bouton du contrôleur…' : (bindings[id] ?? 'Aucun bouton')}>
              <div className="pf-actions">
                {bindings[id] && learning !== id ? (
                  <button type="button" className="rg-btn rg-btn-quiet" aria-label={`Oublier le bouton : ${label}`} onClick={() => forgetMidi(id)}>
                    Oublier
                  </button>
                ) : null}
                <button type="button" className="rg-btn" aria-pressed={learning === id} aria-label={`Associer un bouton : ${label}`} onClick={() => learnMidi(learning === id ? null : id)}>
                  {learning === id ? 'Annuler' : 'Associer'}
                </button>
              </div>
            </SettingRow>
          ))}
          <SettingRow label="Dernier signal reçu">
            <span className="pf-url">{lastSignal ?? 'Aucun'}</span>
          </SettingRow>
        </>
      ) : null}
    </SettingGroup>
  )
}

function OscGroup() {
  const [status, setStatus] = useState<OscStatus | null>(null)
  const [host, setHost] = useState('')
  const [failure, setFailure] = useState<string | null>(null)
  const [port, setPort] = useState('')
  const enabled = status?.enabled ?? false

  useEffect(() => {
    fetchNetworkInfo()
      .then((network) => setHost(network.lanHost))
      .catch(() => undefined)
    fetchOsc()
      .then((next) => {
        setStatus(next)
        setPort(String(next.port))
      })
      .catch(() => setFailure('Le serveur ne répond pas.'))
  }, [])

  // La dernière adresse reçue confirme le branchement pendant qu'on règle la console.
  useEffect(() => {
    if (!enabled) return
    const interval = window.setInterval(() => void fetchOsc().then(setStatus, () => undefined), REFRESH_MS)
    return () => window.clearInterval(interval)
  }, [enabled])

  async function save(next: OscSettings) {
    setFailure(null)
    try {
      setStatus(await saveOsc(next))
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Réglage OSC impossible.')
    }
  }

  function savePort() {
    if (!status || Number(port) === status.port) return
    if (/^\d+$/.test(port) && Number(port) >= 1024 && Number(port) <= 65535) void save({ enabled, port: Number(port) })
    else setPort(String(status.port))
  }

  return (
    <SettingGroup title="OSC" hint="Console numérique, QLab, TouchOSC ou Stream Deck, par le réseau.">
      <SettingRow label="Recevoir les commandes OSC" hint={failure ?? status?.error ?? (enabled ? `Envoyez vers ${host}, port ${status!.port}, en UDP.` : undefined)}>
        <Switch checked={enabled} label="Recevoir les commandes OSC" onChange={(next) => status && void save({ enabled: next, port: status.port })} />
      </SettingRow>
      {enabled ? (
        <>
          <SettingRow label="Port">
            <input className="pf-port" type="number" min={1024} max={65535} aria-label="Port OSC" value={port} onChange={(event) => setPort(event.target.value)} onBlur={savePort} onKeyDown={(event) => event.key === 'Enter' && savePort()} />
          </SettingRow>
          <SettingRow label="Dernière commande reçue">
            <span className="pf-url">{status?.lastAddress ?? 'Aucune'}</span>
          </SettingRow>
          {OSC_ADDRESSES.map(({ address, label }) => (
            <SettingRow key={address} label={label} hint={<span className="pf-url">{address}</span>}>
              <CopyButton value={address} label={`l'adresse : ${label}`} />
            </SettingRow>
          ))}
        </>
      ) : null}
    </SettingGroup>
  )
}

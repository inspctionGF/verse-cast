import { useEffect, useState } from 'react'
import { OSC_ADDRESSES, OSC_FEEDBACK, type OscSettings, type OscStatus } from '@verse-cast/shared'
import { fetchNetworkInfo, fetchOsc, saveOsc } from '../../lib/api'
import { forgetMidi, learnMidi, MIDI_ACTIONS, setMidiEnabled, useMidi } from '../../lib/midi'
import { Switch } from '../regie/Switch'
import { CopyButton, NumberSetting, SettingGroup, SettingRow } from './layout'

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
  const enabled = status?.enabled ?? false

  useEffect(() => {
    fetchNetworkInfo()
      .then((network) => setHost(network.lanHost))
      .catch(() => undefined)
    fetchOsc()
      .then(setStatus)
      .catch(() => setFailure('Le serveur ne répond pas.'))
  }, [])

  // La dernière adresse reçue confirme le branchement pendant qu'on règle la console.
  useEffect(() => {
    if (!enabled) return
    const interval = window.setInterval(() => void fetchOsc().then(setStatus, () => undefined), REFRESH_MS)
    return () => window.clearInterval(interval)
  }, [enabled])

  async function save(patch: Partial<OscSettings>) {
    if (!status) return
    setFailure(null)
    const { error: _error, lastAddress: _lastAddress, ...settings } = status
    try {
      setStatus(await saveOsc({ ...settings, ...patch }))
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Réglage OSC impossible.')
    }
  }

  return (
    <SettingGroup title="OSC" hint="Console numérique, QLab, TouchOSC ou Stream Deck, par le réseau.">
      <SettingRow label="Recevoir les commandes OSC" hint={failure ?? status?.error ?? (enabled ? `Envoyez vers ${status!.lan ? host : '127.0.0.1'}, port ${status!.port}, en UDP.` : undefined)}>
        <Switch checked={enabled} label="Recevoir les commandes OSC" onChange={(next) => void save({ enabled: next })} />
      </SettingRow>
      {status && enabled ? (
        <>
          <SettingRow label="Port">
            <NumberSetting label="Port OSC" value={status.port} min={1024} max={65535} onSave={(port) => void save({ port })} />
          </SettingRow>
          <SettingRow label="Accepter les autres appareils du réseau" hint="Sinon, seulement les logiciels de cet ordinateur">
            <Switch checked={status.lan} label="Accepter les autres appareils du réseau" onChange={(lan) => void save({ lan })} />
          </SettingRow>
          <SettingRow label="Messages par seconde" hint="Par appareil. Au-delà, les messages sont ignorés">
            <NumberSetting label="Messages OSC par seconde" value={status.perSecond} min={1} max={1000} onSave={(perSecond) => void save({ perSecond })} />
          </SettingRow>
          <SettingRow label="Renvoyer l’état de l’antenne" hint="Aux appareils qui ont déjà envoyé une commande">
            <Switch checked={status.feedback} label="Renvoyer l’état de l’antenne" onChange={(feedback) => void save({ feedback })} />
          </SettingRow>
          {status.feedback ? (
            <>
              <SettingRow label="Port de retour" hint="Port sur lequel votre console écoute">
                <NumberSetting label="Port de retour OSC" value={status.feedbackPort} min={1024} max={65535} onSave={(feedbackPort) => void save({ feedbackPort })} />
              </SettingRow>
              {OSC_FEEDBACK.map(({ address, label }) => (
                <SettingRow key={address} label={label} hint={<span className="pf-url">{address}</span>}>
                  <CopyButton value={address} label={`l'adresse : ${label}`} />
                </SettingRow>
              ))}
            </>
          ) : null}
          <SettingRow label="Dernière commande reçue">
            <span className="pf-url">{status.lastAddress ?? 'Aucune'}</span>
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

import { useEffect, useState } from 'react'
import type { NetworkInfo } from '@verse-cast/shared'
import { useAppPreferences } from '../../hooks/useAppPreferences'
import { fetchNetworkInfo } from '../../lib/api'
import { CompanionSetupPanel } from '../CompanionSetupPanel'
import { Switch } from '../regie/Switch'
import { LinkRow, SettingGroup, SettingRow } from './layout'

/** Tout ce qui se branche à VerseCast par le réseau : pupitre, téléphone, OBS. */
export function DevicesSection() {
  const [network, setNetwork] = useState<NetworkInfo | null>(null)
  const [failed, setFailed] = useState(false)
  const { preferences, error, save } = useAppPreferences()

  useEffect(() => {
    fetchNetworkInfo()
      .then(setNetwork)
      .catch(() => setFailed(true))
  }, [])

  if (!network) return <p className="pf-hint">{failed ? 'Adresses introuvables : le serveur ne répond pas.' : 'Recherche des adresses…'}</p>
  const others = network.addresses.filter((entry) => entry.address !== network.lanHost && !entry.address.startsWith('169.254.'))

  return (
    <>
      <SettingGroup title="Sur scène et en main" hint="L’appareil doit être sur le même réseau Wi-Fi que cet ordinateur.">
        <LinkRow qr label="Moniteur pasteur" url={network.monitorUrl} />
        <CompanionSetupPanel companionUrl={network.companionUrl} />
        {preferences ? (
          <SettingRow label="Mode protégé" hint={error ?? 'Pendant le culte, un téléphone peut seulement passer au suivant ou au précédent. Ni écran noir, ni autre contenu'}>
            <Switch checked={preferences.companionLock} label="Mode protégé des téléphones" onChange={(companionLock) => save({ companionLock })} />
          </SettingRow>
        ) : null}
      </SettingGroup>
      <SettingGroup title="OBS, vMix et Wirecast" hint="Ajoutez une source Navigateur en 1920 × 1080 et collez l’adresse de la sortie voulue.">
        {network.stages.map((stage) => (
          <LinkRow key={stage.id} label={stage.name} url={stage.outputTransparentUrl} />
        ))}
        <LinkRow label="Panneau de commande dans OBS" url={`${window.location.protocol}//127.0.0.1:${window.location.port}/dock`} />
      </SettingGroup>
      {others.length > 0 ? (
        <SettingGroup title="Si un appareil ne se connecte pas" hint={`Remplacez ${network.lanHost} par une autre adresse de cet ordinateur.`}>
          {others.map((entry) => (
            <SettingRow key={entry.address} label={entry.interface}>
              <span className="pf-url">{entry.address}</span>
            </SettingRow>
          ))}
        </SettingGroup>
      ) : null}
    </>
  )
}

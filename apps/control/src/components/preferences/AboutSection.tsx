import { useEffect, useState } from 'react'
import { VERSECAST_COPYRIGHT, VERSECAST_CREDITS, VERSECAST_LICENSE_LABEL, VERSECAST_SUPPORT, type NetworkInfo } from '@verse-cast/shared'
import { fetchNetworkInfo } from '../../lib/api'
import { CopyButton, SettingGroup, SettingRow } from './layout'
import { UpdatesSection } from './UpdatesSection'

export function AboutSection({ appVersion, isDesktop }: { appVersion?: string | null; isDesktop: boolean }) {
  const [network, setNetwork] = useState<NetworkInfo | null>(null)
  useEffect(() => {
    fetchNetworkInfo().then(setNetwork).catch(console.error)
  }, [])

  const diagnostic = network
    ? [
        `VerseCast ${appVersion ?? 'version inconnue'}`,
        `Ordinateur : ${network.hostname}`,
        `Serveur : ${network.lanHost}:${network.port}`,
        ...network.addresses.map((entry) => `${entry.interface} : ${entry.address}`),
      ].join('\n')
    : ''

  return (
    <>
      <UpdatesSection appVersion={appVersion} />
      <SettingGroup title="Aide">
        {VERSECAST_SUPPORT.channels.map((channel) => (
          <SettingRow key={channel.label} label={channel.label}>
            {channel.href ? (
              <a className="pf-link" href={channel.href} target="_blank" rel="noopener noreferrer">
                {channel.value}
              </a>
            ) : (
              <span>{channel.value}</span>
            )}
          </SettingRow>
        ))}
        {isDesktop ? <SettingRow label="Thèmes, agendas et chants enregistrés" hint="Menu Aide, Dossier de données" /> : null}
      </SettingGroup>
      {network ? (
        <SettingGroup title="Diagnostic" hint="À joindre quand vous signalez un problème.">
          <SettingRow label="Ordinateur">
            <span className="pf-url">{network.hostname}</span>
          </SettingRow>
          <SettingRow label="Adresse du serveur">
            <span className="pf-url">
              {network.lanHost}:{network.port}
            </span>
          </SettingRow>
          <SettingRow label="Tout le diagnostic">
            <CopyButton value={diagnostic} label="le diagnostic" />
          </SettingRow>
        </SettingGroup>
      ) : null}
      <SettingGroup title="Crédits">
        {VERSECAST_CREDITS.map((credit) => (
          <SettingRow key={credit.role} label={credit.role} hint={credit.detail}>
            <span>{credit.name}</span>
          </SettingRow>
        ))}
      </SettingGroup>
      <p className="pf-hint">
        {VERSECAST_COPYRIGHT}, licence {VERSECAST_LICENSE_LABEL}.
      </p>
    </>
  )
}

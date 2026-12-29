import { useEffect, useState } from 'react'
import { BookOpen } from 'lucide-react'
import { VERSECAST_COPYRIGHT, VERSECAST_CREDITS, NDI_TRADEMARK, NDI_URL, VERSECAST_LICENSE_LABEL, VERSECAST_LICENSE_URL, VERSECAST_REPO_URL, VERSECAST_SUPPORT, type NetworkInfo } from '@verse-cast/shared'
import { useVerseCastDesktop } from '../../hooks/useVerseCastDesktop'
import { fetchNetworkInfo } from '../../lib/api'
import { CopyButton, SettingGroup, SettingRow } from './layout'
import { JournalGroup } from './JournalGroup'
import { UpdatesSection } from './UpdatesSection'

export function AboutSection({ appVersion, isDesktop }: { appVersion?: string | null; isDesktop: boolean }) {
  const [network, setNetwork] = useState<NetworkInfo | null>(null)
  const desktop = useVerseCastDesktop()
  useEffect(() => {
    fetchNetworkInfo().then(setNetwork).catch(console.error)
  }, [])

  function openDocs() {
    if (desktop?.openDocs) {
      void desktop.openDocs()
      return
    }
    window.open('/docs/', '_blank', 'noopener,noreferrer')
  }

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
        <SettingRow label="Documentation" hint="Guide intégré : installation, utilisation, OBS et dépannage">
          <button type="button" className="rg-btn" onClick={openDocs}>
            <BookOpen className="rg-icon-sm" aria-hidden="true" />
            Ouvrir
          </button>
        </SettingRow>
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
      <JournalGroup />
      <SettingGroup title="Crédits">
        {VERSECAST_CREDITS.map((credit) => (
          <SettingRow key={credit.role} label={credit.role} hint={credit.detail}>
            <span>{credit.name}</span>
          </SettingRow>
        ))}
        <SettingRow label="Texte de la licence">
          <a className="pf-link" href={VERSECAST_LICENSE_URL} target="_blank" rel="noopener noreferrer">
            {VERSECAST_LICENSE_LABEL}
          </a>
        </SettingRow>
        <SettingRow label="Code source">
          <a className="pf-link" href={VERSECAST_REPO_URL} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </SettingRow>
        <SettingRow label="Technologie NDI®" hint={`${NDI_TRADEMARK}.`}>
          <a className="pf-link" href={NDI_URL} target="_blank" rel="noopener noreferrer">
            ndi.video
          </a>
        </SettingRow>
      </SettingGroup>
      <p className="pf-hint">
        {VERSECAST_COPYRIGHT}, licence {VERSECAST_LICENSE_LABEL}.
      </p>
    </>
  )
}

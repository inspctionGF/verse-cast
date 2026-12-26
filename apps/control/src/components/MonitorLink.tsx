import { useEffect, useState } from 'react'
import { Copy, Monitor, Wifi } from 'lucide-react'
import type { NetworkInfo } from '@verse-cast/shared'
import { fetchNetworkInfo } from '../lib/api'

export function MonitorLink() {
  const [network, setNetwork] = useState<NetworkInfo | null>(null)
  const [copied, setCopied] = useState(false)

  const monitorUrl =
    network?.monitorUrl ??
    (import.meta.env.DEV ? `${window.location.origin}/monitor?stage=main` : '/monitor?stage=main')

  useEffect(() => {
    fetchNetworkInfo().then(setNetwork).catch(console.error)
  }, [])

  async function copyLanUrl() {
    const url = network?.monitorUrl ?? monitorUrl
    if (!url) return
    await navigator.clipboard.writeText(url)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex items-center gap-1">
      <a
        href="/monitor?stage=main"
        target="_blank"
        rel="noreferrer"
        className="vc-btn vc-btn-ghost vc-btn-icon text-[11px]"
        data-tip="Ouvrir le moniteur pasteur (Grand écran)"
      >
        <Monitor className="h-3.5 w-3.5" strokeWidth={2} />
        Moniteur
      </a>

      {network && network.addresses.length > 0 && (
        <button
          type="button"
          onClick={() => void copyLanUrl()}
          className="vc-btn vc-btn-ghost vc-btn-icon text-[10px] text-[var(--vc-accent)]"
          data-tip={`Copier l'URL LAN : ${monitorUrl}`}
        >
          <Wifi className="h-3 w-3" strokeWidth={2} />
          {copied ? 'Copié' : 'LAN'}
          <Copy className="h-3 w-3 opacity-60" strokeWidth={2} />
        </button>
      )}
    </div>
  )
}

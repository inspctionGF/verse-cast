import { useEffect, useState } from 'react'
import { MonitorPlay, Wifi } from 'lucide-react'
import type { NetworkInfo } from '@verse-cast/shared'
import { fetchNetworkInfo } from '../lib/api'

export function ObsSetupPanel() {
  const [open, setOpen] = useState(false)
  const [network, setNetwork] = useState<NetworkInfo | null>(null)

  useEffect(() => {
    if (!open) return
    fetchNetworkInfo().then(setNetwork).catch(console.error)
  }, [open])

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={`vc-btn vc-btn-ghost vc-btn-icon text-[11px] ${open ? 'border-[var(--vc-accent-border)] bg-[var(--vc-accent-muted)]' : ''}`}
      >
        <MonitorPlay className="h-3.5 w-3.5" strokeWidth={2} />
        OBS / NDI
      </button>

      {open && (
        <div className="vc-dropdown right-0">
          <p className="mb-2 text-left text-xs font-semibold text-[var(--vc-text)]">
            Configuration OBS
          </p>
          <ol className="space-y-2 text-left text-[11px] leading-relaxed text-[var(--vc-text-muted)]">
            <li>1. Installez le plugin obs-ndi dans OBS Studio.</li>
            <li>2. Lancez VerseCast Desktop ou ouvrez la sortie /output/.</li>
            <li>3. OBS : source « Capture de fenêtre » vers la fenêtre Sortie OBS.</li>
            <li>4. Diffusez sur le réseau local via obs-ndi.</li>
          </ol>

          {network && network.addresses.length > 0 && (
            <div className="mt-3 border-t border-[var(--vc-border)] pt-2">
              <p className="mb-1.5 flex items-center gap-1 text-left text-[10px] font-medium text-[var(--vc-text-faint)]">
                <Wifi className="h-3 w-3" strokeWidth={2} />
                Accès LAN
              </p>
              <ul className="space-y-1">
                {network.addresses.map((entry) => (
                  <li key={entry.address} className="space-y-0.5">
                    <p className="truncate text-left font-mono text-[10px] text-[var(--vc-text-faint)]">
                      {entry.interface} - {entry.address}
                    </p>
                    <p className="truncate text-left font-mono text-[10px] text-[var(--vc-accent)]">
                      {entry.outputTransparentUrl}
                    </p>
                    <p className="truncate text-left font-mono text-[10px] text-[var(--vc-accent)]">
                      {entry.monitorUrl}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

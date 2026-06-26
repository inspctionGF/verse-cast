import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Copy, Link2, Monitor, QrCode, RadioTower, Server, Settings2, Smartphone, Wifi } from 'lucide-react'
import type { NetworkInfo } from '@verse-cast/shared'
import { fetchNetworkInfo } from '../lib/api'
import { CompanionSetupPanel } from './CompanionSetupPanel'
import { Tooltip } from './Tooltip'

interface BroadcastLinksPanelProps {
  onOpenPreferences?: (section: 'ndi' | 'broadcast') => void
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

export const BroadcastLinksPanel = memo(function BroadcastLinksPanel({
  onOpenPreferences,
}: BroadcastLinksPanelProps) {
  const [open, setOpen] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null)
  const [showQr, setShowQr] = useState(false)
  const [showCompanionQr, setShowCompanionQr] = useState(false)
  const [panelStyle, setPanelStyle] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const updatePanelPosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const gap = 6
    const panelWidth = 480
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - panelWidth - 8)
    setPanelStyle({
      top: rect.bottom + gap,
      left,
    })
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    updatePanelPosition()
    window.addEventListener('resize', updatePanelPosition)
    window.addEventListener('scroll', updatePanelPosition, true)
    return () => {
      window.removeEventListener('resize', updatePanelPosition)
      window.removeEventListener('scroll', updatePanelPosition, true)
    }
  }, [open, updatePanelPosition])

  useEffect(() => {
    if (!open) return

    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  async function loadLinks() {
    const info = await fetchNetworkInfo()
    setNetworkInfo(info)
  }

  const links = networkInfo
    ? {
        outputUrl: networkInfo.outputUrl,
        outputTransparentUrl: networkInfo.outputTransparentUrl,
        monitorUrl: networkInfo.monitorUrl,
        companionUrl: networkInfo.companionUrl,
        apiUrl: networkInfo.apiUrl,
        stages: networkInfo.stages,
      }
    : null

  async function handleOpen() {
    const next = !open
    setOpen(next)
    if (next && !networkInfo) {
      await loadLinks().catch(console.error)
    }
  }

  async function handleCopy(key: string, value: string) {
    const ok = await copyText(value)
    if (ok) {
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey(null), 2000)
    }
  }

  const qrUrl = links
    ? `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(links.monitorUrl)}`
    : null

  const companionQrUrl = links
    ? `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(links.companionUrl)}`
    : null

  const panel =
    open ? (
      <div
        ref={panelRef}
        className="vc-broadcast-panel-portal"
        role="dialog"
        aria-label="Liens de diffusion"
        style={{ top: panelStyle.top, left: panelStyle.left }}
      >
        <header className="vc-broadcast-panel-header">
          <span className="vc-broadcast-header-icon" aria-hidden="true">
            <Link2 className="h-4 w-4" strokeWidth={2} />
          </span>
          <div className="vc-broadcast-header-copy">
            <p className="vc-broadcast-panel-title">Liens de diffusion</p>
            <p className="vc-broadcast-panel-subtitle">
              {networkInfo
                ? networkInfo.unified
                  ? `Réseau local - ${networkInfo.lanHost}`
                  : `Réseau local - ${networkInfo.lanHost} (ports séparés, dev)`
                : 'OBS, moniteur et API LAN'}
            </p>
          </div>
          {networkInfo ? (
            <span className="vc-broadcast-mode-pill">
              <Wifi className="h-3.5 w-3.5" strokeWidth={2} />
              {networkInfo.unified ? 'Packagé' : 'Dev'}
            </span>
          ) : null}
        </header>

        {!links ? (
          <p className="vc-broadcast-loading">Chargement des liens…</p>
        ) : (
          <section className="vc-broadcast-section">
            <div className="vc-broadcast-section-head">
              <div>
                <p className="vc-broadcast-section-kicker">Réseau local</p>
                <h3>Sorties disponibles</h3>
              </div>
              <span>{(links.stages?.length ?? 0) + 3} liens</span>
            </div>
            <ul className="vc-broadcast-links">
              {(links.stages ?? []).map((stage) => (
                <li key={stage.id} className="vc-broadcast-link-row">
                  <span className="vc-broadcast-link-icon" aria-hidden="true">
                    <RadioTower className="h-4 w-4" strokeWidth={2} />
                  </span>
                  <div className="vc-broadcast-link-copy">
                    <p className="vc-broadcast-link-label">{stage.name}</p>
                    <p className="vc-broadcast-link-url">{stage.outputTransparentUrl}</p>
                  </div>
                  <Tooltip label="Copier le lien">
                    <button
                      type="button"
                      className="vc-broadcast-copy-btn"
                      aria-label="Copier le lien"
                      onClick={() => void handleCopy(stage.id, stage.outputTransparentUrl)}
                    >
                      <Copy className="h-3.5 w-3.5" strokeWidth={2} />
                    </button>
                  </Tooltip>
                </li>
              ))}
              {[
                ['monitor', 'Moniteur pasteur', links.monitorUrl, Monitor],
                ['companion', 'Compagnon téléphone', links.companionUrl, Smartphone],
                ['api', 'API LAN', links.apiUrl, Server],
              ].map(([key, label, url, Icon]) => {
                const LinkIcon = Icon as typeof Monitor
                return (
                  <li key={String(key)} className="vc-broadcast-link-row">
                    <span className="vc-broadcast-link-icon" aria-hidden="true">
                      <LinkIcon className="h-4 w-4" strokeWidth={2} />
                    </span>
                    <div className="vc-broadcast-link-copy">
                      <p className="vc-broadcast-link-label">{label}</p>
                      <p className="vc-broadcast-link-url">{url}</p>
                    </div>
                    <Tooltip label="Copier le lien">
                      <button
                        type="button"
                        className="vc-broadcast-copy-btn"
                        aria-label="Copier le lien"
                        onClick={() => void handleCopy(String(key), String(url))}
                      >
                        <Copy className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    </Tooltip>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {copiedKey ? <p className="vc-copied-toast vc-broadcast-copied">Lien copié</p> : null}

        <div className="vc-broadcast-block vc-broadcast-companion-block">
          <CompanionSetupPanel
            companionUrl={links?.companionUrl}
            onCopy={(key, value) => void handleCopy(key, value)}
          />
        </div>

        <div className="vc-broadcast-block vc-broadcast-action-block">
          <button
            type="button"
            className="vc-broadcast-inline-toggle"
            aria-expanded={showCompanionQr}
            onClick={() => setShowCompanionQr((value) => !value)}
          >
            <QrCode className="h-3.5 w-3.5 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
            <span>QR compagnon téléphone</span>
          </button>
          {showCompanionQr && companionQrUrl && links ? (
            <div className="vc-broadcast-qr">
              <img src={companionQrUrl} alt="QR code compagnon téléphone" width={160} height={160} />
              <p className="vc-broadcast-qr-url">{links.companionUrl}</p>
            </div>
          ) : null}

          <button
            type="button"
            className="vc-broadcast-inline-toggle"
            aria-expanded={showQr}
            onClick={() => setShowQr((value) => !value)}
          >
            <QrCode className="h-3.5 w-3.5 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
            <span>QR moniteur pasteur</span>
          </button>
          {showQr && qrUrl && links ? (
            <div className="vc-broadcast-qr">
              <img src={qrUrl} alt="QR code moniteur pasteur" width={160} height={160} />
              <p className="vc-broadcast-qr-url">{links.monitorUrl}</p>
            </div>
          ) : null}
        </div>

        {onOpenPreferences ? (
          <div className="vc-broadcast-panel-footer">
            <button
              type="button"
              className="vc-broadcast-inline-toggle"
              onClick={() => {
                setOpen(false)
                onOpenPreferences('ndi')
              }}
            >
              <Settings2 className="h-3.5 w-3.5 shrink-0 text-[var(--vc-accent)]" strokeWidth={2} />
              <span>Ouvrir les préférences NDI...</span>
            </button>
          </div>
        ) : null}
      </div>
    ) : null

  return (
    <>
      <Tooltip label="Liens régie - OBS, moniteur et API">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => void handleOpen()}
          className={`vc-btn vc-btn-ghost vc-broadcast-trigger${open ? ' vc-broadcast-trigger-open' : ''}`}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label="Liens de diffusion"
        >
          <Link2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          <span className="vc-broadcast-trigger-label">Liens</span>
        </button>
      </Tooltip>
      {panel ? createPortal(panel, document.body) : null}
    </>
  )
})

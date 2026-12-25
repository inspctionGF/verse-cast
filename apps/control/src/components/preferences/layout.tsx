import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Copy } from 'lucide-react'

export function SettingGroup({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="pf-group">
      <h2>{title}</h2>
      {hint ? <p className="pf-hint">{hint}</p> : null}
      <div className="pf-rows">{children}</div>
    </section>
  )
}

interface SettingRowProps {
  label: string
  /** Seulement ce que le libellé ne dit pas. */
  hint?: ReactNode
  children?: ReactNode
}

export function SettingRow({ label, hint, children }: SettingRowProps) {
  return (
    <div className="pf-row">
      <div>
        <span>{label}</span>
        {hint ? <small>{hint}</small> : null}
      </div>
      {children}
    </div>
  )
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [result, setResult] = useState<'done' | 'failed' | null>(null)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copy() {
    const outcome = await navigator.clipboard.writeText(value).then(
      () => 'done' as const,
      () => 'failed' as const,
    )
    setResult(outcome)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setResult(null), 2000)
  }

  const Icon = result === 'done' ? Check : Copy
  return (
    <button type="button" className="rg-btn" aria-label={`Copier ${label}`} onClick={() => void copy()}>
      <Icon className="rg-icon-sm" aria-hidden="true" />
      <span role="status">{result === 'done' ? 'Copié' : result === 'failed' ? 'Impossible' : 'Copier'}</span>
    </button>
  )
}

/** Adresse à ouvrir sur un autre appareil ; le code QR évite de la taper. */
export function LinkRow({ label, url, qr = false }: { label: string; url: string; qr?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <SettingRow label={label} hint={<span className="pf-url">{url}</span>}>
        <div className="pf-actions">
          {qr ? (
            <button type="button" className="rg-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
              Code QR
            </button>
          ) : null}
          <CopyButton value={url} label={`le lien : ${label}`} />
        </div>
      </SettingRow>
      {open ? (
        <figure className="pf-qr">
          <img src={`https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=12&data=${encodeURIComponent(url)}`} alt={`Code QR : ${label}`} width={180} height={180} />
        </figure>
      ) : null}
    </>
  )
}

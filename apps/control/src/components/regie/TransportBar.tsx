import { useEffect, type ReactNode } from 'react'
import { ListChecks, MonitorPlay, Palette, Radio, Square, type LucideIcon } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { StudioWorkspaceId } from '../../contexts/StudioLayoutContext'

export type TransportSpace = StudioWorkspaceId | 'design'

const SPACES: ReadonlyArray<{ id: TransportSpace; label: string; path: string; icon: LucideIcon }> = [
  { id: 'direct', label: 'Direct', path: '/', icon: Radio },
  { id: 'preparation', label: 'Préparation', path: '/?espace=preparation', icon: ListChecks },
  { id: 'sorties', label: 'Sorties', path: '/?espace=sorties', icon: MonitorPlay },
  { id: 'design', label: 'Design', path: '/designer', icon: Palette },
]

interface TransportBarProps {
  space: TransportSpace
  black: boolean
  onToggleBlack: () => void
  children?: ReactNode
}

export function TransportBar({ space, black, onToggleBlack, children }: TransportBarProps) {
  const navigate = useNavigate()

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return
      const target = SPACES[Number(event.key) - 1]
      if (!target) return
      event.preventDefault()
      navigate(target.path)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate])

  return (
    <header className="rg-transport">
      <img src="/logo.svg" alt="VerseCast" className="rg-brand" draggable={false} />
      <nav className="rg-spaces" aria-label="Espaces de travail">
        {SPACES.map(({ id, label, path, icon: Icon }, index) => (
          <button
            key={id}
            type="button"
            className="rg-space"
            aria-current={space === id ? 'page' : undefined}
            title={`${label} (Ctrl+${index + 1})`}
            onClick={() => navigate(path)}
          >
            <Icon className="rg-icon" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <div className="rg-transport-body">{children}</div>
      <button
        type="button"
        className="rg-black"
        aria-pressed={black}
        title={black ? "Revenir à l'antenne (B ou Échap)" : 'Écran noir (B ou Échap)'}
        onClick={onToggleBlack}
      >
        <Square className="rg-icon" aria-hidden="true" />
        <span>Écran noir</span>
      </button>
    </header>
  )
}

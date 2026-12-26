import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useStudioLayout, useStudioLayoutActions } from '../../contexts/StudioLayoutContext'
import { Tooltip } from '../Tooltip'

export function StudioLayoutToggles() {
  const { mode, workspace, navigatorOpen, sideOpen } = useStudioLayout()
  const { toggleNavigator, toggleSide } = useStudioLayoutActions()

  if (mode !== 'wide' || workspace === 'sorties') return null

  const panelsOpen = navigatorOpen || sideOpen
  const label = panelsOpen ? 'Masquer les panneaux' : 'Afficher les panneaux'

  function togglePanels() {
    const open = !(navigatorOpen || sideOpen)
    if (navigatorOpen !== open) toggleNavigator()
    if (sideOpen !== open) toggleSide()
  }

  return (
    <Tooltip label={`${label} (Ctrl+B)`}>
      <button
        type="button"
        className="rg-btn rg-btn-icon rg-btn-quiet"
        aria-pressed={panelsOpen}
        aria-label={label}
        onClick={togglePanels}
      >
        {panelsOpen ? <PanelLeftClose className="rg-icon" /> : <PanelLeftOpen className="rg-icon" />}
      </button>
    </Tooltip>
  )
}

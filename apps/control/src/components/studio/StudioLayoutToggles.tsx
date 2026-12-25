import { PanelLeft, PanelRight } from 'lucide-react'
import { useStudioLayout, useStudioLayoutActions } from '../../contexts/StudioLayoutContext'
import { Tooltip } from '../Tooltip'

export function StudioLayoutToggles() {
  const { mode, workspace, navigatorOpen, sideOpen } = useStudioLayout()
  const { toggleNavigator, toggleSide } = useStudioLayoutActions()

  if (mode !== 'wide' || workspace === 'sorties') return null

  const navigatorLabel = `${navigatorOpen ? 'Masquer' : 'Afficher'} le navigateur`
  const sideLabel = `${sideOpen ? 'Masquer' : 'Afficher'} l'inspecteur`

  return (
    <>
      <Tooltip label={`${navigatorLabel} (Ctrl+B)`}>
        <button
          type="button"
          className="rg-btn rg-btn-icon rg-btn-quiet"
          aria-pressed={navigatorOpen}
          aria-label={navigatorLabel}
          onClick={toggleNavigator}
        >
          <PanelLeft className="rg-icon" />
        </button>
      </Tooltip>
      <Tooltip label={`${sideLabel} (Ctrl+I)`}>
        <button
          type="button"
          className="rg-btn rg-btn-icon rg-btn-quiet"
          aria-pressed={sideOpen}
          aria-label={sideLabel}
          onClick={toggleSide}
        >
          <PanelRight className="rg-icon" />
        </button>
      </Tooltip>
    </>
  )
}

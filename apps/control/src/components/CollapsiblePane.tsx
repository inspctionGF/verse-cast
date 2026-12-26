import { createContext, useContext, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { usePanelCollapse } from '../hooks/usePanelCollapse'

interface CollapsiblePaneContextValue {
  expanded: boolean
  toggle: () => void
}

const CollapsiblePaneContext = createContext<CollapsiblePaneContextValue | null>(null)

function useCollapsiblePaneContext(): CollapsiblePaneContextValue {
  const ctx = useContext(CollapsiblePaneContext)
  if (!ctx) {
    throw new Error('CollapsiblePane.* must be used inside CollapsiblePane')
  }
  return ctx
}

interface CollapsiblePaneProps {
  id: string
  defaultExpanded?: boolean
  className?: string
  children: ReactNode
}

function CollapsiblePaneRoot({ id, defaultExpanded = true, className = '', children }: CollapsiblePaneProps) {
  const { expanded, toggle } = usePanelCollapse(id, defaultExpanded)

  return (
    <CollapsiblePaneContext.Provider value={{ expanded, toggle }}>
      <div
        id={id}
        className={`vc-collapsible-pane${expanded ? '' : ' vc-collapsible-pane-collapsed'}${className ? ` ${className}` : ''}`}
      >
        {children}
      </div>
    </CollapsiblePaneContext.Provider>
  )
}

interface CollapsiblePaneHeaderProps {
  className?: string
  children: ReactNode
}

function CollapsiblePaneHeader({ className = '', children }: CollapsiblePaneHeaderProps) {
  const { expanded, toggle } = useCollapsiblePaneContext()

  return (
    <div className={`vc-collapsible-pane-header${className ? ` ${className}` : ''}`}>
      <div className="vc-collapsible-pane-header-main">{children}</div>
      <button
        type="button"
        className="vc-panel-collapse-btn"
        onClick={toggle}
        aria-expanded={expanded}
        aria-label={expanded ? 'Replier le panneau' : 'Déplier le panneau'}
        data-tip={expanded ? 'Replier' : 'Déplier'}
      >
        <ChevronDown
          className={`vc-panel-collapse-icon${expanded ? '' : ' vc-panel-collapse-icon-collapsed'}`}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>
    </div>
  )
}

interface CollapsiblePaneBodyProps {
  className?: string
  children: ReactNode
}

function CollapsiblePaneBody({ className = '', children }: CollapsiblePaneBodyProps) {
  const { expanded } = useCollapsiblePaneContext()
  if (!expanded) return null

  return (
    <div className={`vc-collapsible-pane-body${className ? ` ${className}` : ''}`}>{children}</div>
  )
}

export const CollapsiblePane = Object.assign(CollapsiblePaneRoot, {
  Header: CollapsiblePaneHeader,
  Body: CollapsiblePaneBody,
})

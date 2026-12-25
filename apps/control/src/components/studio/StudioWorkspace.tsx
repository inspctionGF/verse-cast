import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { BookOpen, LayoutGrid, ListOrdered, MonitorPlay, SlidersHorizontal, type LucideIcon } from 'lucide-react'
import {
  clampSize,
  STUDIO_HANDLE_SIZE,
  STUDIO_SIZE_LIMITS,
  useStudioLayout,
  useStudioLayoutActions,
  type StudioSizeKey,
  type StudioView,
} from '../../contexts/StudioLayoutContext'
import { ResizeHandle } from './ResizeHandle'

interface StudioWorkspaceProps {
  monitors: ReactNode
  grid: ReactNode
  navigator: ReactNode
  side: ReactNode
  rundown: ReactNode
  queueCount: number
  onAir: boolean
}

const TABS: ReadonlyArray<{ view: StudioView; label: string; icon: LucideIcon }> = [
  { view: 'monitors', label: 'Moniteurs', icon: MonitorPlay },
  { view: 'grid', label: 'Grille', icon: LayoutGrid },
  { view: 'navigator', label: 'Navigateur', icon: BookOpen },
  { view: 'rundown', label: 'Déroulé', icon: ListOrdered },
  { view: 'side', label: 'Sorties', icon: SlidersHorizontal },
]

const PANELS: ReadonlyArray<{ view: StudioView; label: string }> = [
  { view: 'navigator', label: 'Navigateur' },
  { view: 'monitors', label: 'Moniteurs' },
  { view: 'grid', label: 'Grille' },
  { view: 'side', label: 'Inspecteur et sorties' },
  { view: 'rundown', label: 'Déroulé' },
]

const CENTER_MIN_WIDTH = 560
const GRID_MIN_HEIGHT = 150
const SPLIT_MONITOR_MIN_WIDTH = 340
/** En-tête et pied d'un moniteur, ajoutés à l'image 16:9. */
const MONITOR_CHROME = 54

const ceilingFor = (key: StudioSizeKey, available: number) =>
  Math.max(STUDIO_SIZE_LIMITS[key].min, Math.min(STUDIO_SIZE_LIMITS[key].max, available))

export function StudioWorkspace({ queueCount, onAir, ...panels }: StudioWorkspaceProps) {
  const { workspace, mode, sizes, navigatorOpen, sideOpen, view } = useStudioLayout()
  const { setSize, resetSize, showView, reportWidth } = useStudioLayoutActions()
  const workspaceRef = useRef<HTMLElement>(null)
  const [box, setBox] = useState({ width: 0, height: 0 })

  useLayoutEffect(() => {
    const element = workspaceRef.current
    if (!element) return
    const update = () => {
      const style = getComputedStyle(element)
      const next = {
        width: element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
        height: element.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
      }
      setBox((current) => (current.width === next.width && current.height === next.height ? current : next))
      reportWidth(element.clientWidth)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [reportWidth])

  const isWide = mode === 'wide'
  const preparing = workspace === 'preparation'
  const showNavigator = isWide && navigatorOpen
  const showSide = isWide && sideOpen

  const columnBudget = box.width - CENTER_MIN_WIDTH - (Number(showNavigator) + Number(showSide)) * STUDIO_HANDLE_SIZE
  const navigatorWidth = showNavigator
    ? clampSize('navigator', sizes.navigator, columnBudget - (showSide ? STUDIO_SIZE_LIMITS.side.min : 0))
    : 0
  const sideWidth = showSide ? clampSize('side', sizes.side, columnBudget - navigatorWidth) : 0

  const rundownMax = ceilingFor('rundown', box.height * 0.4)
  const rundownHeight = clampSize('rundown', sizes.rundown, rundownMax)
  // En Préparation, le service prend toute la hauteur : le déroulé est celui du Direct.
  const centerHeight = preparing ? box.height : box.height - rundownHeight - STUDIO_HANDLE_SIZE
  const monitorsMax = ceilingFor('monitors', centerHeight - STUDIO_HANDLE_SIZE - GRID_MIN_HEIGHT)
  const monitorsHeight = clampSize('monitors', sizes.monitors || centerHeight * 0.44, monitorsMax)
  const preparationMonitorHeight = Math.min((sideWidth * 9) / 16 + MONITOR_CHROME, centerHeight * 0.5)

  const dockMax = ceilingFor('dock', box.width - STUDIO_HANDLE_SIZE - SPLIT_MONITOR_MIN_WIDTH)
  const dockWidth = clampSize('dock', sizes.dock || box.width * 0.52, dockMax)
  const activeView = (mode === 'split' && view === 'monitors') || (preparing && view === 'rundown') ? 'grid' : view

  const isVisible = (panel: StudioView): boolean => {
    if (preparing && panel === 'rundown') return false
    if (mode === 'compact') return activeView === panel
    if (mode === 'split') return panel === 'monitors' || activeView === panel
    if (panel === 'navigator') return navigatorOpen
    if (panel === 'side' || (panel === 'monitors' && preparing)) return sideOpen
    return true
  }

  const gridStyle = ((): CSSProperties => {
    const gap = `${STUDIO_HANDLE_SIZE}px`
    if (mode === 'split') {
      return {
        gridTemplateColumns: `minmax(0, 1fr) ${gap} ${dockWidth}px`,
        gridTemplateRows: 'auto minmax(0, 1fr)',
        gridTemplateAreas: '"monitors h-side tabs" "monitors h-side dock"',
      }
    }
    if (mode === 'compact') {
      return {
        gridTemplateColumns: 'minmax(0, 1fr)',
        gridTemplateRows: 'minmax(0, 1fr) auto',
        gridTemplateAreas: '"dock" "tabs"',
      }
    }
    const row = (center: string, side: string) =>
      `"${[showNavigator ? 'navigator h-navigator' : '', center, showSide ? `h-side ${side}` : ''].filter(Boolean).join(' ')}"`
    const span = (area: string) =>
      `"${Array.from({ length: 1 + (Number(showNavigator) + Number(showSide)) * 2 }, () => area).join(' ')}"`
    const upper = preparing
      ? [row('grid', 'monitors'), row('grid', 'gap'), row('grid', 'side')]
      : [row('monitors', 'side'), row('h-monitors', 'side'), row('grid', 'side')]
    return {
      gridTemplateColumns: [
        showNavigator ? `${navigatorWidth}px ${gap}` : '',
        'minmax(0, 1fr)',
        showSide ? `${gap} ${sideWidth}px` : '',
      ]
        .filter(Boolean)
        .join(' '),
      gridTemplateRows: `${preparing ? preparationMonitorHeight : monitorsHeight}px ${gap} minmax(0, 1fr)${preparing ? '' : ` ${gap} ${rundownHeight}px`}`,
      gridTemplateAreas: [...upper, ...(preparing ? [] : [span('h-rundown'), span('rundown')])].join(' '),
    }
  })()

  return (
    <main
      ref={workspaceRef}
      className="rg-workspace"
      data-layout={mode}
      data-workspace={workspace}
      style={gridStyle}
    >
      {PANELS.map(({ view: panel, label }) => (
        <section
          key={panel}
          id={`studio-${panel}`}
          className="rg-region"
          style={{ gridArea: isWide || (mode === 'split' && panel === 'monitors') ? panel : 'dock' }}
          aria-label={label}
          hidden={!isVisible(panel)}
        >
          {panels[panel]}
        </section>
      ))}

      {showNavigator ? (
        <ResizeHandle
          orientation="vertical"
          style={{ gridArea: 'h-navigator' }}
          label="Largeur du navigateur"
          controls="studio-navigator"
          value={navigatorWidth}
          min={STUDIO_SIZE_LIMITS.navigator.min}
          max={ceilingFor('navigator', columnBudget - sideWidth)}
          onChange={(next) => setSize('navigator', next)}
          onReset={() => resetSize('navigator')}
        />
      ) : null}

      {showSide || mode === 'split' ? (
        <ResizeHandle
          orientation="vertical"
          style={{ gridArea: 'h-side' }}
          label={isWide ? "Largeur de l'inspecteur" : 'Largeur du panneau latéral'}
          controls={isWide ? 'studio-side' : `studio-${activeView}`}
          value={isWide ? sideWidth : dockWidth}
          min={STUDIO_SIZE_LIMITS[isWide ? 'side' : 'dock'].min}
          max={isWide ? ceilingFor('side', columnBudget - navigatorWidth) : dockMax}
          direction={-1}
          onChange={(next) => setSize(isWide ? 'side' : 'dock', next)}
          onReset={() => resetSize(isWide ? 'side' : 'dock')}
        />
      ) : null}

      {isWide && !preparing ? (
        <ResizeHandle
          orientation="horizontal"
          style={{ gridArea: 'h-monitors' }}
          label="Hauteur des moniteurs"
          controls="studio-monitors"
          value={monitorsHeight}
          min={STUDIO_SIZE_LIMITS.monitors.min}
          max={monitorsMax}
          onChange={(next) => setSize('monitors', next)}
          onReset={() => resetSize('monitors')}
        />
      ) : null}

      {isWide ? preparing ? null : (
        <ResizeHandle
          orientation="horizontal"
          style={{ gridArea: 'h-rundown' }}
          label="Hauteur du déroulé"
          controls="studio-rundown"
          value={rundownHeight}
          min={STUDIO_SIZE_LIMITS.rundown.min}
          max={rundownMax}
          direction={-1}
          onChange={(next) => setSize('rundown', next)}
          onReset={() => resetSize('rundown')}
        />
      ) : (
        <div className="rg-dock-tabs" role="tablist" aria-label="Vues de la régie">
          {TABS.filter((tab) => (mode === 'compact' || tab.view !== 'monitors') && !(preparing && tab.view === 'rundown')).map(({ view: tab, label, icon: Icon }) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeView === tab}
              aria-controls={`studio-${tab}`}
              className="rg-dock-tab"
              onClick={() => showView(tab)}
            >
              <Icon className="rg-icon" aria-hidden="true" />
              <span>{preparing && tab === 'grid' ? 'Service' : preparing && tab === 'side' ? 'Réglages' : label}</span>
              {tab === 'rundown' && queueCount > 0 ? <span className="rg-count">{queueCount}</span> : null}
              {tab === 'monitors' && onAir ? <span className="rg-air-dot" aria-label="À l'antenne" /> : null}
            </button>
          ))}
        </div>
      )}
    </main>
  )
}

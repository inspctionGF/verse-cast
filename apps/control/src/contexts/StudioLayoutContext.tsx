import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useOnboardingTour } from '../components/onboarding/OnboardingProvider'

export type StudioWorkspaceId = 'direct' | 'preparation' | 'sorties'
export type StudioLayoutMode = 'wide' | 'split' | 'compact'
export type StudioView = 'monitors' | 'grid' | 'navigator' | 'rundown' | 'side'
export type StudioSizeKey = 'navigator' | 'side' | 'monitors' | 'rundown' | 'dock'

interface SizeLimit {
  min: number
  max: number
  /** 0 = taille calculée automatiquement tant que l'opérateur ne l'a pas réglée. */
  initial: number
}

export const STUDIO_SIZE_LIMITS: Record<StudioSizeKey, SizeLimit> = {
  navigator: { min: 220, max: 520, initial: 272 },
  side: { min: 248, max: 560, initial: 300 },
  monitors: { min: 200, max: 900, initial: 0 },
  rundown: { min: 84, max: 260, initial: 116 },
  dock: { min: 300, max: 680, initial: 0 },
}

export const STUDIO_BREAKPOINTS = { wide: 1180, split: 720 } as const
export const STUDIO_HANDLE_SIZE = 6

const STORAGE_KEY = 'verse-cast:studio-layout:v2'

interface WorkspaceLayout {
  sizes: Record<StudioSizeKey, number>
  navigatorOpen: boolean
  sideOpen: boolean
  view: StudioView
}

type StoredLayouts = Record<StudioWorkspaceId, WorkspaceLayout>

const createLayout = (sizes: Partial<Record<StudioSizeKey, number>> = {}): WorkspaceLayout => ({
  sizes: {
    ...(Object.fromEntries(
      Object.entries(STUDIO_SIZE_LIMITS).map(([key, limit]) => [key, limit.initial]),
    ) as Record<StudioSizeKey, number>),
    ...sizes,
  },
  navigatorOpen: true,
  sideOpen: true,
  view: 'grid',
})

const DEFAULT_LAYOUTS: StoredLayouts = {
  direct: createLayout(),
  preparation: createLayout({ navigator: 340, side: 380 }),
  sorties: createLayout(),
}

const VIEWS: readonly StudioView[] = ['monitors', 'grid', 'navigator', 'rundown', 'side']

const readStoredLayouts = (): StoredLayouts => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<StoredLayouts>
    return Object.fromEntries(
      (Object.keys(DEFAULT_LAYOUTS) as StudioWorkspaceId[]).map((id) => {
        const base = DEFAULT_LAYOUTS[id]
        const stored = parsed[id]
        const sizes = Object.fromEntries(
          (Object.keys(base.sizes) as StudioSizeKey[]).map((key) => {
            const value = stored?.sizes?.[key]
            return [key, Number.isFinite(value) ? value : base.sizes[key]]
          }),
        ) as Record<StudioSizeKey, number>
        return [
          id,
          {
            sizes,
            navigatorOpen: stored?.navigatorOpen ?? base.navigatorOpen,
            sideOpen: stored?.sideOpen ?? base.sideOpen,
            view: stored?.view && VIEWS.includes(stored.view) ? stored.view : base.view,
          },
        ]
      }),
    ) as StoredLayouts
  } catch {
    return DEFAULT_LAYOUTS
  }
}

const resolveLayoutMode = (width: number): StudioLayoutMode => {
  if (width >= STUDIO_BREAKPOINTS.wide) return 'wide'
  if (width >= STUDIO_BREAKPOINTS.split) return 'split'
  return 'compact'
}

export const clampSize = (key: StudioSizeKey, value: number, ceiling: number) => {
  const { min, max } = STUDIO_SIZE_LIMITS[key]
  return Math.round(Math.max(min, Math.min(value, max, Math.max(min, ceiling))))
}

interface StudioLayoutState extends WorkspaceLayout {
  workspace: StudioWorkspaceId
  mode: StudioLayoutMode
}

interface StudioLayoutActions {
  setSize: (key: StudioSizeKey, value: number) => void
  resetSize: (key: StudioSizeKey) => void
  resetLayout: () => void
  toggleNavigator: () => void
  toggleSide: () => void
  showView: (view: StudioView) => void
  reportWidth: (width: number) => void
}

const StudioLayoutStateContext = createContext<StudioLayoutState | null>(null)
const StudioLayoutActionsContext = createContext<StudioLayoutActions | null>(null)

export function StudioLayoutProvider({
  workspace,
  children,
}: {
  workspace: StudioWorkspaceId
  children: ReactNode
}) {
  const [layouts, setLayouts] = useState<StoredLayouts>(readStoredLayouts)
  const [mode, setMode] = useState<StudioLayoutMode>(() => resolveLayoutMode(window.innerWidth))

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(layouts))
      } catch {
        /* stockage indisponible */
      }
    }, 200)
    return () => window.clearTimeout(timer)
  }, [layouts])

  const actions = useMemo<StudioLayoutActions>(() => {
    const patch = (update: (current: WorkspaceLayout) => Partial<WorkspaceLayout>) =>
      setLayouts((current) => ({
        ...current,
        [workspace]: { ...current[workspace], ...update(current[workspace]) },
      }))
    const setSize = (key: StudioSizeKey, value: number) =>
      patch((current) => ({ sizes: { ...current.sizes, [key]: value } }))

    return {
      setSize,
      resetSize: (key) => setSize(key, DEFAULT_LAYOUTS[workspace].sizes[key]),
      resetLayout: () => patch(() => DEFAULT_LAYOUTS[workspace]),
      toggleNavigator: () => patch((current) => ({ navigatorOpen: !current.navigatorOpen })),
      toggleSide: () => patch((current) => ({ sideOpen: !current.sideOpen })),
      showView: (view) =>
        patch((current) => ({
          view,
          navigatorOpen: view === 'navigator' || current.navigatorOpen,
          sideOpen: view === 'side' || current.sideOpen,
        })),
      reportWidth: (width) => {
        if (width > 0) setMode(resolveLayoutMode(width))
      },
    }
  }, [workspace])

  // La visite guidée montre un panneau le temps d'une étape, sans changer la disposition enregistrée.
  const tourView = useOnboardingTour().stop?.view
  const state = useMemo<StudioLayoutState>(() => {
    const layout = layouts[workspace]
    const shown = tourView
      ? { view: tourView, navigatorOpen: tourView === 'navigator' || layout.navigatorOpen, sideOpen: tourView === 'side' || layout.sideOpen }
      : null
    return { ...layout, ...shown, workspace, mode }
  }, [layouts, workspace, mode, tourView])

  return (
    <StudioLayoutActionsContext.Provider value={actions}>
      <StudioLayoutStateContext.Provider value={state}>{children}</StudioLayoutStateContext.Provider>
    </StudioLayoutActionsContext.Provider>
  )
}

export function useStudioLayout(): StudioLayoutState {
  const ctx = useContext(StudioLayoutStateContext)
  if (!ctx) throw new Error('useStudioLayout doit être utilisé dans StudioLayoutProvider')
  return ctx
}

export function useStudioLayoutActions(): StudioLayoutActions {
  const ctx = useContext(StudioLayoutActionsContext)
  if (!ctx) throw new Error('useStudioLayoutActions doit être utilisé dans StudioLayoutProvider')
  return ctx
}

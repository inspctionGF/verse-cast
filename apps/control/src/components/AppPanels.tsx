import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { useDesktopUpdater } from '../hooks/useDesktopUpdater'
import { useVerseCastDesktop } from '../hooks/useVerseCastDesktop'
import { parseSection, type PreferencesSection } from './preferences/types'

const PreferencesDialog = lazy(() => import('./preferences/PreferencesDialog').then((module) => ({ default: module.PreferencesDialog })))
const UpdateDialog = lazy(() => import('./UpdateDialog').then((module) => ({ default: module.UpdateDialog })))

interface AppPanels {
  openPreferences: (section: PreferencesSection) => void
  openUpdate: () => void
  updater: ReturnType<typeof useDesktopUpdater>
}

/** Écrans sans opérateur : aucune annonce ne doit les couvrir. */
const UNATTENDED = /^\/(monitor|companion|dock)/

const AppPanelsContext = createContext<AppPanels | null>(null)

export function useAppPanels(): AppPanels {
  const panels = useContext(AppPanelsContext)
  if (!panels) throw new Error('useAppPanels doit être utilisé dans AppPanelsProvider')
  return panels
}

/** Préférences et mise à jour : des modaux ouverts par-dessus l'écran en cours, quel qu'il soit. */
export function AppPanelsProvider({ children }: { children: ReactNode }) {
  const desktop = useVerseCastDesktop()
  const updater = useDesktopUpdater()
  const { pathname } = useLocation()
  const [section, setSection] = useState<PreferencesSection | null>(null)
  const [updateOpen, setUpdateOpen] = useState(false)
  const announced = useRef<string | null>(null)
  const { status } = updater

  useEffect(() => desktop?.onOpenPreferences?.((next) => setSection(parseSection(next))), [desktop])

  // Chaque version ne s'annonce qu'une fois par lancement.
  useEffect(() => {
    if (status?.phase !== 'available' || !status.availableVersion || announced.current === status.availableVersion) return
    if (UNATTENDED.test(pathname)) return
    announced.current = status.availableVersion
    setUpdateOpen(true)
  }, [status, pathname])

  const openUpdate = useCallback(() => setUpdateOpen(true), [])
  const value = useMemo(() => ({ openPreferences: setSection, openUpdate, updater }), [openUpdate, updater])

  return (
    <AppPanelsContext.Provider value={value}>
      {children}
      <Suspense fallback={null}>
      {section ? <PreferencesDialog section={section} onSectionChange={setSection} onClose={() => setSection(null)} /> : null}
      {updateOpen ? <UpdateDialog onClose={() => setUpdateOpen(false)} /> : null}
      </Suspense>
    </AppPanelsContext.Provider>
  )
}

/** Ancienne adresse `/preferences` : ouvre le modal sur la régie. */
export function OpenPreferences() {
  const { openPreferences } = useAppPanels()
  const [searchParams] = useSearchParams()
  const section = parseSection(searchParams.get('section'))
  useEffect(() => openPreferences(section), [openPreferences, section])
  return <Navigate to="/" replace />
}

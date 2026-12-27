import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QuitConfirmDialog } from './components/QuitConfirmDialog'
import { TooltipLayer } from './components/Tooltip'
import { DialogsProvider } from './components/dialogs/DialogsProvider'
import { ServiceFileProvider } from './components/dialogs/ServiceFileProvider'
import { AppPanelsProvider, OpenPreferences } from './components/AppPanels'
import { OnboardingProvider } from './components/onboarding/OnboardingProvider'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import { AppThemeProvider } from './hooks/useAppTheme'
import { NdiStateProvider } from './hooks/useNdiState'
import { useDesktopQuitDialog } from './hooks/useDesktopQuitDialog'
import { startMidi } from './lib/midi'

// Un téléphone ne télécharge que son écran, pas toute la régie.
const ControlPage = lazy(() => import('./pages/ControlPage').then((page) => ({ default: page.ControlPage })))
const CompanionPage = lazy(() => import('./pages/CompanionPage').then((page) => ({ default: page.CompanionPage })))
const DockPage = lazy(() => import('./pages/DockPage').then((page) => ({ default: page.DockPage })))
const DesignerPage = lazy(() => import('./pages/DesignerPage').then((page) => ({ default: page.DesignerPage })))
const TimerPage = lazy(() => import('./pages/TimerPage').then((page) => ({ default: page.TimerPage })))
const MonitorPage = lazy(() => import('./pages/MonitorPage').then((page) => ({ default: page.MonitorPage })))

/** Écrans qui ne commandent rien : le MIDI n'y est pas écouté. */
const PASSIVE = /^\/(monitor|companion|dock)/

function MidiStarter() {
  useEffect(() => {
    if (!PASSIVE.test(window.location.pathname)) void startMidi()
  }, [])
  return null
}

export default function App() {
  const quitDialog = useDesktopQuitDialog()

  return (
    <AppThemeProvider>
    <NdiStateProvider>
    <DialogsProvider>
    <BrowserRouter>
    <ServiceFileProvider>
      <AppPanelsProvider>
      <MidiStarter />
      <TooltipLayer />
      <QuitConfirmDialog
        open={quitDialog.open}
        onCancel={() => quitDialog.respond('cancel')}
        onBackground={() => quitDialog.respond('background')}
        onConfirm={() => quitDialog.respond('quit')}
      />
      <OnboardingProvider>
      <Routes>
        <Route
          path="/"
          element={
            <AppErrorBoundary>
              <Suspense fallback={null}>
                <ControlPage />
              </Suspense>
            </AppErrorBoundary>
          }
        />
        <Route
          path="/designer"
          element={
            <AppErrorBoundary>
              <Suspense fallback={null}>
                <DesignerPage />
              </Suspense>
            </AppErrorBoundary>
          }
        />
        <Route
          path="/minuteur"
          element={
            <AppErrorBoundary>
              <Suspense fallback={null}>
                <TimerPage />
              </Suspense>
            </AppErrorBoundary>
          }
        />
        <Route
          path="/dock"
          element={
            <AppErrorBoundary>
              <Suspense fallback={null}>
                <DockPage />
              </Suspense>
            </AppErrorBoundary>
          }
        />
        <Route
          path="/companion"
          element={
            <AppErrorBoundary>
              <Suspense fallback={null}>
                <CompanionPage />
              </Suspense>
            </AppErrorBoundary>
          }
        />
        <Route
          path="/monitor"
          element={
            <AppErrorBoundary>
              <Suspense fallback={null}>
                <MonitorPage />
              </Suspense>
            </AppErrorBoundary>
          }
        />
        <Route path="/preferences" element={<OpenPreferences />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </OnboardingProvider>
      </AppPanelsProvider>
    </ServiceFileProvider>
    </BrowserRouter>
    </DialogsProvider>
    </NdiStateProvider>
    </AppThemeProvider>
  )
}

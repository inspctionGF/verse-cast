import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QuitConfirmDialog } from './components/QuitConfirmDialog'
import { DialogsProvider } from './components/dialogs/DialogsProvider'
import { ServiceFileProvider } from './components/dialogs/ServiceFileProvider'
import { AppPanelsProvider, OpenPreferences } from './components/AppPanels'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import { AppThemeProvider } from './hooks/useAppTheme'
import { NdiStateProvider } from './hooks/useNdiState'
import { useDesktopQuitDialog } from './hooks/useDesktopQuitDialog'
import { ControlPage } from './pages/ControlPage'
import { CompanionPage } from './pages/CompanionPage'
import { startMidi } from './lib/midi'
import { DockPage } from './pages/DockPage'
import { DesignerPage } from './pages/DesignerPage'
import { TimerPage } from './pages/TimerPage'
import { MonitorPage } from './pages/MonitorPage'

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
      <QuitConfirmDialog
        open={quitDialog.open}
        onCancel={() => quitDialog.respond(false)}
        onConfirm={() => quitDialog.respond(true)}
      />
      <Routes>
        <Route
          path="/"
          element={
            <AppErrorBoundary>
              <ControlPage />
            </AppErrorBoundary>
          }
        />
        <Route
          path="/designer"
          element={
            <AppErrorBoundary>
              <DesignerPage />
            </AppErrorBoundary>
          }
        />
        <Route
          path="/minuteur"
          element={
            <AppErrorBoundary>
              <TimerPage />
            </AppErrorBoundary>
          }
        />
        <Route
          path="/dock"
          element={
            <AppErrorBoundary>
              <DockPage />
            </AppErrorBoundary>
          }
        />
        <Route
          path="/companion"
          element={
            <AppErrorBoundary>
              <CompanionPage />
            </AppErrorBoundary>
          }
        />
        <Route
          path="/monitor"
          element={
            <AppErrorBoundary>
              <MonitorPage />
            </AppErrorBoundary>
          }
        />
        <Route path="/preferences" element={<OpenPreferences />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </AppPanelsProvider>
    </ServiceFileProvider>
    </BrowserRouter>
    </DialogsProvider>
    </NdiStateProvider>
    </AppThemeProvider>
  )
}

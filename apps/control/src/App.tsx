import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QuitConfirmDialog } from './components/QuitConfirmDialog'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import { AppThemeProvider } from './hooks/useAppTheme'
import { NdiStateProvider } from './hooks/useNdiState'
import { useDesktopQuitDialog } from './hooks/useDesktopQuitDialog'
import { ControlPage } from './pages/ControlPage'
import { CompanionPage } from './pages/CompanionPage'
import { DesignerPage } from './pages/DesignerPage'
import { MonitorPage } from './pages/MonitorPage'

export default function App() {
  const quitDialog = useDesktopQuitDialog()

  return (
    <AppThemeProvider>
    <NdiStateProvider>
    <BrowserRouter>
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
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
    </NdiStateProvider>
    </AppThemeProvider>
  )
}

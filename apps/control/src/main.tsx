import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/instrument-sans'
import './index.css'
import './styles/tokens.css'
import './styles/ui-themes.css'
import './styles/regie.css'
import './styles/studio.css'
import './styles/console.css'
import './styles/monitor.css'
import './styles/companion.css'
import './styles/preferences.css'
import './styles/progress.css'
import './styles/onboarding.css'
import App from './App'
import { applyAppPreset, applyAppTheme, readStoredAppPreset, readStoredAppTheme, resolveAppTheme } from './lib/appTheme'

applyAppTheme(resolveAppTheme(readStoredAppTheme()))
applyAppPreset(readStoredAppPreset())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/tokens.css'
import './styles/regie.css'
import './styles/studio.css'
import './styles/console.css'
import './styles/monitor.css'
import './styles/companion.css'
import './styles/preferences.css'
import App from './App'
import { applyAppTheme, readStoredAppTheme } from './lib/appTheme'

applyAppTheme(readStoredAppTheme())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

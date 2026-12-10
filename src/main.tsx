import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import ErrorBoundary from './components/ErrorBoundary'
import { initErrorLog } from './lib/errors'
import { initSync } from './lib/sync'
import { initTheme } from './lib/theme'

initTheme()
initErrorLog()
initSync()

// Browser bitten, die lokalen Daten nicht automatisch zu löschen (Safari/Chrome)
navigator.storage?.persist?.().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

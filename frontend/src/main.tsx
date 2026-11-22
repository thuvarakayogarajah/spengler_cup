import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
// Loaded after App so it follows every page stylesheet in the cascade.
import './apple.css'
// The redesign layer comes last so it wins over every older layer.
import './redesign.css'
import { applySeasonParams } from './lib/seasonThemes'

applySeasonParams()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

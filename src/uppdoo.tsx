import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import UppdooApp from './UppdooApp.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UppdooApp />
  </StrictMode>,
)

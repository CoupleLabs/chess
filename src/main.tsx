import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './account/AccountApp'

import './sky.css'
import './navigation.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from '@/app/App'
import { AuthProvider } from '@/app/auth'
import { ToastProvider } from '@/components/ui/Toast'
import { applyLocaleToDocument } from '@/lib/locale'
import { applyTheme, getTheme } from '@/lib/theme'
import './styles/index.css'

applyLocaleToDocument()
applyTheme(getTheme())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)

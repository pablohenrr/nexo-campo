import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import { queryClient, separarCachePorConta } from '@/shared/lib/query.ts'
import { registrarServiceWorker } from '@/shared/offline/registrar-sw.ts'
import './index.css'
import './styles/motion.css'
import App from './App.tsx'

if (window.location.hostname === '127.0.0.1' || window.location.hostname === '[::1]') {
  const destino = new URL(window.location.href)
  destino.hostname = 'localhost'
  window.location.replace(destino.href)
} else {
  registrarServiceWorker()
  separarCachePorConta()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </StrictMode>,
  )
}

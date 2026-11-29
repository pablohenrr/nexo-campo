import { ouvirSessao, sessaoAtual } from '@/features/auth/session.ts'

const CHAVE_DONO = 'nexo.cache-dono'

/**
 * Registra o service worker (public/sw.js) só no build de produção: no `npm run dev` ele atrapalharia
 * o recarregamento do Vite. O navegador só aceita service worker em HTTPS ou em localhost.
 */
export function registrarServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => conferirDono())
      .catch(() => {
        // Sem service worker o sistema funciona igual, só não abre sem internet.
      })
  })

  ouvirSessao(conferirDono)
}

/**
 * As leituras guardadas para uso offline são da conta que as abriu. Ao sair, ou quando outra conta
 * entra no mesmo aparelho, o cache da API é apagado.
 */
function conferirDono() {
  const atual = sessaoAtual()?.usuarioId ?? null
  const dono = lerDono()
  if (dono === atual) return
  if (dono != null) limparCacheDaApi()
  try {
    if (atual) localStorage.setItem(CHAVE_DONO, atual)
    else localStorage.removeItem(CHAVE_DONO)
  } catch {
    // Armazenamento bloqueado: o cache é limpo de novo na próxima troca.
  }
}

function lerDono(): string | null {
  try {
    return localStorage.getItem(CHAVE_DONO)
  } catch {
    return null
  }
}

function limparCacheDaApi() {
  navigator.serviceWorker.controller?.postMessage('limpar-api')
  // Sem controlador ativo (primeira visita), o próprio app apaga.
  if ('caches' in window) {
    void caches.keys().then((nomes) =>
      Promise.all(nomes.filter((nome) => nome.startsWith('nexo-api-')).map((nome) => caches.delete(nome))),
    )
  }
}

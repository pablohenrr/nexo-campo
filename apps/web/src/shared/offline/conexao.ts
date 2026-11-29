import { useSyncExternalStore } from 'react'

function ouvir(avisar: () => void) {
  window.addEventListener('online', avisar)
  window.addEventListener('offline', avisar)
  return () => {
    window.removeEventListener('online', avisar)
    window.removeEventListener('offline', avisar)
  }
}

/**
 * Se o aparelho diz que tem rede. `true` não garante que a API responde: o envio ainda trata a falha
 * e guarda o rascunho quando a requisição não sai.
 */
export function useConexao(): boolean {
  return useSyncExternalStore(ouvir, () => navigator.onLine, () => true)
}

/** Identificador aleatório. `crypto.randomUUID` só existe em HTTPS/localhost; no IP da rede local, não. */
export function novoId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

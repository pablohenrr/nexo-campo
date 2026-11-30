import { QueryClient } from '@tanstack/react-query'
import { ouvirSessao, sessaoAtual } from '@/features/auth/session.ts'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
})

/**
 * As chaves das consultas (fazendas, alertas, mensagens…) não levam a conta. Quando outra conta entra
 * na mesma aba, ou a pessoa sai, o que a conta anterior carregou não pode aparecer nem por um instante:
 * o cache é esvaziado. Renovar a sessão da mesma conta mantém o cache.
 */
export function separarCachePorConta(client: QueryClient = queryClient) {
  let dono = sessaoAtual()?.usuarioId ?? null
  return ouvirSessao(() => {
    const atual = sessaoAtual()?.usuarioId ?? null
    if (atual === dono) return
    dono = atual
    void client.cancelQueries()
    client.clear()
  })
}

// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it } from 'vitest'
import { definirSessao } from '@/features/auth/session.ts'
import { separarCachePorConta } from '@/shared/lib/query.ts'
import type { Sessao } from '@/shared/types/auth.ts'

const ana: Sessao = { token: 't1', usuarioId: 'u1', nome: 'Ana', email: 'ana@example.com', perfil: 'PRODUTOR' }
const bruno: Sessao = { token: 't2', usuarioId: 'u2', nome: 'Bruno', email: 'bruno@example.com', perfil: 'PRODUTOR' }

let parar: (() => void) | undefined

afterEach(() => {
  parar?.()
  parar = undefined
  definirSessao(null)
})

describe('separarCachePorConta', () => {
  it('limpa os alertas da conta anterior quando outra conta entra', () => {
    definirSessao(ana)
    const client = new QueryClient()
    parar = separarCachePorConta(client)
    client.setQueryData(['alertas-climaticos'], { naoLidos: 2, eventos: [] })

    definirSessao(bruno)

    expect(client.getQueryData(['alertas-climaticos'])).toBeUndefined()
  })

  it('mantém as fazendas quando a mesma conta renova a sessão', () => {
    definirSessao(ana)
    const client = new QueryClient()
    parar = separarCachePorConta(client)
    client.setQueryData(['fazendas'], [{ id: 'f1' }])

    definirSessao({ ...ana, token: 't1-renovado' })

    expect(client.getQueryData(['fazendas'])).toEqual([{ id: 'f1' }])
  })
})

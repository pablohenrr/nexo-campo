// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { definirSessao } from '@/features/auth/session.ts'
import { enviarRelato, sincronizarRascunhos } from '@/features/messages/envio.ts'
import { ApiError, api } from '@/shared/lib/api.ts'
import { listarRascunhos, removerRascunho } from '@/shared/offline/rascunhos.ts'

vi.mock('@/shared/lib/api.ts', () => ({
  ApiError: class ApiError extends Error {
    status: number
    constructor(status: number, mensagem: string) {
      super(mensagem)
      this.status = status
    }
  },
  api: vi.fn(),
}))

const mockApi = vi.mocked(api)
let online = true

function chaveDe(chamada: number): string {
  const init = mockApi.mock.calls[chamada][1] as RequestInit
  return (init.headers as Record<string, string>)['Idempotency-Key']
}

beforeEach(() => {
  online = true
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
  definirSessao({ token: 't', usuarioId: 'u1', nome: 'Ana', email: 'ana@example.com', perfil: 'PRODUTOR' })
})

afterEach(async () => {
  for (const rascunho of await listarRascunhos('u1')) await removerRascunho(rascunho.id, 'u1')
  definirSessao(null)
  vi.clearAllMocks()
})

describe('envio de relato', () => {
  it('envia na hora quando há conexão, com chave de envio', async () => {
    mockApi.mockResolvedValueOnce({ id: 'm1' })

    const resultado = await enviarRelato({ texto: 'plantei soja', arquivo: null })

    expect(resultado.situacao).toBe('enviado')
    expect(chaveDe(0)).toMatch(/^[0-9a-f-]{36}$/)
    expect(await listarRascunhos('u1')).toHaveLength(0)
  })

  it('guarda no aparelho sem internet, sem chamar a API', async () => {
    online = false

    const resultado = await enviarRelato({ texto: 'vi lagarta', arquivo: null })

    expect(resultado.situacao).toBe('guardado')
    expect(mockApi).not.toHaveBeenCalled()
    expect((await listarRascunhos('u1')).map((item) => item.texto)).toEqual(['vi lagarta'])
  })

  it('guarda quando a requisição não sai e reenvia com a mesma chave', async () => {
    mockApi.mockRejectedValueOnce(new ApiError(0, 'A API não respondeu.'))
    await enviarRelato({ texto: 'colhi', arquivo: null })
    const [guardado] = await listarRascunhos('u1')

    mockApi.mockResolvedValueOnce({ id: 'm1' })
    const enviados = await sincronizarRascunhos()

    expect(enviados).toBe(1)
    expect(chaveDe(1)).toBe(guardado.id)
    expect(chaveDe(0)).toBe(guardado.id)
    expect(await listarRascunhos('u1')).toHaveLength(0)
  })

  it('erro de conteúdo marca o rascunho e não derruba os outros', async () => {
    online = false
    await enviarRelato({ texto: 'primeiro', arquivo: null })
    await enviarRelato({ texto: 'segundo', arquivo: null })
    online = true
    mockApi.mockRejectedValueOnce(new ApiError(400, 'Envie um texto')).mockResolvedValueOnce({ id: 'm2' })

    const enviados = await sincronizarRascunhos()

    expect(enviados).toBe(1)
    const restantes = await listarRascunhos('u1')
    expect(restantes.map((item) => [item.texto, item.situacao, item.erro])).toEqual([['primeiro', 'falhou', 'Envie um texto']])
  })

  it('para na primeira falha de rede e mantém a fila', async () => {
    online = false
    await enviarRelato({ texto: 'a', arquivo: null })
    await enviarRelato({ texto: 'b', arquivo: null })
    online = true
    mockApi.mockRejectedValueOnce(new ApiError(0, 'sem rede'))

    expect(await sincronizarRascunhos()).toBe(0)
    expect(mockApi).toHaveBeenCalledTimes(1)
    expect((await listarRascunhos('u1')).map((item) => item.situacao)).toEqual(['pendente', 'pendente'])
  })

  it('não envia rascunho de outra conta', async () => {
    online = false
    await enviarRelato({ texto: 'da Ana', arquivo: null })
    definirSessao({ token: 't2', usuarioId: 'u2', nome: 'Bruno', email: 'bruno@example.com', perfil: 'PRODUTOR' })
    online = true

    expect(await sincronizarRascunhos()).toBe(0)
    expect(mockApi).not.toHaveBeenCalled()
  })
})

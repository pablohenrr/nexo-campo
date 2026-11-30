// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { definirSessao } from '@/features/auth/session.ts'
import { MessagesPage } from '@/features/messages/components/messages-page.tsx'
import { enviarRelato } from '@/features/messages/envio.ts'
import type { Rascunho } from '@/shared/offline/rascunhos.ts'

vi.mock('@/features/diagnosis/api.ts', () => ({ listarMensagens: vi.fn(async () => []) }))
vi.mock('@/features/diagnosis/components/gravador-audio.tsx', () => ({ GravadorAudio: () => null }))
vi.mock('@/features/messages/envio.ts', () => ({
  enviarRelato: vi.fn(),
  sincronizarRascunhos: vi.fn(async () => undefined),
  tentarDeNovo: vi.fn(async () => undefined),
}))

let fila: Rascunho[] = []
const ouvintesDaFila = new Set<() => void>()
vi.mock('@/shared/offline/rascunhos.ts', async () => {
  const { useSyncExternalStore } = await import('react')
  return {
    removerRascunho: vi.fn(),
    useRascunhos: () =>
      useSyncExternalStore(
        (ouvir: () => void) => {
          ouvintesDaFila.add(ouvir)
          return () => ouvintesDaFila.delete(ouvir)
        },
        () => fila,
      ),
  }
})

const rascunho = {
  id: 'r1',
  usuarioId: 'u1',
  texto: 'Vi lagarta no Talhão 01',
  situacao: 'pendente',
  criadoEm: '2026-11-29T10:00:00-03:00',
} as unknown as Rascunho

let online = false
const aviso = 'Sem conexão: o relato ficou guardado e sai quando a internet voltar.'

function mudarFila(proxima: Rascunho[]) {
  fila = proxima
  ouvintesDaFila.forEach((ouvir) => ouvir())
}

function mudarConexao(valor: boolean) {
  online = valor
  window.dispatchEvent(new Event(valor ? 'online' : 'offline'))
}

async function guardarSemConexao() {
  vi.mocked(enviarRelato).mockImplementation(async () => {
    mudarFila([rascunho])
    return { situacao: 'guardado' } as Awaited<ReturnType<typeof enviarRelato>>
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <MessagesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  fireEvent.change(screen.getByLabelText('Relato'), { target: { value: 'Vi lagarta no Talhão 01' } })
  await act(async () => {
    fireEvent.submit(screen.getByLabelText('Relato').closest('form')!)
  })
  expect(screen.getByText(aviso)).toBeTruthy()
}

beforeEach(() => {
  online = false
  fila = []
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
  Element.prototype.scrollIntoView = () => {}
  definirSessao({ token: 't', usuarioId: 'u1', nome: 'Ana', email: 'ana@example.com', perfil: 'PRODUTOR' })
})

afterEach(() => {
  cleanup()
  definirSessao(null)
  vi.clearAllMocks()
})

describe('aviso de relato guardado', () => {
  it('some quando a conexão volta', async () => {
    await guardarSemConexao()

    act(() => mudarConexao(true))

    expect(screen.queryByText(aviso)).toBeNull()
  })

  it('some quando a fila de rascunhos esvazia', async () => {
    await guardarSemConexao()

    act(() => mudarFila([]))

    expect(screen.queryByText(aviso)).toBeNull()
  })
})

// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarFazenda } from '@/features/farms/api.ts'
import { CreateFarmModal } from '@/features/farms/components/create-farm-modal.tsx'
import type { Coordenada } from '@/features/farms/types/index.ts'

vi.mock('@/features/farms/api.ts', () => ({ criarFazenda: vi.fn(), atualizarFazenda: vi.fn() }))
vi.mock('@/features/farms/geocoding.ts', () => ({
  buscaDisponivel: false,
  buscarEndereco: vi.fn(),
  MapTilerError: class MapTilerError extends Error {},
}))

// O mapa real (MapLibre) não roda no jsdom: um botão marca o quadrado de ~113 ha usado nos testes de área.
const quadrado: Coordenada[] = [
  { latitude: -23.3, longitude: -51.17 },
  { latitude: -23.3, longitude: -51.16 },
  { latitude: -23.31, longitude: -51.16 },
  { latitude: -23.31, longitude: -51.17 },
]
vi.mock('@/features/farms/components/farm-outline-map.tsx', () => ({
  FarmOutlineMap: ({ onAdicionar }: { onAdicionar: (pino: Coordenada) => void }) => (
    <button type="button" onClick={() => quadrado.forEach((pino) => onAdicionar(pino))}>
      marcar quadrado
    </button>
  ),
}))

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function close() {
    this.open = false
  }
  vi.mocked(criarFazenda).mockResolvedValue({ id: 'f1' } as Awaited<ReturnType<typeof criarFazenda>>)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function abrir() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CreateFarmModal open onClose={() => {}} onCreated={() => {}} />
    </QueryClientProvider>,
  )
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Fazenda Teste' } })
  fireEvent.click(screen.getByRole('button', { name: 'marcar quadrado' }))
}

describe('avisos de área no cadastro da fazenda', () => {
  it('área informada muito diferente da desenhada pede um segundo clique', async () => {
    abrir()
    fireEvent.change(screen.getByLabelText('Área total em hectares (opcional)'), { target: { value: '500' } })

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Cadastrar fazenda' })))

    expect(criarFazenda).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toContain('está muito diferente da informada (500,0 ha)')

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Salvar mesmo assim' })))

    expect(criarFazenda).toHaveBeenCalledWith(expect.objectContaining({ areaTotalHectares: 500 }))
  })

  it('área coerente salva no primeiro clique', async () => {
    abrir()
    fireEvent.change(screen.getByLabelText('Área total em hectares (opcional)'), { target: { value: '115' } })

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Cadastrar fazenda' })))

    expect(criarFazenda).toHaveBeenCalledWith(expect.objectContaining({ areaTotalHectares: 115 }))
    expect(screen.queryByRole('button', { name: 'Salvar mesmo assim' })).toBeNull()
  })
})

// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { api } from '@/shared/lib/api.ts'
import { LEITURA_MS } from '@/features/news/mesa.ts'
import { NewsPage } from '@/features/news/components/news-page.tsx'

vi.mock('@/shared/lib/api.ts', () => ({
  ApiError: class ApiError extends Error {},
  api: vi.fn(),
}))

const mockApi = vi.mocked(api)

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.useRealTimers()
})

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/noticias?janela=24h']}>
        <NewsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('NewsPage', () => {
  it('shows a short card and a link, with the feed text as text', async () => {
    mockApi.mockImplementation((path: string) => {
      if (path.startsWith('/api/noticias')) {
        return Promise.resolve({
          janela: '24h',
          veiculos: ['Canal Rural', 'Agrolink', 'Mapa'],
          itens: [
            {
              id: 'n1',
              resumo: 'A soja subiu hoje. <script>alert(1)</script>',
              veiculo: 'Canal Rural',
              meio: 'TEXTO',
              publicadoEm: '2026-11-27T10:00:00Z',
              url: 'https://www.canalrural.com.br/soja',
            },
          ],
        })
      }
      return Promise.reject(new Error(path))
    })

    const view = renderPage()

    expect(await screen.findByText(/A soja subiu hoje/)).not.toBeNull()
    expect(screen.getByText('O que saiu no agro. A mais nova fica no topo.')).not.toBeNull()
    expect(screen.getAllByText('Canal Rural').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Agrolink' })).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Mapa' })).not.toBeNull()
    expect(screen.queryByText(/Texto|Áudio|Vídeo/)).toBeNull()
    expect(screen.queryByText('Na sua lavoura.')).toBeNull()
    expect(screen.queryByRole('combobox', { name: /Fazenda/ })).toBeNull()
    expect(view.container.querySelector('script')).toBeNull()
    const link = screen.getByRole('link', { name: 'Abrir a notícia' })
    expect(link.getAttribute('href')).toBe('https://www.canalrural.com.br/soja')
    expect(screen.queryByRole('link', { name: /Alertas/ })).toBeNull()
  })

  it('keeps one card when two outlets tell the same story', async () => {
    mockApi.mockImplementation((path: string) => {
      if (path.startsWith('/api/noticias')) {
        return Promise.resolve({
          janela: '24h',
          veiculos: ['Canal Rural', 'Conab'],
          itens: [
            {
              id: 'canal',
              grupo: 'canal',
              resumo: 'A Conab recebeu a delegação chinesa.',
              veiculo: 'Canal Rural',
              meio: 'TEXTO',
              publicadoEm: '2026-11-27T18:00:00Z',
              url: 'https://www.canalrural.com.br/china',
              outras: ['Conab'],
            },
            {
              id: 'conab',
              grupo: 'canal',
              resumo: 'Delegação chinesa discute agricultura digital.',
              veiculo: 'Conab',
              meio: 'TEXTO',
              publicadoEm: '2026-11-27T16:00:00Z',
              url: 'https://www.gov.br/conab/pt-br/assuntos/noticias/china',
              outras: ['Canal Rural'],
            },
          ],
        })
      }
      return Promise.reject(new Error(path))
    })

    renderPage()

    expect(await screen.findByText('A Conab recebeu a delegação chinesa.')).not.toBeNull()
    expect(screen.getByText('Também em Conab')).not.toBeNull()
    expect(screen.queryByText('Delegação chinesa discute agricultura digital.')).toBeNull()
    expect(screen.getByText('1 item neste recorte')).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Conab' }))

    expect(screen.getByText('Delegação chinesa discute agricultura digital.')).not.toBeNull()
    expect(screen.getByText('Também em Canal Rural')).not.toBeNull()
    expect(screen.queryByText('A Conab recebeu a delegação chinesa.')).toBeNull()
  })

  it('keeps the open screen and adds the newer item on each read', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'], shouldAdvanceTime: true })
    let vezes = 0
    mockApi.mockImplementation((path: string) => {
      if (!path.startsWith('/api/noticias')) return Promise.reject(new Error(path))
      vezes += 1
      const antiga = {
        id: 'antiga',
        resumo: 'A colheita antiga segue.',
        veiculo: 'Agrolink',
        meio: 'TEXTO',
        publicadoEm: '2026-11-27T12:00:00Z',
        url: 'https://www.agrolink.com.br/antiga',
      }
      const nova = {
        id: 'nova',
        resumo: 'A chuva nova chegou.',
        veiculo: 'Canal Rural',
        meio: 'TEXTO',
        publicadoEm: '2026-11-27T14:00:00Z',
        url: 'https://www.canalrural.com.br/nova',
      }
      const tardia = {
        id: 'tardia',
        resumo: 'O leite tardio subiu.',
        veiculo: 'Mapa',
        meio: 'TEXTO',
        publicadoEm: '2026-11-27T20:00:00Z',
        url: 'https://www.gov.br/agricultura/leite',
      }
      if (vezes === 1) return Promise.resolve({ janela: '24h', veiculos: ['Canal Rural', 'Agrolink', 'Mapa'], itens: [antiga] })
      if (vezes === 2) return Promise.resolve({ janela: '24h', veiculos: ['Canal Rural', 'Agrolink', 'Mapa'], itens: [nova, antiga] })
      return Promise.resolve({ janela: '24h', veiculos: ['Canal Rural', 'Agrolink', 'Mapa'], itens: [tardia, nova, antiga] })
    })

    renderPage()

    expect(await screen.findByText('A colheita antiga segue.')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Agrolink' }))
    expect(screen.getByRole('button', { name: 'Agrolink' }).getAttribute('aria-pressed')).toBe('true')

    await vi.advanceTimersByTimeAsync(LEITURA_MS)

    expect(screen.getByText('A colheita antiga segue.')).not.toBeNull()
    expect(screen.queryByText('A chuva nova chegou.')).toBeNull()
    expect(screen.getByRole('button', { name: 'Agrolink' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Todos' }))

    expect(screen.getByText('A chuva nova chegou.')).not.toBeNull()
    expect(screen.getByText('A colheita antiga segue.')).not.toBeNull()

    await vi.advanceTimersByTimeAsync(LEITURA_MS * 6)

    expect(screen.getByText('O leite tardio subiu.')).not.toBeNull()
    expect(screen.getByText('A colheita antiga segue.')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Todos' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('hides the clock only for outlets that publish a day without an hour', async () => {
    mockApi.mockImplementation((path: string) => {
      if (!path.startsWith('/api/noticias')) return Promise.reject(new Error(path))
      return Promise.resolve({
        janela: '24h',
        veiculos: ['CNA', 'Embrapa', 'Mapa', 'Conab', 'Canal Rural'],
        itens: [
          item('cna', 'CNA', '2026-11-26T00:00:00-03:00', 'A CNA publicou no dia 26.'),
          item('embrapa', 'Embrapa', '2026-11-27T00:00:00-03:00', 'A Embrapa publicou no dia 27.'),
          item('mapa', 'Mapa', '2026-11-25T00:00:00-03:00', 'O Mapa publicou no dia 25.'),
          item('conab', 'Conab', '2026-11-27T18:55:00-03:00', 'A Conab publicou às 18h55.'),
          item('canal', 'Canal Rural', '2026-11-27T18:29:00-03:00', 'O Canal Rural publicou às 18h29.'),
        ],
      })
    })

    renderPage()

    expect((await screen.findByText('A CNA publicou no dia 26.')).closest('li')?.textContent).toContain('26/11/2026')
    expect(linha('A CNA publicou no dia 26.')).not.toMatch(/\d{2}:\d{2}/)
    expect(linha('A Embrapa publicou no dia 27.')).toContain('27/11/2026')
    expect(linha('A Embrapa publicou no dia 27.')).not.toMatch(/\d{2}:\d{2}/)
    expect(linha('O Mapa publicou no dia 25.')).toContain('25/11/2026')
    expect(linha('O Mapa publicou no dia 25.')).not.toMatch(/\d{2}:\d{2}/)
    expect(linha('A Conab publicou às 18h55.')).toContain('18:55')
    expect(linha('O Canal Rural publicou às 18h29.')).toContain('18:29')
  })
})

function item(id: string, veiculo: string, publicadoEm: string, resumo: string) {
  return {
    id,
    resumo,
    veiculo,
    meio: 'TEXTO',
    publicadoEm,
    url: `https://www.example.com/${id}`,
  }
}

function linha(resumo: string) {
  return screen.getByText(resumo).closest('li')?.textContent ?? ''
}

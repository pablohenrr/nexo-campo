// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { LEITURA_ALERTAS_MS } from '@/features/weather/api.ts'
import { WeatherAlertBell } from '@/features/weather/components/weather-alert-bell.tsx'
import { WeatherAlertsPage } from '@/features/weather/components/weather-alerts-page.tsx'
import { api } from '@/shared/lib/api.ts'

vi.mock('@/shared/lib/api.ts', () => ({
  ApiError: class ApiError extends Error {},
  api: vi.fn(),
}))

const mockApi = vi.mocked(api)

const fazenda = {
  id: 'f1',
  nome: 'Fazenda Santa Luzia',
  descricao: null,
  municipio: 'Uberaba',
  estado: 'MG',
  areaTotalHectares: null,
  latitude: -19.7,
  longitude: -47.9,
  contorno: null,
}

const chuva = {
  id: 'chuva-1',
  categoria: 'CHUVA',
  fonte: 'OPEN_METEO',
  frase: 'NEXO Campo: chuva intensa prevista em Fazenda Santa Luzia nas próximas 24h. Evite pulverizar.',
  texto: null,
  inicio: '2099-06-02T08:00:00-03:00',
  fim: '2099-06-02T18:00:00-03:00',
  lido: false,
  fazendas: [{ id: 'f1', nome: 'Fazenda Santa Luzia' }],
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.useRealTimers()
})

function comoLatin1(valor: string) {
  const bytes = new TextEncoder().encode(valor)
  return Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')
}

function renderPage(path = '/alertas') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <WeatherAlertsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('WeatherAlertsPage', () => {
  it('coloca o aviso real no horário e mostra a frase', async () => {
    mockApi.mockImplementation((path: string) => {
      if (path === '/api/fazendas') return Promise.resolve([fazenda])
      if (path === '/api/alertas-climaticos') return Promise.resolve({ naoLidos: 1, eventos: [chuva] })
      if (path === '/api/fazendas/f1/alertas-climaticos') {
        return Promise.resolve({ fazendaId: 'f1', raioKm: 30, categorias: ['CHUVA', 'VENTO'], frequencia: 'POR_EVENTO' })
      }
      return Promise.reject(new Error(path))
    })

    renderPage()

    expect(await screen.findByRole('heading', { name: chuva.frase })).toBeTruthy()
    expect(document.querySelector('p.text-alerta')?.textContent).not.toMatch(/INMET|Open-Meteo/)
    expect(screen.getByRole('button', { name: /Depois/ }).textContent).toContain('Evite pulverizar.')
    expect(screen.getByRole('button', { name: /^Agora/ }).textContent).toContain('Nada previsto')

    fireEvent.click(screen.getByRole('button', { name: /^Agora/ }))
    expect(screen.getByRole('heading', { name: 'Nada entra neste horário.' })).toBeTruthy()
  })

  it('mostra o texto do INMET com os acentos', async () => {
    const aviso = {
      ...chuva,
      fonte: 'INMET',
      texto: comoLatin1('Risco de alagamentos em áreas de risco. Queda de energia elétrica.'),
    }
    mockApi.mockImplementation((path: string) => {
      if (path === '/api/fazendas') return Promise.resolve([fazenda])
      if (path === '/api/alertas-climaticos') return Promise.resolve({ naoLidos: 1, eventos: [aviso] })
      if (path === '/api/fazendas/f1/alertas-climaticos') {
        return Promise.resolve({ fazendaId: 'f1', raioKm: 30, categorias: ['CHUVA'], frequencia: 'POR_EVENTO' })
      }
      return Promise.reject(new Error(path))
    })

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Ler o texto do INMET' }))
    expect(screen.getByText('Risco de alagamentos em áreas de risco. Queda de energia elétrica.')).toBeTruthy()
    expect(screen.queryByText(/Ã/)).toBeNull()
  })

  it('marca a chuva aberta quando há outra chuva no mesmo horário', async () => {
    const leve = {
      ...chuva,
      id: 'chuva-leve',
      fonte: 'INMET',
      texto: 'Acumulado de Chuva INMET publica aviso. Chuva entre 20 e 30 mm/h.',
    }
    const forte = {
      ...chuva,
      id: 'chuva-forte',
      fonte: 'INMET',
      texto: 'Acumulado de Chuva INMET publica aviso. Chuva entre 30 a 60 mm/h.',
    }
    mockApi.mockImplementation((path: string) => {
      if (path === '/api/fazendas') return Promise.resolve([fazenda])
      if (path === '/api/alertas-climaticos') return Promise.resolve({ naoLidos: 2, eventos: [leve, forte] })
      if (path === '/api/fazendas/f1/alertas-climaticos') {
        return Promise.resolve({ fazendaId: 'f1', raioKm: 30, categorias: ['CHUVA'], frequencia: 'POR_EVENTO' })
      }
      return Promise.reject(new Error(path))
    })

    renderPage()

    const chips = () => screen.getAllByRole('button').filter((botao) => botao.textContent === 'Chuva')
    await screen.findByRole('heading', { name: chuva.frase })
    const [aberta, outra] = chips()
    expect(aberta.getAttribute('aria-pressed')).toBe('true')
    expect(outra.getAttribute('aria-pressed')).toBe('false')
    expect(chips().every((botao) => !botao.textContent?.includes('mm/h'))).toBe(true)

    fireEvent.click(outra)

    const [primeira, segunda] = chips()
    expect(primeira.getAttribute('aria-pressed')).toBe('false')
    expect(segunda.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('Acumulado de Chuva · 30 a 60 mm/h')).toBeTruthy()
  })

  it('diminui o sino e tira o aviso da lista ao marcar como visto', async () => {
    const vento = {
      ...chuva,
      id: 'vento-1',
      categoria: 'VENTO',
      frase: 'NEXO Campo: vento forte previsto em Fazenda Santa Luzia nas próximas 24h.',
    }
    const lidos = new Set<string>()
    mockApi.mockImplementation((path: string) => {
      if (path === '/api/fazendas') return Promise.resolve([fazenda])
      if (path.endsWith('/leitura')) {
        lidos.add(path.split('/')[3] ?? '')
        return Promise.resolve(undefined)
      }
      if (path === '/api/alertas-climaticos') {
        const eventos = [chuva, vento].map((evento) => ({ ...evento, lido: lidos.has(evento.id) }))
        return Promise.resolve({ naoLidos: eventos.filter((evento) => !evento.lido).length, eventos })
      }
      if (path === '/api/fazendas/f1/alertas-climaticos') {
        return Promise.resolve({ fazendaId: 'f1', raioKm: 30, categorias: ['CHUVA', 'VENTO'], frequencia: 'POR_EVENTO' })
      }
      return Promise.reject(new Error(path))
    })

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <WeatherAlertBell />
          <WeatherAlertsPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Avisos, 2 alertas não lidos' }))
    const lista = screen.getByRole('region', { name: 'Avisos' })
    expect(lista.textContent).toContain('Chuva')
    expect(lista.textContent).toContain('Vento')

    fireEvent.click(screen.getByRole('button', { name: 'Marcar como visto' }))

    expect((await screen.findByRole('button', { name: 'Avisos, 1 alerta não lido' })).textContent).toContain('1')
    expect(screen.getByRole('region', { name: 'Avisos' }).textContent).not.toContain('Chuva')
    expect(screen.getByRole('region', { name: 'Avisos' }).textContent).toContain('Vento')

    fireEvent.click(screen.getByRole('button', { name: 'Vento' }))
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como visto' }))

    const sino = await screen.findByRole('button', { name: 'Avisos' })
    expect(sino.textContent).not.toMatch(/\d/)
    expect(screen.getByRole('region', { name: 'Avisos' }).textContent).toContain('Nenhum aviso novo.')
  })

  it('mostra o aviso novo na grade sem recarregar a página', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'], shouldAdvanceTime: true })
    let vezes = 0
    mockApi.mockImplementation((path: string) => {
      if (path === '/api/fazendas') return Promise.resolve([fazenda])
      if (path === '/api/alertas-climaticos') {
        vezes += 1
        return Promise.resolve({ naoLidos: vezes === 1 ? 0 : 1, eventos: vezes === 1 ? [] : [chuva] })
      }
      if (path === '/api/fazendas/f1/alertas-climaticos') {
        return Promise.resolve({ fazendaId: 'f1', raioKm: 30, categorias: ['CHUVA', 'VENTO'], frequencia: 'POR_EVENTO' })
      }
      return Promise.reject(new Error(path))
    })

    renderPage()

    expect(await screen.findByRole('heading', { name: 'Tudo quieto por aqui.' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /^Depois/ }).textContent).toContain('Nada previsto')

    await vi.advanceTimersByTimeAsync(LEITURA_ALERTAS_MS)

    expect(await screen.findByRole('heading', { name: chuva.frase })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Depois/ }).textContent).toContain('Evite pulverizar.')
  })

  it('confirma quando a preferência é salva', async () => {
    mockApi.mockImplementation((path: string) => {
      if (path === '/api/fazendas') return Promise.resolve([fazenda])
      if (path === '/api/alertas-climaticos') return Promise.resolve({ naoLidos: 0, eventos: [] })
      if (path === '/api/fazendas/f1/alertas-climaticos') {
        return Promise.resolve({ fazendaId: 'f1', raioKm: 30, categorias: ['CHUVA', 'VENTO'], frequencia: 'POR_EVENTO' })
      }
      return Promise.reject(new Error(path))
    })

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'O que eu quero receber' }))
    expect(screen.queryByRole('status')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Salvar preferência' }))

    expect((await screen.findByRole('status')).textContent).toBe('Preferência salva.')
  })

  it('abre a fazenda e o aviso indicados no link', async () => {
    const outra = {
      id: 'f2',
      nome: 'Fazenda Cambuhy',
      descricao: null,
      municipio: 'Matão',
      estado: 'SP',
      areaTotalHectares: null,
      latitude: -21.6,
      longitude: -48.4,
      contorno: null,
    }
    const vento = {
      ...chuva,
      id: 'vento-2',
      categoria: 'VENTO',
      frase: 'NEXO Campo: vento forte previsto em Fazenda Cambuhy nas próximas 24h.',
      fazendas: [{ id: 'f2', nome: 'Fazenda Cambuhy' }],
    }
    mockApi.mockImplementation((path: string) => {
      if (path === '/api/fazendas') return Promise.resolve([fazenda, outra])
      if (path === '/api/alertas-climaticos') return Promise.resolve({ naoLidos: 2, eventos: [chuva, vento] })
      if (path === '/api/fazendas/f1/alertas-climaticos' || path === '/api/fazendas/f2/alertas-climaticos') {
        const fazendaId = path.includes('/f2/') ? 'f2' : 'f1'
        return Promise.resolve({ fazendaId, raioKm: 30, categorias: ['CHUVA', 'VENTO'], frequencia: 'POR_EVENTO' })
      }
      return Promise.reject(new Error(path))
    })

    renderPage('/alertas?fazenda=f2&aviso=vento-2')

    expect(await screen.findByRole('heading', { name: vento.frase })).toBeTruthy()
    expect(
      screen.getByText('Avisos oficiais do INMET. Previsão das próximas 24 h por Open-Meteo.com, licença CC BY 4.0.'),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Fazenda Cambuhy' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Fazenda Santa Luzia' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.queryByRole('heading', { name: chuva.frase })).toBeNull()
  })
})

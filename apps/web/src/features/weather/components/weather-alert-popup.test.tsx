// @vitest-environment jsdom

import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { definirSessao } from '@/features/auth/session.ts'
import { LEITURA_ALERTAS_MS } from '@/features/weather/api.ts'
import { armarEstreia, MARCOS_ESTREIA_MS } from '@/features/weather/estreia-alertas.ts'
import { horaCurta } from '@/features/weather/turno.ts'
import { WeatherAlertBell } from '@/features/weather/components/weather-alert-bell.tsx'
import { ESPERA_POPUP_LOGIN_MS, WeatherAlertPopup } from '@/features/weather/components/weather-alert-popup.tsx'
import { api } from '@/shared/lib/api.ts'

vi.mock('@/shared/lib/api.ts', () => ({
  ApiError: class ApiError extends Error {},
  api: vi.fn(),
}))

const mockApi = vi.mocked(api)

const chuva = {
  id: 'chuva-nova',
  categoria: 'CHUVA',
  fonte: 'INMET',
  frase: 'NEXO Campo: chuva intensa prevista em Fazenda Cambuhy nas próximas 24h. Evite pulverizar.',
  texto: null,
  inicio: '2099-06-02T08:00:00-03:00',
  fim: '2099-06-02T18:00:00-03:00',
  lido: false,
  fazendas: [{ id: 'f1', nome: 'Fazenda Cambuhy' }],
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function close() {
    this.open = false
  }
})

afterEach(() => {
  cleanup()
  definirSessao(null)
  localStorage.clear()
  sessionStorage.clear()
  vi.clearAllMocks()
  vi.useRealTimers()
})

function renderEm(path: string, node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('WeatherAlertPopup', () => {
  it('abre o aviso novo fora da tela de alertas', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'], shouldAdvanceTime: true })
    let vezes = 0
    mockApi.mockImplementation((path: string) => {
      if (path !== '/api/alertas-climaticos') return Promise.reject(new Error(path))
      vezes += 1
      if (vezes === 1) return Promise.resolve({ naoLidos: 0, eventos: [] })
      return Promise.resolve({ naoLidos: 1, eventos: [chuva] })
    })

    renderEm('/', <WeatherAlertPopup />)

    await vi.waitFor(() => expect(mockApi).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('heading', { name: chuva.frase })).toBeNull()

    await vi.advanceTimersByTimeAsync(LEITURA_ALERTAS_MS)

    expect(await screen.findByRole('heading', { name: chuva.frase })).toBeTruthy()
    const dialog = document.querySelector('dialog')
    expect(dialog?.textContent).toContain(`Chuva · ${horaCurta(chuva.inicio)}`)
    expect(dialog?.textContent).not.toMatch(/INMET|Open-Meteo/)
    expect(screen.getByRole('link', { name: 'Ver aviso' }).getAttribute('href')).toBe(
      '/alertas?fazenda=f1&aviso=chuva-nova',
    )
  })

  it('não abre o aviso novo quando a tela de alertas já está aberta', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'], shouldAdvanceTime: true })
    let vezes = 0
    mockApi.mockImplementation((path: string) => {
      if (path !== '/api/alertas-climaticos') return Promise.reject(new Error(path))
      vezes += 1
      if (vezes === 1) return Promise.resolve({ naoLidos: 0, eventos: [] })
      return Promise.resolve({ naoLidos: 1, eventos: [chuva] })
    })

    renderEm('/alertas', <WeatherAlertPopup />)

    await vi.waitFor(() => expect(mockApi).toHaveBeenCalledTimes(1))
    await vi.advanceTimersByTimeAsync(LEITURA_ALERTAS_MS)
    await vi.waitFor(() => expect(mockApi.mock.calls.length).toBeGreaterThan(1))

    expect(screen.queryByRole('heading', { name: chuva.frase })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Ver aviso' })).toBeNull()
  })

  it('no login não abre na hora; abre o aviso que já valia depois da espera, uma vez', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'], shouldAdvanceTime: true })
    definirSessao({ token: 't', usuarioId: 'u-login', nome: 'Ana', email: 'ana@nexocampo.local', perfil: 'PRODUTOR' })
    mockApi.mockImplementation((path: string) => {
      if (path !== '/api/alertas-climaticos') return Promise.reject(new Error(path))
      return Promise.resolve({ naoLidos: 1, eventos: [chuva] })
    })

    renderEm('/', <WeatherAlertPopup />)

    await vi.waitFor(() => expect(mockApi).toHaveBeenCalledTimes(1))
    await vi.advanceTimersByTimeAsync(ESPERA_POPUP_LOGIN_MS - 1000)
    expect(screen.queryByRole('heading', { name: chuva.frase })).toBeNull()

    await vi.advanceTimersByTimeAsync(1000)

    expect(await screen.findByRole('heading', { name: chuva.frase })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Agora não' }))
    cleanup()

    renderEm('/', <WeatherAlertPopup />)
    await vi.waitFor(() => expect(mockApi).toHaveBeenCalledTimes(2))
    await vi.advanceTimersByTimeAsync(ESPERA_POPUP_LOGIN_MS)
    expect(screen.queryByRole('heading', { name: chuva.frase })).toBeNull()
  })

  it('aviso já lido não abre, nem no login nem quando chega depois', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'], shouldAdvanceTime: true })
    definirSessao({ token: 't', usuarioId: 'u-lido', nome: 'Ana', email: 'ana@nexocampo.local', perfil: 'PRODUTOR' })
    const lido = { ...chuva, lido: true }
    const ventoLido = { ...chuva, id: 'vento-lido', categoria: 'VENTO', frase: 'Vento já visto.', lido: true }
    let vezes = 0
    mockApi.mockImplementation((path: string) => {
      if (path !== '/api/alertas-climaticos') return Promise.reject(new Error(path))
      vezes += 1
      return Promise.resolve({ naoLidos: 0, eventos: vezes === 1 ? [lido] : [lido, ventoLido] })
    })

    renderEm('/', <WeatherAlertPopup />)

    await vi.waitFor(() => expect(mockApi).toHaveBeenCalledTimes(1))
    await vi.advanceTimersByTimeAsync(LEITURA_ALERTAS_MS)
    await vi.waitFor(() => expect(mockApi.mock.calls.length).toBeGreaterThan(1))

    expect(screen.queryByRole('heading', { name: chuva.frase })).toBeNull()
    expect(screen.queryByRole('heading', { name: ventoLido.frase })).toBeNull()
  })

  it('com um aviso aberto, o seguinte espera e aparece quando o primeiro fecha', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'], shouldAdvanceTime: true })
    const vento = { ...chuva, id: 'vento-novo', categoria: 'VENTO', frase: 'Vento forte a caminho.' }
    let vezes = 0
    mockApi.mockImplementation((path: string) => {
      if (path !== '/api/alertas-climaticos') return Promise.reject(new Error(path))
      vezes += 1
      if (vezes === 1) return Promise.resolve({ naoLidos: 0, eventos: [] })
      if (vezes === 2) return Promise.resolve({ naoLidos: 1, eventos: [chuva] })
      return Promise.resolve({ naoLidos: 2, eventos: [chuva, vento] })
    })

    renderEm('/', <WeatherAlertPopup />)

    await vi.waitFor(() => expect(mockApi).toHaveBeenCalledTimes(1))
    await vi.advanceTimersByTimeAsync(LEITURA_ALERTAS_MS)
    expect(await screen.findByRole('heading', { name: chuva.frase })).toBeTruthy()

    await vi.advanceTimersByTimeAsync(LEITURA_ALERTAS_MS)
    await vi.waitFor(() => expect(mockApi).toHaveBeenCalledTimes(3))
    expect(screen.getByRole('heading', { name: chuva.frase })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Agora não' }))

    expect(await screen.findByRole('heading', { name: vento.frase })).toBeTruthy()
  })
})

describe('WeatherAlertBell', () => {
  it('abre a lista no lugar da tela de alertas', async () => {
    mockApi.mockImplementation((path: string) => {
      if (path !== '/api/alertas-climaticos') return Promise.reject(new Error(path))
      return Promise.resolve({ naoLidos: 1, eventos: [chuva] })
    })

    renderEm('/noticias', <WeatherAlertBell />)

    const botao = await screen.findByRole('button', { name: 'Avisos, 1 alerta não lido' })
    expect(botao.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('link', { name: 'Abrir a tela de alertas' })).toBeNull()

    fireEvent.click(botao)

    expect(botao.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('Chuva')).toBeTruthy()
    expect(screen.getByText('Fazenda Cambuhy')).toBeTruthy()
    expect(screen.getByText(horaCurta(chuva.inicio))).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Abrir a tela de alertas' }).getAttribute('href')).toBe('/alertas')
  })

  it('mostra a quantidade real e ignora aviso que já terminou', async () => {
    const abertos = Array.from({ length: 10 }, (_, indice) => ({ ...chuva, id: `aberto-${indice}` }))
    const encerrado = {
      ...chuva,
      id: 'encerrado',
      inicio: '2020-01-01T08:00:00-03:00',
      fim: '2020-01-01T18:00:00-03:00',
      fazendas: [{ id: 'f1', nome: 'Fazenda Velha' }],
    }
    mockApi.mockImplementation((path: string) => {
      if (path !== '/api/alertas-climaticos') return Promise.reject(new Error(path))
      return Promise.resolve({ naoLidos: 11, eventos: [...abertos, encerrado] })
    })

    renderEm('/alertas', <WeatherAlertBell />)

    const botao = await screen.findByRole('button', { name: 'Avisos, 10 alertas não lidos' })
    expect(botao.textContent).toContain('10')
    expect(botao.textContent).not.toContain('9+')

    fireEvent.click(botao)

    expect(screen.queryByText('Fazenda Velha')).toBeNull()
  })

  it('treme o sino e mostra 1 quando chega um aviso novo na tela de alertas', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'], shouldAdvanceTime: true })
    let vezes = 0
    mockApi.mockImplementation((path: string) => {
      if (path !== '/api/alertas-climaticos') return Promise.reject(new Error(path))
      vezes += 1
      if (vezes === 1) return Promise.resolve({ naoLidos: 0, eventos: [] })
      return Promise.resolve({ naoLidos: 1, eventos: [chuva] })
    })

    renderEm('/alertas', <WeatherAlertBell />)

    await vi.waitFor(() => expect(mockApi).toHaveBeenCalledTimes(1))
    expect(document.querySelector('.sino-treme')).toBeNull()
    expect(screen.queryByRole('button', { name: /não lido/ })).toBeNull()

    await vi.advanceTimersByTimeAsync(LEITURA_ALERTAS_MS)

    expect(await screen.findByRole('button', { name: 'Avisos, 1 alerta não lido' })).toBeTruthy()
    expect(document.querySelector('.sino-treme')).toBeTruthy()
  })

  it('solta o primeiro lote aos poucos e abre o aviso de cada um que entra', async () => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
      shouldAdvanceTime: true,
    })
    definirSessao({
      token: 'token',
      usuarioId: 'usuario-novo',
      nome: 'Ana',
      email: 'ana@nexocampo.local',
      perfil: 'PRODUTOR',
    })
    armarEstreia('usuario-novo')
    const vento = { ...chuva, id: 'vento-novo', categoria: 'VENTO', frase: 'Vento forte a caminho.' }
    mockApi.mockImplementation((path: string) => {
      if (path !== '/api/alertas-climaticos') return Promise.reject(new Error(path))
      return Promise.resolve({ naoLidos: 2, eventos: [chuva, vento] })
    })

    renderEm('/', (
      <>
        <WeatherAlertBell />
        <WeatherAlertPopup />
      </>
    ))

    expect(await screen.findByRole('button', { name: 'Avisos' })).toBeTruthy()
    await vi.waitFor(() => expect(mockApi).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('heading', { name: chuva.frase })).toBeNull()

    await vi.advanceTimersByTimeAsync(MARCOS_ESTREIA_MS[0])

    expect(await screen.findByRole('button', { name: 'Avisos, 1 alerta não lido' })).toBeTruthy()
    expect(document.querySelector('.sino-treme')).toBeTruthy()
    expect(await screen.findByRole('heading', { name: chuva.frase })).toBeTruthy()

    await vi.advanceTimersByTimeAsync(MARCOS_ESTREIA_MS[1] - MARCOS_ESTREIA_MS[0])

    expect(await screen.findByRole('button', { name: 'Avisos, 2 alertas não lidos' })).toBeTruthy()
  })

  it('abre a lista também dentro da tela de alertas, sem o atalho de sair', async () => {
    mockApi.mockImplementation((path: string) => {
      if (path !== '/api/alertas-climaticos') return Promise.reject(new Error(path))
      return Promise.resolve({ naoLidos: 1, eventos: [chuva] })
    })

    renderEm('/alertas', <WeatherAlertBell />)

    fireEvent.click(await screen.findByRole('button', { name: 'Avisos, 1 alerta não lido' }))

    expect(screen.getByText('Chuva')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Abrir a tela de alertas' })).toBeNull()
  })
})

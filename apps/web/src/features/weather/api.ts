import type { AlertasClimaticos, PreferenciaAlerta } from '@/features/weather/types.ts'
import { api } from '@/shared/lib/api.ts'

export const alertasClimaticosKey = ['alertas-climaticos'] as const
export const LEITURA_ALERTAS_MS = 60_000

export function listarAlertasClimaticos() {
  return api<AlertasClimaticos>('/api/alertas-climaticos')
}

export function comLeitura(atual: AlertasClimaticos | undefined, id: string) {
  if (!atual) return atual
  let mudou = false
  const eventos = atual.eventos.map((evento) => {
    if (evento.id !== id || evento.lido) return evento
    mudou = true
    return { ...evento, lido: true }
  })
  if (!mudou) return atual
  return { ...atual, eventos, naoLidos: eventos.filter((evento) => !evento.lido).length }
}

export function marcarAlertaLido(id: string) {
  return api<void>(`/api/alertas-climaticos/${id}/leitura`, { method: 'POST' })
}

export function lerPreferenciaAlerta(fazendaId: string) {
  return api<PreferenciaAlerta>(`/api/fazendas/${fazendaId}/alertas-climaticos`)
}

export function salvarPreferenciaAlerta(fazendaId: string, body: Omit<PreferenciaAlerta, 'fazendaId'>) {
  return api<PreferenciaAlerta>(`/api/fazendas/${fazendaId}/alertas-climaticos`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

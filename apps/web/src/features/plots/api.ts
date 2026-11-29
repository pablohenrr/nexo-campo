import type { Talhao, TalhaoRequest } from '@/features/plots/types.ts'
import { api } from '@/shared/lib/api.ts'

export function listarTalhoes(fazendaId: string) {
  return api<Talhao[]>(`/api/fazendas/${fazendaId}/talhoes`)
}

export function criarTalhao(fazendaId: string, body: TalhaoRequest) {
  return api<Talhao>(`/api/fazendas/${fazendaId}/talhoes`, { method: 'POST', body: JSON.stringify(body) })
}

export function atualizarTalhao(fazendaId: string, talhaoId: string, body: TalhaoRequest) {
  return api<Talhao>(`/api/fazendas/${encodeURIComponent(fazendaId)}/talhoes/${encodeURIComponent(talhaoId)}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

export function apagarTalhao(fazendaId: string, talhaoId: string) {
  return api<void>(`/api/fazendas/${encodeURIComponent(fazendaId)}/talhoes/${encodeURIComponent(talhaoId)}`, {
    method: 'DELETE',
  })
}

import type { Atividade, AtividadeRequest } from '@/features/activities/types/index.ts'
import { api } from '@/shared/lib/api.ts'

export function listarAtividades(talhaoId: string) {
  return api<Atividade[]>(`/api/talhoes/${talhaoId}/atividades`)
}

export function criarAtividade(talhaoId: string, body: AtividadeRequest) {
  return api<Atividade>(`/api/talhoes/${talhaoId}/atividades`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function atualizarAtividade(talhaoId: string, atividadeId: string, body: AtividadeRequest) {
  return api<Atividade>(`/api/talhoes/${encodeURIComponent(talhaoId)}/atividades/${encodeURIComponent(atividadeId)}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

export function apagarAtividade(talhaoId: string, atividadeId: string) {
  return api<void>(`/api/talhoes/${encodeURIComponent(talhaoId)}/atividades/${encodeURIComponent(atividadeId)}`, {
    method: 'DELETE',
  })
}

import type { Fazenda, FazendaRequest } from '@/features/farms/types/index.ts'
import { api } from '@/shared/lib/api.ts'

export function listarFazendas() {
  return api<Fazenda[]>('/api/fazendas')
}

export function criarFazenda(body: FazendaRequest) {
  return api<Fazenda>('/api/fazendas', { method: 'POST', body: JSON.stringify(body) })
}

export function atualizarFazenda(id: string, body: FazendaRequest) {
  return api<Fazenda>(`/api/fazendas/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) })
}

export function apagarFazenda(id: string) {
  return api<void>(`/api/fazendas/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

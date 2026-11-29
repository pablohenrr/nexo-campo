import type { CulturaSuportada, Diagnostico, Evidencia, TipoEvidencia } from '@/features/evidence/types.ts'
import { api, apiArquivo } from '@/shared/lib/api.ts'

export function listarEvidencias(talhaoId: string) {
  return api<Evidencia[]>(`/api/talhoes/${encodeURIComponent(talhaoId)}/evidencias`)
}

export function enviarEvidencia(talhaoId: string, tipo: TipoEvidencia, arquivo: File) {
  const body = new FormData()
  body.set('tipo', tipo)
  body.set('arquivo', arquivo)
  return api<Evidencia>(`/api/talhoes/${encodeURIComponent(talhaoId)}/evidencias`, { method: 'POST', body })
}

export function baixarEvidencia(evidenciaId: string) {
  return apiArquivo(`/api/evidencias/${encodeURIComponent(evidenciaId)}/arquivo`)
}

export function listarDiagnosticos(talhaoId: string) {
  return api<Diagnostico[]>(`/api/talhoes/${encodeURIComponent(talhaoId)}/diagnosticos`)
}

export function analisarFoto(evidenciaId: string, cultura: string | null) {
  return api<Diagnostico>(`/api/evidencias/${encodeURIComponent(evidenciaId)}/diagnosticos`, {
    method: 'POST',
    body: JSON.stringify({ cultura }),
  })
}

export function listarCulturasSuportadas() {
  return api<CulturaSuportada[]>('/api/diagnosticos/catalogo')
}

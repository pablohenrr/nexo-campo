import type { JanelaNoticias, Noticias } from '@/features/news/types.ts'
import { api } from '@/shared/lib/api.ts'

export function noticiasKey(janela: JanelaNoticias) {
  return ['noticias', janela] as const
}

export function listarNoticias(janela: JanelaNoticias) {
  const params = new URLSearchParams({ janela })
  return api<Noticias>(`/api/noticias?${params}`)
}

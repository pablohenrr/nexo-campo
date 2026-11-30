import type { Noticia } from '@/features/news/types.ts'

/** Enquanto a mesa estiver aberta, a leitura nova entra no topo neste intervalo. */
export const LEITURA_MS = 5 * 60 * 1000

export function incorporarNoticias(atuais: Noticia[], chegando: Noticia[]) {
  const porId = new Map(atuais.map((item) => [item.id, item]))
  const grupoNaTela = new Map<string, string>()
  for (const item of chegando) {
    const existente = porId.get(item.id)
    if (existente) grupoNaTela.set(item.grupo || item.id, existente.grupo || existente.id)
  }

  let mudou = false
  for (const item of chegando) {
    if (porId.has(item.id)) continue
    const grupo = grupoNaTela.get(item.grupo || item.id) ?? item.grupo
    porId.set(item.id, grupo === item.grupo ? item : { ...item, grupo })
    mudou = true
  }
  if (!mudou) return atuais

  return [...porId.values()].sort(
    (a, b) => Date.parse(b.publicadoEm) - Date.parse(a.publicadoEm) || a.id.localeCompare(b.id),
  )
}

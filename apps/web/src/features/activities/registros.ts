import type { Atividade, Ocorrencia } from '@/features/activities/types/index.ts'
import type { Talhao } from '@/features/farms/types/index.ts'

export type LinhaAtividade = { atividade: Atividade; talhao: Talhao }
export type LinhaOcorrencia = { ocorrencia: Ocorrencia; talhao: Talhao }
export type Grupo<T> = { mes: string; itens: T[] }

/** Junta as listas por talhão (mesma ordem de `talhoes`), mais recentes primeiro. */
export function juntarAtividades(talhoes: Talhao[], porTalhao: Array<Atividade[] | undefined>): LinhaAtividade[] {
  return talhoes
    .flatMap((talhao, indice) => (porTalhao[indice] ?? []).map((atividade) => ({ atividade, talhao })))
    .sort((a, b) => b.atividade.dataAtividade.localeCompare(a.atividade.dataAtividade))
}

export function juntarOcorrencias(talhoes: Talhao[], porTalhao: Array<Ocorrencia[] | undefined>): LinhaOcorrencia[] {
  return talhoes
    .flatMap((talhao, indice) => (porTalhao[indice] ?? []).map((ocorrencia) => ({ ocorrencia, talhao })))
    .sort(
      (a, b) =>
        b.ocorrencia.dataObservacao.localeCompare(a.ocorrencia.dataObservacao) ||
        b.ocorrencia.criadaEm.localeCompare(a.ocorrencia.criadaEm),
    )
}

/** Agrupa por mês (AAAA-MM) preservando a ordem recebida. */
export function agruparPorMes<T>(itens: T[], dataDe: (item: T) => string): Grupo<T>[] {
  const grupos: Grupo<T>[] = []
  for (const item of itens) {
    const mes = dataDe(item).slice(0, 7)
    const ultimo = grupos[grupos.length - 1]
    if (ultimo?.mes === mes) ultimo.itens.push(item)
    else grupos.push({ mes, itens: [item] })
  }
  return grupos
}

export function custoTotal(linhas: LinhaAtividade[]): number {
  return linhas.reduce((soma, linha) => soma + (linha.atividade.custo ?? 0), 0)
}

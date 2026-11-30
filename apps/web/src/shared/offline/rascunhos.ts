import { useSyncExternalStore } from 'react'

/**
 * Relatos guardados no aparelho enquanto não há internet. Ficam no IndexedDB (aguenta foto e áudio),
 * separados por usuário, e saem daqui só depois que a API confirma o recebimento.
 */
export type SituacaoRascunho = 'pendente' | 'enviando' | 'falhou'

export type Rascunho = {
  /** Também é a chave de envio: o reenvio do mesmo rascunho não duplica o registro na API. */
  id: string
  usuarioId: string
  texto: string | null
  arquivo: Blob | null
  nomeArquivo: string | null
  tipoArquivo: string | null
  criadoEm: string
  situacao: SituacaoRascunho
  erro: string | null
}

const BANCO = 'nexo-campo'
const LOJA = 'rascunhos'

// Sem IndexedDB (testes, navegador restrito) os rascunhos ficam só na memória desta aba.
const memoria = new Map<string, Rascunho>()
let banco: Promise<IDBDatabase | null> | null = null

function abrir(): Promise<IDBDatabase | null> {
  if (banco) return banco
  banco = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null)
      return
    }
    const pedido = indexedDB.open(BANCO, 1)
    pedido.onupgradeneeded = () => {
      const loja = pedido.result.createObjectStore(LOJA, { keyPath: 'id' })
      loja.createIndex('usuarioId', 'usuarioId')
    }
    pedido.onsuccess = () => resolve(pedido.result)
    pedido.onerror = () => resolve(null)
  })
  return banco
}

function concluir<T>(pedido: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    pedido.onsuccess = () => resolve(pedido.result)
    pedido.onerror = () => reject(pedido.error)
  })
}

async function loja(modo: IDBTransactionMode) {
  const db = await abrir()
  return db ? db.transaction(LOJA, modo).objectStore(LOJA) : null
}

export async function guardarRascunho(rascunho: Rascunho): Promise<void> {
  const destino = await loja('readwrite')
  if (destino) await concluir(destino.put(rascunho))
  else memoria.set(rascunho.id, rascunho)
  await recarregar(rascunho.usuarioId)
}

export async function listarRascunhos(usuarioId: string): Promise<Rascunho[]> {
  const origem = await loja('readonly')
  const todos = origem
    ? await concluir(origem.index('usuarioId').getAll(usuarioId) as IDBRequest<Rascunho[]>)
    : [...memoria.values()].filter((item) => item.usuarioId === usuarioId)
  return todos.sort((a, b) => a.criadoEm.localeCompare(b.criadoEm))
}

export async function atualizarRascunho(id: string, usuarioId: string, mudanca: Partial<Rascunho>): Promise<void> {
  const atual = (await listarRascunhos(usuarioId)).find((item) => item.id === id)
  if (!atual) return
  await guardarRascunho({ ...atual, ...mudanca, id, usuarioId })
}

export async function removerRascunho(id: string, usuarioId: string): Promise<void> {
  const destino = await loja('readwrite')
  if (destino) await concluir(destino.delete(id))
  else memoria.delete(id)
  await recarregar(usuarioId)
}

// Retrato em memória para a interface, atualizado a cada gravação.
let retrato: { usuarioId: string | null; itens: Rascunho[] } = { usuarioId: null, itens: [] }
const ouvintes = new Set<() => void>()

export async function recarregar(usuarioId: string | null): Promise<void> {
  const itens = usuarioId ? await listarRascunhos(usuarioId) : []
  retrato = { usuarioId, itens }
  ouvintes.forEach((avisar) => avisar())
}

function inscrever(avisar: () => void) {
  ouvintes.add(avisar)
  return () => ouvintes.delete(avisar)
}

export function useRascunhos(usuarioId: string | null): Rascunho[] {
  const atual = useSyncExternalStore(inscrever, () => retrato, () => retrato)
  return atual.usuarioId === usuarioId ? atual.itens : []
}

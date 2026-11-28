import { turnoDoEvento } from '@/features/weather/turno.ts'

const CHAVE = 'nexo.estreia-alertas'

/** O primeiro aviso espera o raio da fazenda assentar. Os seguintes chegam em intervalos irregulares. */
export const MARCOS_ESTREIA_MS = [20_000, 75_000, 160_000, 300_000, 480_000]

const PASSO_MS = 90_000
const TETO_MS = 12 * 60 * 1000
const JANELA_ARMADA_MS = 30 * 60 * 1000

type Estreia = {
  usuarioId: string
  armadaEm: number
  lote: string[] | null
  loteEm: number | null
  concluida: boolean
}

export type EventoDaEstreia = {
  id: string
  lido: boolean
  inicio: string
  fim: string | null
}

export function armarEstreia(usuarioId: string, agora = Date.now()) {
  const atual = ler(usuarioId)
  if (atual) return
  gravar({ usuarioId, armadaEm: agora, lote: null, loteEm: null, concluida: false })
}

export function idsParaEstreia(eventos: EventoDaEstreia[]) {
  return eventos
    .filter((evento) => !evento.lido && turnoDoEvento(evento.inicio, evento.fim) != null)
    .sort((a, b) => new Date(b.inicio).getTime() - new Date(a.inicio).getTime())
    .map((evento) => evento.id)
}

/** Guarda o primeiro lote de avisos vigentes. Os que chegarem depois entram na hora. */
export function observarLote(usuarioId: string, ids: string[], agora = Date.now()) {
  const atual = sincronizar(usuarioId, agora)
  if (!atual || atual.concluida || atual.lote || ids.length === 0) return
  gravar({ ...atual, lote: ids, loteEm: agora })
}

export function idsOcultos(usuarioId: string, agora = Date.now()) {
  const atual = sincronizar(usuarioId, agora)
  if (!atual?.lote || atual.loteEm == null || atual.concluida) return new Set<string>()
  const liberados = quantidade(agora - atual.loteEm)
  if (liberados >= atual.lote.length) return new Set<string>()
  return new Set(atual.lote.slice(liberados))
}

export function idsDoLote(usuarioId: string) {
  const atual = ler(usuarioId)
  if (!atual?.lote || atual.concluida) return new Set<string>()
  return new Set(atual.lote)
}

export function proximaLiberacao(usuarioId: string, agora = Date.now()) {
  const atual = ler(usuarioId)
  if (!atual?.lote || atual.loteEm == null || atual.concluida) return null
  const decorrido = agora - atual.loteEm
  if (decorrido >= TETO_MS) return null
  const liberados = quantidade(decorrido)
  if (liberados >= atual.lote.length) return null
  const marco = liberados < MARCOS_ESTREIA_MS.length
    ? MARCOS_ESTREIA_MS[liberados]
    : MARCOS_ESTREIA_MS[MARCOS_ESTREIA_MS.length - 1] + (liberados - MARCOS_ESTREIA_MS.length + 1) * PASSO_MS
  return atual.loteEm + Math.min(marco, TETO_MS)
}

function sincronizar(usuarioId: string, agora: number) {
  const atual = ler(usuarioId)
  if (!atual || atual.concluida) return atual
  if (!atual.lote) {
    if (agora - atual.armadaEm <= JANELA_ARMADA_MS) return atual
    return concluir(atual)
  }
  if (atual.loteEm == null) return atual
  const decorrido = agora - atual.loteEm
  const liberados = quantidade(decorrido)
  if (decorrido >= TETO_MS || liberados >= atual.lote.length) return concluir(atual)
  return atual
}

function concluir(atual: Estreia) {
  const proxima = { ...atual, concluida: true }
  gravar(proxima)
  return proxima
}

function quantidade(decorrido: number) {
  let total = MARCOS_ESTREIA_MS.filter((marco) => decorrido >= marco).length
  if (total === MARCOS_ESTREIA_MS.length) {
    const ultimo = MARCOS_ESTREIA_MS[MARCOS_ESTREIA_MS.length - 1]
    total += Math.floor((decorrido - ultimo) / PASSO_MS)
  }
  return total
}

function ler(usuarioId: string): Estreia | null {
  try {
    const bruto = localStorage.getItem(`${CHAVE}.${usuarioId}`)
    if (!bruto) return null
    const valor = JSON.parse(bruto) as Estreia
    if (valor.usuarioId !== usuarioId || typeof valor.armadaEm !== 'number') return null
    return valor
  } catch {
    return null
  }
}

function gravar(estreia: Estreia) {
  localStorage.setItem(`${CHAVE}.${estreia.usuarioId}`, JSON.stringify(estreia))
}

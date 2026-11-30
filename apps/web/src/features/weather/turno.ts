import type { AlertaClimatico, CategoriaAlerta } from '@/features/weather/types.ts'

export type TurnoId = 'agora' | 'tarde' | 'noite' | 'amanha-cedo' | 'amanha-tarde' | 'depois'

export const turnos: { id: TurnoId; label: string }[] = [
  { id: 'agora', label: 'Agora' },
  { id: 'tarde', label: 'Hoje à tarde' },
  { id: 'noite', label: 'Hoje à noite' },
  { id: 'amanha-cedo', label: 'Amanhã cedo' },
  { id: 'amanha-tarde', label: 'Amanhã à tarde' },
  { id: 'depois', label: 'Depois' },
]

const ZONA = 'America/Sao_Paulo'

const peso: Record<CategoriaAlerta, number> = {
  TORNADO: 0,
  TEMPESTADE: 1,
  GRANIZO: 2,
  CHUVA: 3,
  VENTO: 4,
  GEADA: 5,
  UMIDADE_BAIXA: 6,
}

export const acaoDaCategoria: Record<CategoriaAlerta, string> = {
  CHUVA: 'Evite pulverizar.',
  VENTO: 'Vento forte a caminho.',
  TEMPESTADE: 'Recolha equipamentos e pessoas.',
  GRANIZO: 'Proteja a lavoura.',
  GEADA: 'Proteja a lavoura.',
  UMIDADE_BAIXA: 'Umidade baixa a caminho.',
  TORNADO: 'Procure abrigo agora.',
}

export function acaoDoAlerta(categoria: string) {
  return acaoDaCategoria[categoria as CategoriaAlerta] ?? categoria
}

export function turnoDoEvento(inicioIso: string, fimIso: string | null, agora = new Date()): TurnoId | null {
  const inicio = new Date(inicioIso)
  if (Number.isNaN(inicio.getTime())) return null
  const fim = fimIso ? new Date(fimIso) : null
  if (fim && !Number.isNaN(fim.getTime()) && fim.getTime() <= agora.getTime()) return null
  if (inicio.getTime() <= agora.getTime()) return 'agora'

  const hoje = calendario(agora)
  const quando = calendario(inicio)
  if (quando.dia === hoje.dia) {
    if (quando.hora < 12) return 'agora'
    if (quando.hora < 18) return 'tarde'
    return 'noite'
  }
  if (quando.dia === diaSeguinte(hoje.dia)) {
    if (quando.hora < 12) return 'amanha-cedo'
    if (quando.hora < 18) return 'amanha-tarde'
    return 'depois'
  }
  return 'depois'
}

export function grade(eventos: AlertaClimatico[], agora = new Date()) {
  const mapa = new Map<TurnoId, AlertaClimatico[]>()
  for (const turno of turnos) mapa.set(turno.id, [])
  for (const evento of eventos) {
    const turno = turnoDoEvento(evento.inicio, evento.fim, agora)
    if (!turno) continue
    mapa.get(turno)?.push(evento)
  }
  for (const lista of mapa.values()) {
    lista.sort(
      (a, b) =>
        (peso[a.categoria] ?? 9) - (peso[b.categoria] ?? 9) ||
        new Date(a.inicio).getTime() - new Date(b.inicio).getTime(),
    )
  }
  return mapa
}

export function primeiroAviso(mapa: Map<TurnoId, AlertaClimatico[]>) {
  for (const turno of turnos) {
    const lista = mapa.get(turno.id)
    if (lista && lista.length > 0) return lista[0]
  }
  return null
}

export function horaCurta(iso: string, agora = new Date()) {
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return ''
  const hora = new Intl.DateTimeFormat('pt-BR', {
    timeZone: ZONA,
    hour: '2-digit',
    minute: '2-digit',
  }).format(data)
  const dia = calendario(data).dia
  const hoje = calendario(agora).dia
  if (dia === hoje) return hora
  if (dia === diaSeguinte(hoje)) return `amanhã, ${hora}`
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: ZONA,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(data)
}

function calendario(data: Date) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: ZONA,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(data)
      .map((parte) => [parte.type, parte.value]),
  )
  const hora = Number(partes.hour)
  return {
    dia: `${partes.year}-${partes.month}-${partes.day}`,
    hora: hora === 24 ? 0 : hora,
  }
}

function diaSeguinte(dia: string) {
  const [ano, mes, data] = dia.split('-').map(Number)
  const seguinte = new Date(Date.UTC(ano, mes - 1, data + 1))
  const mesTexto = String(seguinte.getUTCMonth() + 1).padStart(2, '0')
  const diaTexto = String(seguinte.getUTCDate()).padStart(2, '0')
  return `${seguinte.getUTCFullYear()}-${mesTexto}-${diaTexto}`
}

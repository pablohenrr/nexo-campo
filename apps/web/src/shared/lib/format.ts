const hectaresFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

export function hectares(value: number | null | undefined): string {
  if (value == null) return 'Sem área'
  return `${hectaresFormat.format(value)} ha`
}

export function dataCurta(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split('-')
  if (!year || !month || !day) return iso
  return `${day}/${month}/${year}`
}

export function inicialDoNome(nome: string): string {
  const letter = nome.trim().charAt(0)
  return letter ? letter.toLocaleUpperCase('pt-BR') : '?'
}

const atividades: Record<string, string> = {
  PLANTIO: 'Plantio',
  ADUBACAO: 'Adubação',
  PULVERIZACAO: 'Pulverização',
  IRRIGACAO: 'Irrigação',
  CAPINA: 'Capina',
  COLHEITA: 'Colheita',
  MONITORAMENTO: 'Monitoramento',
  MANUTENCAO: 'Manutenção',
  OUTRO: 'Outro',
}

export function rotuloAtividade(tipo: string): string {
  return atividades[tipo.toUpperCase()] ?? tipo
}

const categorias: Record<string, string> = {
  PRAGA: 'Praga',
  DOENCA: 'Doença',
  PLANTA_DANINHA: 'Planta daninha',
  DEFICIENCIA_NUTRICIONAL: 'Deficiência nutricional',
  CLIMA: 'Clima',
  OUTRO: 'Outro',
}

export function rotuloCategoria(categoria: string): string {
  return categorias[categoria] ?? categoria
}

const moedaFormat = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function moeda(valor: number): string {
  return moedaFormat.format(valor)
}

export function rotuloSeveridade(valor: string): string {
  if (valor === 'ALTA') return 'Alta'
  if (valor === 'MEDIA') return 'Média'
  return 'Baixa'
}

/** "novembro de 2026", para agrupar registros por mês. */
export function mesDoAno(iso: string): string {
  const [ano, mes] = iso.slice(0, 7).split('-').map(Number)
  if (!ano || !mes) return iso
  return new Date(Date.UTC(ano, mes - 1, 15)).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function dataHora(iso: string): string {
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return iso
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })
}

/** Data de hoje no fuso do aparelho, no formato do campo date (AAAA-MM-DD). */
export function hojeIso(): string {
  const agora = new Date()
  return new Date(agora.getTime() - agora.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

export function tamanhoArquivo(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
}

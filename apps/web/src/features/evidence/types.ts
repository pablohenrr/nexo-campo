export type TipoEvidencia = 'FOTO' | 'VIDEO' | 'AUDIO' | 'DOCUMENTO'

export type Evidencia = {
  id: string
  talhaoId: string
  tipo: TipoEvidencia
  nomeOriginal: string
  tipoConteudo: string
  tamanhoBytes: number
  criadaEm: string
}

export type ResultadoDiagnostico = 'DOENCA_PROVAVEL' | 'SAUDAVEL' | 'INCONCLUSIVO'

export type Diagnostico = {
  id: string
  talhaoId: string
  evidenciaId: string
  cultura: string | null
  nomeCultura: string | null
  doenca: string | null
  nomeDoenca: string | null
  resultado: ResultadoDiagnostico
  confianca: number | null
  modelo: string
  simulado: boolean
  sintomas: string | null
  recomendacao: string | null
  criadoEm: string
}

export type CulturaSuportada = {
  id: string
  nome: string
  doencas: Array<{ id: string; nome: string }>
}

/** Tipo da evidência pelo arquivo escolhido. A API confere a assinatura do conteúdo de novo. */
export function tipoDoArquivo(arquivo: File): TipoEvidencia | null {
  if (arquivo.type.startsWith('image/')) return 'FOTO'
  if (arquivo.type.startsWith('audio/')) return 'AUDIO'
  if (arquivo.type.startsWith('video/')) return 'VIDEO'
  if (arquivo.type === 'application/pdf') return 'DOCUMENTO'
  return null
}

export const rotuloTipoEvidencia: Record<TipoEvidencia, string> = {
  FOTO: 'Foto',
  VIDEO: 'Vídeo',
  AUDIO: 'Áudio',
  DOCUMENTO: 'Documento',
}

/** Frase curta do resultado, sem apresentar hipótese como diagnóstico confirmado. */
export function fraseDoDiagnostico(diagnostico: Diagnostico): string {
  if (diagnostico.resultado === 'SAUDAVEL') return 'Sem sinal de doença'
  if (diagnostico.resultado === 'INCONCLUSIVO') return 'Leitura inconclusiva'
  return `${diagnostico.nomeDoenca ?? 'Doença'} provável`
}

export function porcentagem(confianca: number | null): string {
  return confianca == null ? '' : `${Math.round(confianca * 100)}%`
}

export function tomDoResultado(diagnostico: Diagnostico): string {
  if (diagnostico.resultado === 'DOENCA_PROVAVEL') return 'text-perigo'
  if (diagnostico.resultado === 'SAUDAVEL') return 'text-sadio'
  return 'text-alerta'
}

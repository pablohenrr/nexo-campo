import type { Coordenada } from '@/features/farms/types/index.ts'

// Mesmo raio médio usado em FarmBoundary.EARTH_RADIUS_M, para a tela mostrar o que será salvo.
const RAIO_TERRA_M = 6_371_008.8

/**
 * Área do contorno em hectares, com a mesma fórmula geodésica do backend (FarmBoundary.areaHectares).
 * Serve para mostrar ao produtor o que será salvo quando ele não informa a área.
 */
export function areaEmHectares(pinos: Coordenada[]): number | null {
  if (pinos.length < 3) return null
  let soma = 0
  for (let i = 0; i < pinos.length; i++) {
    const atual = pinos[i]
    const proximo = pinos[(i + 1) % pinos.length]
    const lon1 = (atual.longitude * Math.PI) / 180
    const lon2 = (proximo.longitude * Math.PI) / 180
    const lat1 = (atual.latitude * Math.PI) / 180
    const lat2 = (proximo.latitude * Math.PI) / 180
    soma += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2))
  }
  return Math.abs((soma * RAIO_TERRA_M * RAIO_TERRA_M) / 2) / 10_000
}

/** Abaixo deste zoom um clique cobre centenas de metros: o canto não cairia na cerca. */
export const ZOOM_MINIMO_PINOS = 10
export const AREA_MAXIMA_PLAUSIVEL_HA = 100_000
export const DIFERENCA_MAXIMA = 0.2

export const MENSAGEM_ZOOM = 'Aproxime o mapa para marcar os cantos.'

export function podeMarcarCanto(zoom: number): boolean {
  return zoom >= ZOOM_MINIMO_PINOS
}

const formatoHa = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/**
 * Avisos antes de salvar. Não bloqueiam: a pessoa pode confirmar e salvar mesmo assim.
 * `informada` é o campo opcional (null quando vazio).
 */
export function avisosDeArea(desenhada: number | null, informada: number | null): string[] {
  const avisos: string[] = []
  if (desenhada == null) return avisos
  if (desenhada > AREA_MAXIMA_PLAUSIVEL_HA) {
    avisos.push(
      `A área desenhada (${formatoHa.format(desenhada)} ha) é grande demais para uma fazenda. ` +
        'Aproxime o mapa e confira os cantos.',
    )
  }
  if (informada != null && informada > 0 && Math.abs(desenhada - informada) / informada > DIFERENCA_MAXIMA) {
    avisos.push(
      `A área desenhada (${formatoHa.format(desenhada)} ha) está muito diferente da informada ` +
        `(${formatoHa.format(informada)} ha). Confira o contorno.`,
    )
  }
  return avisos
}

/** Lê "120,5" ou "120.5". Vazio vira null; texto inválido vira NaN. */
export function lerHectares(texto: string): number | null {
  const limpo = texto.trim().replace(/\s/g, '')
  if (!limpo) return null
  const normalizado = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo
  return /^\d+(\.\d+)?$/.test(normalizado) ? Number(normalizado) : Number.NaN
}

/** Cores distintas no satélite. O branco fica com o talhão; o dourado, com o talhão selecionado. */
const paleta = [
  '#10B981',
  '#F59E0B',
  '#38BDF8',
  '#F43F5E',
  '#A78BFA',
  '#FB923C',
  '#2DD4BF',
  '#E879F9',
  '#A3E635',
  '#60A5FA',
  '#FB7185',
  '#22D3EE',
  '#FBBF24',
  '#818CF8',
  '#34D399',
] as const

/** A ordem da lista da conta define a cor, então as 15 primeiras fazendas não repetem. */
export function corDaFazenda(indice: number): string {
  const tamanho = paleta.length
  const posicao = ((indice % tamanho) + tamanho) % tamanho
  return paleta[posicao] ?? paleta[0]
}

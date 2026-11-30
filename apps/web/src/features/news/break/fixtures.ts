import type { JanelaNoticias, Noticia, Noticias } from '@/features/news/types.ts'

export type Cenario = 'demo' | 'pior' | 'vazio' | 'um' | 'cheio' | 'erro'

const RESUMO = 280
const VEICULO = 80
const URL = 500

export function cenarioDeDados(valor: string | null): Cenario | null {
  if (!import.meta.env.DEV) return null
  if (valor === 'demo' || valor === 'pior' || valor === 'vazio' || valor === 'um' || valor === 'cheio' || valor === 'erro') {
    return valor
  }
  return null
}

const FONTES = ['Canal Rural', 'Agrolink', 'Notícias Agrícolas', 'YouTube', 'Embrapa', 'Mapa', 'Conab', 'CNA']

function pacote(janela: JanelaNoticias, itens: Noticia[]): Noticias {
  return { janela, veiculos: FONTES, itens }
}

export function noticiasDoCenario(cenario: Cenario, janela: JanelaNoticias): Noticias {
  if (cenario === 'vazio' || cenario === 'erro') return pacote(janela, [])
  if (cenario === 'um') {
    return pacote(janela, [noticia('um-1', 'A soja subiu hoje no médio-norte.', 'Canal Rural', 'TEXTO', '2026-11-27T05:00:00.000Z', 'https://example.com/soja')])
  }
  if (cenario === 'cheio') return pacote(janela, Array.from({ length: 40 }, (_, indice) => boletim(indice)))
  if (cenario === 'demo') return pacote(janela, noticiasDemo())
  return pacote(janela, noticiasPiores())
}

function noticiasDemo(): Noticia[] {
  return [
    noticia('d1', 'A soja subiu hoje no médio-norte de Mato Grosso.', 'Canal Rural', 'TEXTO', '2026-11-27T05:00:00.000Z', 'https://example.com/soja'),
    noticia('d2', 'Café em Minas segurou o preço na abertura.', 'Agrolink', 'TEXTO', '2026-11-26T18:00:00.000Z', 'https://example.com/cafe'),
    noticia('d3', 'O boletim de áudio falou de chuva irregular.', 'Notícias Agrícolas', 'AUDIO', '2026-11-26T12:00:00.000Z', 'https://example.com/audio'),
    noticia('d4', 'O vídeo mostrou a colheita do milho safrinha.', 'YouTube', 'VIDEO', '2026-11-25T15:00:00.000Z', 'https://example.com/video'),
  ]
}

function noticiasPiores(): Noticia[] {
  const token = 'complexohelmintosporiosedoenzimas'
  const longa = `${encher('A soja em Mato Grosso fechou em alta, com chuva irregular no médio-norte e fila nos armazéns de Sorriso.', RESUMO - token.length)}${token}`
  const veiculo = cortar('NoticiasAgricolasDoCentroOesteEDaAmazoniaLegalEmBoletimDiarioDoCerradoPublicadoNaSemana', VEICULO)
  return [
    noticia('p1', longa, 'Canal Rural', 'TEXTO', '2026-11-27T05:00:00.000Z', 'https://example.com/soja'),
    noticia('p2', 'A soja subiu. <script>alert(1)</script> &amp; **bold**', 'Agrolink', 'TEXTO', '2026-11-27T04:00:00.000Z', 'https://example.com/script'),
    noticia('p3', 'Preço da saca\nsegunda linha do boletim', 'Canal Rural', 'TEXTO', '2026-11-27T03:00:00.000Z', 'https://example.com/linha'),
    noticia('p4', 'O boletim longo ocupou a coluna do veículo.', veiculo, 'AUDIO', '2026-11-27T02:00:00.000Z', 'https://example.com/audio'),
    noticia('p5', 'O link do veículo é longo demais para mostrar por inteiro.', 'Globo Rural', 'VIDEO', '2026-11-27T01:00:00.000Z', encher('https://example.com/noticias/soja-mato-grosso-safra-2026/', URL)),
    noticia('p6', 'Este item veio sem endereço seguro.', 'Canal Rural', 'TEXTO', '2026-11-26T22:00:00.000Z', 'http://example.com/soja'),
    noticia('p7', 'Soja.', 'A', 'TEXTO', '2026-11-26T20:00:00.000Z', 'https://example.com/curta'),
    noticia('p8', 'Previsão publicada com data no futuro.', 'Canal Rural', 'TEXTO', '2026-12-15T15:00:00.000Z', 'https://example.com/futuro'),
    noticia('p9', 'Data que o feed não conseguiu ler.', 'Agrolink', 'TEXTO', 'amanha', 'https://example.com/invalida'),
    noticia('p10', 'Registro antigo que chegou com data zero.', 'Canal Rural', 'TEXTO', '1970-01-01T00:00:00.000Z', 'https://example.com/epoca'),
    noticia('p11', 'Fechou o ano no fuso da costa oeste.', 'Agrolink', 'TEXTO', '2025-12-31T23:30:00-08:00', 'https://example.com/fuso'),
    noticia('p12', '', 'Canal Rural', 'TEXTO', '2026-11-26T18:00:00.000Z', 'https://example.com/vazio'),
    noticia('p13', 'Soja.', 'Podcast do agro com entrevista longa de mercado e clima', 'AUDIO', '2026-11-26T16:00:00.000Z', 'https://example.com/podcast'),
  ]
}

function boletim(indice: number): Noticia {
  const veiculos = ['Canal Rural', 'Agrolink', 'Notícias Agrícolas']
  const hora = new Date(Date.UTC(2026, 10, 27, 5, 0, 0) - indice * 60 * 60 * 1000).toISOString()
  return noticia(
    `cheio-${indice}`,
    indice < 2 ? 'A soja subiu hoje no médio-norte.' : `Boletim ${indice + 1}: chuva no médio-norte e preço da soja estável.`,
    veiculos[indice % veiculos.length]!,
    'TEXTO',
    hora,
    `https://example.com/boletim-${indice + 1}`,
  )
}

function noticia(id: string, resumo: string, veiculo: string, meio: Noticia['meio'], publicadoEm: string, url: string): Noticia {
  return { id, resumo, veiculo, meio, publicadoEm, url }
}

function cortar(texto: string, limite: number) {
  return texto.length <= limite ? texto : texto.slice(0, limite)
}

function encher(texto: string, limite: number) {
  const miolo = texto.trim()
  if (miolo.length >= limite) return miolo.slice(0, limite)
  let saida = miolo
  while (saida.length < limite) {
    const pedaco = ` ${miolo}`
    saida += pedaco.slice(0, limite - saida.length)
  }
  return saida
}

export type JanelaNoticias = '24h' | '7d'

export type Noticia = {
  id: string
  resumo: string
  veiculo: string
  meio: 'TEXTO' | 'AUDIO' | 'VIDEO'
  publicadoEm: string
  url: string
  grupo?: string
  outras?: string[]
}

export type Noticias = {
  janela: JanelaNoticias
  veiculos: string[]
  itens: Noticia[]
}

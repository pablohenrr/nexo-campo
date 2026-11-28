import { nomeCategoria } from '@/features/weather/types.ts'

export function textoLegivel(valor: string) {
  const umaVez = reparar(valor)
  return umaVez === valor ? umaVez : reparar(umaVez)
}

function reparar(valor: string) {
  if (!mojibake(valor) || !cabeEmLatin1(valor)) return valor
  const bytes = Uint8Array.from(valor, (caractere) => caractere.charCodeAt(0))
  const lido = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  if (lido.includes('\uFFFD') || lido === valor) return valor
  return lido
}

function mojibake(valor: string) {
  for (let i = 0; i < valor.length - 1; i++) {
    const atual = valor.charCodeAt(i)
    const proximo = valor.charCodeAt(i + 1)
    if ((atual === 0xc3 || atual === 0xc2) && proximo >= 0x80 && proximo <= 0xbf) return true
  }
  return false
}

export function rotulosDosAvisos(eventos: { id: string; categoria: string; texto: string | null }[]) {
  return eventos.map((evento) => {
    const texto = textoLegivel(evento.texto?.trim() ?? '')
    const detalhe = [tituloDe(texto, evento.categoria), faixaDe(texto)].filter(Boolean).join(' · ')
    return { id: evento.id, nome: nomeCategoria(evento.categoria), detalhe }
  })
}

function tituloDe(texto: string, categoria: string) {
  if (!texto) return ''
  const antes = texto.split(/\s+INMET\b/i)[0]?.trim().replace(/[.:\s]+$/, '') ?? ''
  if (!antes) return ''
  const curto = antes.length > 42 ? `${antes.slice(0, 40).trim()}…` : antes
  if (curto.localeCompare(nomeCategoria(categoria), 'pt-BR', { sensitivity: 'base' }) === 0) return ''
  return curto
}

function faixaDe(texto: string) {
  const match = texto.match(/(\d+\s*(?:e|a)\s*\d+\s*mm\/h)/i)
  return match ? match[1].replace(/\s+/g, ' ') : ''
}

function cabeEmLatin1(valor: string) {
  for (let i = 0; i < valor.length; i++) {
    if (valor.charCodeAt(i) > 0xff) return false
  }
  return true
}

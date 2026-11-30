import { describe, expect, it } from 'vitest'
import { textoLegivel } from '@/features/weather/texto.ts'

describe('textoLegivel', () => {
  it('restaura o português que chegou como latin-1', () => {
    expect(textoLegivel(comoLatin1('áreas de risco.'))).toBe('áreas de risco.')
    expect(textoLegivel(comoLatin1('elétrica'))).toBe('elétrica')
    expect(textoLegivel(comoLatin1('até 50 mm/dia'))).toBe('até 50 mm/dia')
  })

  it('mantém o texto que já está certo', () => {
    expect(textoLegivel('áreas de risco.')).toBe('áreas de risco.')
    expect(textoLegivel('Chuva entre 20 e 30 mm/h.')).toBe('Chuva entre 20 e 30 mm/h.')
  })
})

function comoLatin1(valor: string) {
  const bytes = new TextEncoder().encode(valor)
  return Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')
}

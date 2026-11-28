import { describe, expect, it } from 'vitest'
import { incorporarNoticias } from '@/features/news/mesa.ts'
import type { Noticia } from '@/features/news/types.ts'

function noticia(parcial: Partial<Noticia> & Pick<Noticia, 'id' | 'publicadoEm'>): Noticia {
  return {
    resumo: parcial.id,
    veiculo: 'Canal Rural',
    meio: 'TEXTO',
    url: `https://www.canalrural.com.br/${parcial.id}`,
    ...parcial,
  }
}

describe('mesa de notícias', () => {
  it('keeps the cards already on screen and places only the new one first', () => {
    const antiga = noticia({ id: 'antiga', publicadoEm: '2026-11-27T12:00:00Z', resumo: 'A antiga.' })
    const nova = noticia({ id: 'nova', publicadoEm: '2026-11-27T14:00:00Z', resumo: 'A nova.', veiculo: 'Mapa' })

    const mesa = incorporarNoticias([antiga], [nova, antiga])

    expect(mesa.map((item) => item.id)).toEqual(['nova', 'antiga'])
    expect(mesa[1]).toBe(antiga)
  })

  it('returns the same list when the hour brought nothing new', () => {
    const antiga = noticia({ id: 'antiga', publicadoEm: '2026-11-27T12:00:00Z' })
    const mesa = [antiga]

    expect(incorporarNoticias(mesa, [antiga])).toBe(mesa)
  })

  it('joins a repeated story to the card already on screen', () => {
    const antiga = noticia({
      id: 'antiga',
      publicadoEm: '2026-11-27T12:00:00Z',
      grupo: 'antiga',
      veiculo: 'Canal Rural',
    })
    const repetida = noticia({
      id: 'repetida',
      publicadoEm: '2026-11-27T14:00:00Z',
      grupo: 'repetida',
      veiculo: 'Conab',
      outras: ['Canal Rural'],
    })

    const mesa = incorporarNoticias([antiga], [
      { ...repetida, grupo: 'repetida' },
      { ...antiga, grupo: 'repetida', outras: ['Conab'] },
    ])

    expect(mesa.find((item) => item.id === 'repetida')?.grupo).toBe('antiga')
    expect(mesa.find((item) => item.id === 'antiga')).toBe(antiga)
  })
})

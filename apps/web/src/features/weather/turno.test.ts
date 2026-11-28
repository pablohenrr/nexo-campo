import { describe, expect, it } from 'vitest'
import type { AlertaClimatico } from '@/features/weather/types.ts'
import { grade, primeiroAviso, turnoDoEvento } from '@/features/weather/turno.ts'

const agora = new Date('2026-11-28T15:00:00-03:00')

function evento(parcial: Partial<AlertaClimatico> & Pick<AlertaClimatico, 'inicio' | 'fim' | 'categoria'>): AlertaClimatico {
  return {
    id: parcial.id ?? parcial.categoria,
    fonte: 'OPEN_METEO',
    frase: 'frase',
    texto: null,
    lido: false,
    fazendas: [],
    ...parcial,
  }
}

describe('turnoDoEvento', () => {
  it('coloca o aviso no horário de São Paulo', () => {
    expect(turnoDoEvento('2026-11-28T14:00:00-03:00', '2026-11-28T18:00:00-03:00', agora)).toBe('agora')
    expect(turnoDoEvento('2026-11-28T16:00:00-03:00', '2026-11-28T18:00:00-03:00', agora)).toBe('tarde')
    expect(turnoDoEvento('2026-11-28T20:00:00-03:00', '2026-11-28T23:00:00-03:00', agora)).toBe('noite')
    expect(turnoDoEvento('2026-11-28T09:00:00-03:00', '2026-11-28T12:00:00-03:00', agora)).toBe(null)
    expect(turnoDoEvento('2026-11-29T08:00:00-03:00', '2026-11-29T11:00:00-03:00', agora)).toBe('amanha-cedo')
    expect(turnoDoEvento('2026-11-29T15:00:00-03:00', '2026-11-29T18:00:00-03:00', agora)).toBe('amanha-tarde')
    expect(turnoDoEvento('2026-11-29T21:00:00-03:00', '2026-11-29T23:00:00-03:00', agora)).toBe('depois')
    expect(turnoDoEvento('2026-12-01T09:00:00-03:00', '2026-12-01T12:00:00-03:00', new Date('2026-11-30T10:00:00-03:00'))).toBe(
      'amanha-cedo',
    )
  })
})

describe('grade', () => {
  it('fica com o aviso mais grave quando dois caem no mesmo horário', () => {
    const mapa = grade(
      [
        evento({ categoria: 'CHUVA', inicio: '2026-11-29T08:00:00-03:00', fim: '2026-11-29T11:00:00-03:00' }),
        evento({ categoria: 'TEMPESTADE', inicio: '2026-11-29T09:00:00-03:00', fim: '2026-11-29T12:00:00-03:00' }),
      ],
      agora,
    )
    expect(mapa.get('amanha-cedo')?.map((item) => item.categoria)).toEqual(['TEMPESTADE', 'CHUVA'])
    expect(primeiroAviso(mapa)?.categoria).toBe('TEMPESTADE')
  })
})

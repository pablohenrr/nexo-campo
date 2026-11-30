import { describe, expect, it } from 'vitest'
import { areaEmHectares, avisosDeArea, lerHectares, podeMarcarCanto } from '@/features/farms/area.ts'

describe('podeMarcarCanto', () => {
  it('só marca a partir do zoom 13', () => {
    expect(podeMarcarCanto(12.9)).toBe(false)
    expect(podeMarcarCanto(13)).toBe(true)
    expect(podeMarcarCanto(16)).toBe(true)
  })
})

describe('avisosDeArea', () => {
  it('sem desenho ou com área coerente não avisa', () => {
    expect(avisosDeArea(null, 120)).toEqual([])
    expect(avisosDeArea(113.4, null)).toEqual([])
    expect(avisosDeArea(113.4, 120)).toEqual([])
  })

  it('avisa quando o desenho passa de 100 mil hectares', () => {
    const [aviso] = avisosDeArea(427_618_268, null)
    expect(aviso).toContain('427.618.268,0 ha')
    expect(aviso).toContain('grande demais')
  })

  it('avisa quando desenhada e informada diferem mais de 20%', () => {
    expect(avisosDeArea(150, 120)).toEqual([
      'A área desenhada (150,0 ha) está muito diferente da informada (120,0 ha). Confira o contorno.',
    ])
    expect(avisosDeArea(144, 120)).toEqual([])
    expect(avisosDeArea(95, 120)).toHaveLength(1)
  })
})

// O mesmo quadrado de FarmServiceTest: ~1,11 km x ~1,02 km perto de Londrina.
const quadrado = [
  { latitude: -23.3, longitude: -51.17 },
  { latitude: -23.3, longitude: -51.16 },
  { latitude: -23.31, longitude: -51.16 },
  { latitude: -23.31, longitude: -51.17 },
]

describe('areaEmHectares', () => {
  it('não calcula com menos de 3 cantos', () => {
    expect(areaEmHectares([])).toBeNull()
    expect(areaEmHectares(quadrado.slice(0, 2))).toBeNull()
  })

  it('calcula a área do contorno em hectares', () => {
    const area = areaEmHectares(quadrado)
    expect(area).toBeGreaterThan(110)
    expect(area).toBeLessThan(116)
  })

  it('não depende do sentido em que os cantos foram marcados', () => {
    expect(areaEmHectares([...quadrado].reverse())).toBeCloseTo(areaEmHectares(quadrado)!, 6)
  })
})

describe('lerHectares', () => {
  it('aceita vírgula ou ponto como decimal', () => {
    expect(lerHectares('120,5')).toBe(120.5)
    expect(lerHectares('120.5')).toBe(120.5)
    expect(lerHectares('1.250,75')).toBe(1250.75)
  })

  it('vazio é sem área informada e texto inválido vira NaN', () => {
    expect(lerHectares('  ')).toBeNull()
    expect(lerHectares('abc')).toBeNaN()
  })
})

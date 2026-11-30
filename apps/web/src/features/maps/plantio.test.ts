import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { estagio, fatorCrescimento, fileiras, semearTalhao, tipoDePlantio } from '@/features/maps/plantio.ts'

const quadrado = [
  { x: 0, norte: 0 },
  { x: 100, norte: 0 },
  { x: 100, norte: 80 },
  { x: 0, norte: 80 },
]

describe('plantio do talhão', () => {
  it('reconhece a cultura escrita pelo produtor', () => {
    expect(tipoDePlantio('Soja')).toBe('soja')
    expect(tipoDePlantio('Milho safrinha')).toBe('milho')
    expect(tipoDePlantio('Millho')).toBe('milho')
    expect(tipoDePlantio('Café arábica')).toBe('cafe')
    expect(tipoDePlantio('')).toBeNull()
    expect(tipoDePlantio('Sem cultura')).toBeNull()
    expect(tipoDePlantio('Gado de corte')).toBeNull()
    expect(tipoDePlantio('Algodão')).toBe('algodao')
    expect(tipoDePlantio('Girassol')).toBe('muda')
  })

  it('cresce a partir do plantio, seca e volta ao mesmo tamanho', () => {
    const plantio = fatorCrescimento(0)
    const madura = fatorCrescimento(0.66)
    const seca = estagio(0.82)
    const volta = fatorCrescimento(0.999)

    expect(plantio).toBeGreaterThan(0.18)
    expect(plantio).toBeLessThan(0.32)
    expect(madura).toBeGreaterThan(0.95)
    expect(seca.seca).toBeGreaterThan(0.4)
    expect(volta).toBeLessThan(0.4)
    expect(fatorCrescimento(0.3)).toBeGreaterThan(plantio)
    expect(fatorCrescimento(0.3)).toBeLessThan(madura)
  })

  it('semeia fileiras dentro do talhão e fora do furo', () => {
    const furo = [
      { x: 40, norte: 30 },
      { x: 60, norte: 30 },
      { x: 60, norte: 50 },
      { x: 40, norte: 50 },
    ]
    const { pontos } = fileiras(quadrado, [furo], 'milho', 160)

    expect(pontos.length).toBeGreaterThan(8)
    expect(pontos.every((ponto) => ponto.x > 0 && ponto.x < 100 && ponto.norte > 0 && ponto.norte < 80)).toBe(true)
    expect(pontos.some((ponto) => ponto.x > 40 && ponto.x < 60 && ponto.norte > 30 && ponto.norte < 50)).toBe(false)
  })

  it('planta uma cultura que o app ainda não conhece pelo nome', () => {
    const cena = new THREE.Scene()
    const plantio = semearTalhao(cena, quadrado, [], 'Kauan', 4, 40)

    expect(plantio?.malha.count ?? 0).toBeGreaterThan(4)
  })
})

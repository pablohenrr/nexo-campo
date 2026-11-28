import { describe, expect, it } from 'vitest'
import { corDaFazenda } from '@/features/maps/farm-color.ts'

describe('cor da fazenda', () => {
  it('dá uma cor estável e diferente para cada uma das primeiras fazendas', () => {
    expect(corDaFazenda(0)).toBe(corDaFazenda(0))
    expect(corDaFazenda(0)).not.toBe(corDaFazenda(1))
    const cores = Array.from({ length: 15 }, (_, indice) => corDaFazenda(indice))
    expect(new Set(cores).size).toBe(15)
    expect(corDaFazenda(15)).toBe(corDaFazenda(0))
  })
})
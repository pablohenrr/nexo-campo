// @vitest-environment jsdom

import { afterEach, describe, expect, it } from 'vitest'
import {
  armarEstreia,
  idsDoLote,
  idsOcultos,
  idsParaEstreia,
  MARCOS_ESTREIA_MS,
  observarLote,
  proximaLiberacao,
} from '@/features/weather/estreia-alertas.ts'

const usuario = 'usuario-1'
const agora = 1_700_000_000_000

afterEach(() => {
  localStorage.clear()
})

describe('estreia dos alertas', () => {
  it('segura o primeiro lote e libera um aviso de cada vez', () => {
    armarEstreia(usuario, agora)
    observarLote(usuario, ['a', 'b', 'c'], agora)

    expect([...idsOcultos(usuario, agora)]).toEqual(['a', 'b', 'c'])
    expect([...idsOcultos(usuario, agora + MARCOS_ESTREIA_MS[0])]).toEqual(['b', 'c'])
    expect([...idsOcultos(usuario, agora + MARCOS_ESTREIA_MS[1])]).toEqual(['c'])
    expect(idsOcultos(usuario, agora + MARCOS_ESTREIA_MS[2]).size).toBe(0)
    expect(idsDoLote(usuario).size).toBe(0)
  })

  it('não rearma para quem já passou pela estreia', () => {
    armarEstreia(usuario, agora)
    observarLote(usuario, ['a'], agora)
    idsOcultos(usuario, agora + MARCOS_ESTREIA_MS[0])

    armarEstreia(usuario, agora + 60_000)
    observarLote(usuario, ['b'], agora + 60_000)

    expect(idsOcultos(usuario, agora + 60_000).size).toBe(0)
  })

  it('mostra na hora o aviso que chega depois do lote', () => {
    armarEstreia(usuario, agora)
    observarLote(usuario, ['a', 'b'], agora)
    observarLote(usuario, ['a', 'b', 'c'], agora + 1_000)

    expect(idsDoLote(usuario).has('c')).toBe(false)
    expect(idsOcultos(usuario, agora + 1_000).has('c')).toBe(false)
  })

  it('ordena o lote do aviso mais recente para o mais antigo', () => {
    const ids = idsParaEstreia([
      { id: 'velho', lido: false, inicio: '2099-06-01T08:00:00-03:00', fim: '2099-06-01T18:00:00-03:00' },
      { id: 'lido', lido: true, inicio: '2099-06-03T08:00:00-03:00', fim: '2099-06-03T18:00:00-03:00' },
      { id: 'novo', lido: false, inicio: '2099-06-02T08:00:00-03:00', fim: '2099-06-02T18:00:00-03:00' },
      { id: 'encerrado', lido: false, inicio: '2020-01-01T08:00:00-03:00', fim: '2020-01-01T18:00:00-03:00' },
    ])

    expect(ids).toEqual(['novo', 'velho'])
  })

  it('marca a próxima liberação no marco seguinte', () => {
    armarEstreia(usuario, agora)
    observarLote(usuario, ['a', 'b'], agora)

    expect(proximaLiberacao(usuario, agora)).toBe(agora + MARCOS_ESTREIA_MS[0])
    expect(proximaLiberacao(usuario, agora + MARCOS_ESTREIA_MS[0])).toBe(agora + MARCOS_ESTREIA_MS[1])
  })
})

import { describe, expect, it } from 'vitest'
import { agruparPorMes, custoTotal, juntarAtividades } from '@/features/activities/registros.ts'
import type { Atividade } from '@/features/activities/types/index.ts'
import type { Talhao } from '@/features/farms/types/index.ts'

function talhao(id: string): Talhao {
  return { id, fazendaId: 'f1', nome: `Talhão ${id}`, cultura: null, areaHectares: null, situacao: 'ATIVO', limiteWkt: '' }
}

function atividade(id: string, data: string, custo: number | null): Atividade {
  return { id, talhaoId: 't', tipo: 'PLANTIO', descricao: null, dataAtividade: data, custo, insumos: null, responsavelId: 'u' }
}

describe('registros de atividade', () => {
  it('junta os talhões e ordena da mais recente para a mais antiga', () => {
    const linhas = juntarAtividades(
      [talhao('1'), talhao('2')],
      [[atividade('a', '2026-10-02', 100)], [atividade('b', '2026-11-20', null), atividade('c', '2026-11-01', 50.5)]],
    )

    expect(linhas.map((linha) => linha.atividade.id)).toEqual(['b', 'c', 'a'])
    expect(linhas[0].talhao.nome).toBe('Talhão 2')
    expect(custoTotal(linhas)).toBe(150.5)
  })

  it('ignora talhão cuja lista ainda não carregou', () => {
    expect(juntarAtividades([talhao('1'), talhao('2')], [undefined, [atividade('a', '2026-11-01', null)]])).toHaveLength(1)
  })

  it('agrupa por mês na ordem recebida', () => {
    const grupos = agruparPorMes(['2026-11-20', '2026-11-01', '2026-10-02'], (data) => data)

    expect(grupos).toEqual([
      { mes: '2026-11', itens: ['2026-11-20', '2026-11-01'] },
      { mes: '2026-10', itens: ['2026-10-02'] },
    ])
  })
})

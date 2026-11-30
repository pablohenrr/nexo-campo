import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { listarFazendas } from '@/features/farms/api.ts'
import { listarTalhoes } from '@/features/plots/api.ts'

/**
 * Fazenda e talhão escolhidos nas telas operacionais. Ficam na URL (?fazenda=&talhao=) para o link
 * levar a pessoa ao mesmo recorte, e usam o mesmo cache de fazendas e talhões do painel.
 */
export function useFazendaEscolhida() {
  const [params, setParams] = useSearchParams()
  const fazendas = useQuery({ queryKey: ['fazendas'], queryFn: listarFazendas })
  const pedida = params.get('fazenda')
  const fazenda = fazendas.data?.find((item) => item.id === pedida) ?? fazendas.data?.[0] ?? null
  const talhoes = useQuery({
    queryKey: ['talhoes', fazenda?.id],
    queryFn: () => listarTalhoes(fazenda!.id),
    enabled: Boolean(fazenda),
  })
  const talhaoPedido = params.get('talhao')
  const talhaoId = talhoes.data?.some((item) => item.id === talhaoPedido) ? talhaoPedido : null

  function atualizar(mudanca: Record<string, string | null>) {
    const seguinte = new URLSearchParams(params)
    for (const [chave, valor] of Object.entries(mudanca)) {
      if (valor) seguinte.set(chave, valor)
      else seguinte.delete(chave)
    }
    setParams(seguinte, { replace: true })
  }

  return {
    fazendas,
    fazenda,
    talhoes,
    talhaoId,
    params,
    escolherFazenda: (id: string) => atualizar({ fazenda: id, talhao: null }),
    escolherTalhao: (id: string | null) => atualizar({ talhao: id }),
    atualizar,
  }
}

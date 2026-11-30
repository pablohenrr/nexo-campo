import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { listarNoticias, noticiasKey } from '@/features/news/api.ts'
import { incorporarNoticias, LEITURA_MS } from '@/features/news/mesa.ts'
import type { JanelaNoticias, Noticia } from '@/features/news/types.ts'
import { Button } from '@/shared/components/ui/button.tsx'
import { cn } from '@/shared/lib/cn.ts'

type MesaGuardada = { itens: Noticia[]; veiculos: string[] }
type Estreia = { chave: string; conhecidos: Set<string>; novos: Set<string> }

export function NewsPage() {
  const [params, setParams] = useSearchParams()
  const janela: JanelaNoticias = params.get('janela') === '7d' ? '7d' : '24h'
  const [veiculo, setVeiculo] = useState('todos')
  const [mesas, setMesas] = useState<Partial<Record<JanelaNoticias, MesaGuardada>>>({})
  const secaoRef = useRef<HTMLElement>(null)
  const painelRef = useRef<HTMLDivElement>(null)
  const itensRef = useRef<Noticia[]>([])
  const [periodoMove, setPeriodoMove] = useState(false)
  const [estreia, setEstreia] = useState<Estreia>({ chave: '', conhecidos: new Set(), novos: new Set() })
  const noticias = useQuery({
    queryKey: noticiasKey(janela),
    queryFn: () => listarNoticias(janela),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const guardada = mesas[janela]
  const itens = guardada?.itens ?? noticias.data?.itens ?? []
  const veiculos = guardada?.veiculos?.length
    ? guardada.veiculos
    : noticias.data?.veiculos?.length
      ? noticias.data.veiculos
      : [...new Set(itens.map((item) => item.veiculo))]

  useEffect(() => {
    itensRef.current = itens
  })

  useEffect(() => {
    let cancelado = false
    const timer = window.setInterval(() => {
      void listarNoticias(janela)
        .then((pacote) => {
          if (cancelado) return
          const base = itensRef.current
          const proximos = incorporarNoticias(base, pacote.itens)
          if (proximos === base) return
          const restaurar = ancorarRolagem([secaoRef.current, painelRef.current])
          setMesas((atual) => ({
            ...atual,
            [janela]: { itens: proximos, veiculos: pacote.veiculos?.length ? pacote.veiculos : atual[janela]?.veiculos ?? [] },
          }))
          restaurar()
        })
        .catch(() => {})
    }, LEITURA_MS)
    return () => {
      cancelado = true
      window.clearInterval(timer)
    }
  }, [janela])
  const veiculoAtivo = veiculo !== 'todos' && veiculos.includes(veiculo) ? veiculo : 'todos'
  const daFonte = itens.filter((item) => veiculoAtivo === 'todos' || item.veiculo === veiculoAtivo)
  const vistos = new Set<string>()
  const visiveis = daFonte.filter((item) => {
    const grupo = item.grupo || item.id
    if (vistos.has(grupo)) return false
    vistos.add(grupo)
    return true
  })

  // Só a lista que acabou de chegar entra animada; trocar de fonte não reanima o que já estava na tela.
  const chaveEstreia = `${veiculoAtivo}#${itens.map((item) => item.id).join('|')}`
  if (estreia.chave !== chaveEstreia) {
    const mesmaFonte = estreia.chave.startsWith(`${veiculoAtivo}#`)
    const novos = new Set(itens.filter((item) => !estreia.conhecidos.has(item.id)).map((item) => item.id))
    setEstreia({
      chave: chaveEstreia,
      conhecidos: new Set([...estreia.conhecidos, ...itens.map((item) => item.id)]),
      novos: mesmaFonte || estreia.chave === '' ? novos : new Set(),
    })
  }

  useEffect(() => {
    const quadro = requestAnimationFrame(() => setPeriodoMove(true))
    return () => cancelAnimationFrame(quadro)
  }, [])

  function definir(proxima: JanelaNoticias) {
    const seguinte = new URLSearchParams(params)
    seguinte.set('janela', proxima)
    setParams(seguinte, { replace: true })
  }

  const listaCheia = veiculoAtivo === 'todos' || visiveis.length > 8

  return (
    <section ref={secaoRef} className="news-scroll h-full min-h-0 overflow-auto bg-claridade lg:flex lg:overflow-hidden">
      <aside className="shrink-0 border-b border-linha px-6 py-6 lg:w-80 lg:overflow-auto lg:border-r lg:border-b-0 lg:pb-8">
        <h1 className="text-4xl leading-none">Notícias</h1>
        <p className="mt-3 text-base text-nevoa">O que saiu no agro. A mais nova fica no topo.</p>
        <div
          className="news-periodo mt-6 grid gap-2"
          role="group"
          aria-label="Período"
          data-janela={janela}
          data-motion={periodoMove ? 'on' : 'off'}
        >
          <Button className="news-periodo-botao t-filtro w-full" variant="quiet" aria-pressed={janela === '24h'} onClick={() => definir('24h')}>
            24 horas
          </Button>
          <Button className="news-periodo-botao t-filtro w-full" variant="quiet" aria-pressed={janela === '7d'} onClick={() => definir('7d')}>
            7 dias
          </Button>
          <div className="news-periodo-ativa" aria-hidden="true">
            <span className="inline-flex min-h-12 w-full items-center justify-center rounded-full border border-chuva bg-chuva px-5 text-base font-medium text-cerca">
              24 horas
            </span>
            <span className="inline-flex min-h-12 w-full items-center justify-center rounded-full border border-chuva bg-chuva px-5 text-base font-medium text-cerca">
              7 dias
            </span>
          </div>
        </div>
        {(guardada || noticias.isSuccess) && (
          <p className="mt-6 text-base text-nevoa">
            {visiveis.length} {visiveis.length === 1 ? 'item' : 'itens'} neste recorte
          </p>
        )}
        {veiculos.length > 0 && (
          <div className="mt-4 flex min-w-0 flex-wrap gap-2" role="group" aria-label="Fonte">
            <Filtro ativo={veiculoAtivo === 'todos'} onClick={() => setVeiculo('todos')}>
              Todos
            </Filtro>
            {veiculos.map((nome) => (
              <Filtro key={nome} ativo={veiculoAtivo === nome} onClick={() => setVeiculo(nome)}>
                {nome}
              </Filtro>
            ))}
          </div>
        )}
      </aside>

      <div ref={painelRef} className="news-scroll @container min-h-0 min-w-0 flex-1 lg:overflow-auto">
        {noticias.isError && !guardada && <p className="px-6 py-10 text-lg text-perigo">Não foi possível carregar as notícias.</p>}
        {(guardada || noticias.data) && visiveis.length === 0 && (
          <p className="px-6 py-10 text-lg text-nevoa">
            {itens.length === 0 ? 'Nada novo neste período.' : 'Nada desta fonte no período.'}
          </p>
        )}
        <ul>
          {visiveis.map((item, indice) => {
            const resumo = item.resumo.trim()
            const estreante = !listaCheia && estreia.novos.has(item.id)
            return (
              <li
                key={item.id}
                className={cn(
                  'grid min-w-0 gap-2 border-b border-linha px-6 py-4 @min-[56rem]:grid-cols-[11.5rem_minmax(0,12rem)_minmax(0,1fr)_auto] @min-[56rem]:items-start @min-[56rem]:gap-x-8 @min-[56rem]:px-8',
                  listaCheia && 'news-linha',
                  estreante && 'news-rise',
                )}
                style={estreante ? { animationDelay: `${indice * 28}ms` } : undefined}
              >
                <p className="text-base whitespace-nowrap text-nevoa">{quando(item.publicadoEm, item.veiculo)}</p>
                <div className="min-w-0">
                  <p className="text-sm font-medium tracking-wide wrap-anywhere text-alerta uppercase" title={item.veiculo}>
                    {item.veiculo}
                  </p>
                  {item.outras && item.outras.length > 0 && (
                    <p className="mt-1 text-sm wrap-anywhere text-nevoa">Também em {juntar(item.outras)}</p>
                  )}
                </div>
                <div className="min-w-0">
                  {resumo && <p className="text-lg leading-snug wrap-anywhere">{resumo}</p>}
                </div>
                {item.url.startsWith('https://') && (
                  <a
                    className="news-abrir t-link inline-flex min-h-12 shrink-0 items-center text-base font-medium text-chuva"
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Abrir a notícia
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

function ancorarRolagem(elementos: Array<HTMLElement | null>) {
  const marcas = elementos.flatMap((el) => {
    if (!el || el.scrollTop <= 0) return []
    return [{ el, topo: el.scrollTop, altura: el.scrollHeight }]
  })
  return () => {
    requestAnimationFrame(() => {
      for (const marca of marcas) {
        marca.el.scrollTop = marca.topo + (marca.el.scrollHeight - marca.altura)
      }
    })
  }
}

function Filtro({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      title={children}
      className={cn(
        't-filtro max-w-full min-w-0 truncate rounded-full border px-4 text-base min-h-12',
        ativo ? 'border-tinta bg-tinta text-cerca' : 'border-linha text-nevoa',
      )}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function juntar(nomes: string[]) {
  if (nomes.length === 1) return nomes[0]
  if (nomes.length === 2) return `${nomes[0]} e ${nomes[1]}`
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

const SEM_HORA = new Set(['CNA', 'Embrapa', 'Mapa'])

function quando(valor: string, veiculo: string) {
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return '—'
  const formato: Intl.DateTimeFormatOptions = { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }
  if (!SEM_HORA.has(veiculo)) formato.timeStyle = 'short'
  return data.toLocaleString('pt-BR', formato)
}

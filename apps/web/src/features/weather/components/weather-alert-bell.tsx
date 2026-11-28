import { Bell, CloudHail, CloudLightning, CloudRain, Droplets, Snowflake, Tornado, Wind, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useMatch } from 'react-router'
import { useAlertasApresentados } from '@/features/weather/use-alertas-apresentados.ts'
import { horaCurta, turnoDoEvento } from '@/features/weather/turno.ts'
import { nomeCategoria, type AlertaClimatico, type CategoriaAlerta } from '@/features/weather/types.ts'

const iconeDaCategoria: Record<CategoriaAlerta, LucideIcon> = {
  CHUVA: CloudRain,
  VENTO: Wind,
  TEMPESTADE: CloudLightning,
  GRANIZO: CloudHail,
  GEADA: Snowflake,
  UMIDADE_BAIXA: Droplets,
  TORNADO: Tornado,
}

const LIMITE = 5

export function WeatherAlertBell() {
  const naTelaDeAlertas = useMatch('/alertas') != null
  const [aberto, setAberto] = useState(false)
  const [tremor, setTremor] = useState(0)
  const conhecidos = useRef<Set<string> | null>(null)
  const raiz = useRef<HTMLDivElement>(null)
  const alertas = useAlertasApresentados()
  const pendentes = [...(alertas.data?.eventos ?? [])]
    .filter((evento) => !evento.lido && turnoDoEvento(evento.inicio, evento.fim) != null)
    .sort((a, b) => new Date(b.inicio).getTime() - new Date(a.inicio).getTime())
  const naoLidos = pendentes.length
  const rotulo = naoLidos === 1 ? '1 alerta não lido' : `${naoLidos} alertas não lidos`
  const visiveis = pendentes.slice(0, LIMITE)
  const restantes = pendentes.length - visiveis.length

  useEffect(() => {
    const eventos = alertas.data?.eventos
    if (!eventos) return
    const vigentes = eventos.filter((evento) => !evento.lido && turnoDoEvento(evento.inicio, evento.fim) != null)
    if (conhecidos.current === null) {
      conhecidos.current = new Set(vigentes.map((evento) => evento.id))
      return
    }
    const chegou = vigentes.some((evento) => !conhecidos.current?.has(evento.id))
    for (const evento of vigentes) conhecidos.current.add(evento.id)
    if (chegou) setTremor((valor) => valor + 1)
  }, [alertas.data])

  useEffect(() => {
    if (!aberto) return
    function fechar(event: MouseEvent) {
      if (!raiz.current?.contains(event.target as Node)) setAberto(false)
    }
    function tecla(event: KeyboardEvent) {
      if (event.key === 'Escape') setAberto(false)
    }
    document.addEventListener('mousedown', fechar)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', fechar)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  return (
    <div className="relative" ref={raiz}>
      <button
        type="button"
        className="sino-botao relative flex size-12 items-center justify-center rounded-full border border-linha text-tinta"
        aria-expanded={aberto}
        aria-controls="avisos-do-sino"
        aria-label={naoLidos > 0 ? `Avisos, ${rotulo}` : 'Avisos'}
        onClick={() => setAberto((valor) => !valor)}
      >
        <span key={tremor} className={tremor > 0 ? 'sino-treme inline-flex' : 'inline-flex'}>
          <Bell aria-hidden="true" size={20} />
        </span>
        {naoLidos > 0 && (
          <span className="absolute -top-1 -right-1 flex min-h-6 min-w-6 items-center justify-center rounded-full bg-perigo px-1 text-sm font-semibold text-cerca">
            {naoLidos > 99 ? '99+' : naoLidos}
          </span>
        )}
      </button>
      <div
        id="avisos-do-sino"
        role="region"
        aria-label="Avisos"
        aria-hidden={!aberto}
        inert={!aberto}
        data-open={aberto}
        className="sino-lista absolute top-full right-0 z-30 mt-3 w-[min(22rem,calc(100vw-2rem))] rounded-controle border border-linha bg-cerca text-tinta"
      >
        <p className="border-b border-linha px-4 py-3 text-base text-nevoa">Avisos</p>
        {alertas.isPending && <p className="px-4 py-4 text-base text-nevoa">Carregando os avisos.</p>}
        {alertas.isError && <p className="px-4 py-4 text-base text-perigo">Não foi possível carregar os avisos.</p>}
        {alertas.isSuccess && visiveis.length === 0 && (
          <p className="px-4 py-4 text-base">Nenhum aviso novo.</p>
        )}
        {visiveis.length > 0 && (
          <ul>
            {visiveis.map((evento) => (
              <Aviso key={evento.id} evento={evento} />
            ))}
          </ul>
        )}
        {restantes > 0 && (
          <p className="border-t border-linha px-4 py-3 text-base text-nevoa">
            e mais {restantes}
          </p>
        )}
        {!naTelaDeAlertas && (
          <Link
            to="/alertas"
            className="flex min-h-12 items-center border-t border-linha px-4 text-base font-medium text-chuva"
            onClick={() => setAberto(false)}
          >
            Abrir a tela de alertas
          </Link>
        )}
      </div>
    </div>
  )
}

function Aviso({ evento }: { evento: AlertaClimatico }) {
  const Icone = iconeDaCategoria[evento.categoria]
  const fazendas = evento.fazendas.map((fazenda) => fazenda.nome).join(', ')
  const hora = horaCurta(evento.inicio)
  return (
    <li className="flex gap-3 border-b border-linha px-4 py-3 last:border-b-0">
      {Icone && <Icone aria-hidden="true" className="mt-1 shrink-0 text-alerta" size={20} />}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-lg leading-tight">{nomeCategoria(evento.categoria)}</p>
          <time className="shrink-0 text-base text-nevoa" dateTime={evento.inicio}>
            {hora}
          </time>
        </div>
        {fazendas && <p className="mt-1 text-base leading-snug text-nevoa">{fazendas}</p>}
      </div>
    </li>
  )
}


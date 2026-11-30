import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CloudHail, CloudLightning, CloudRain, Droplets, Snowflake, Tornado, Wind, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { listarFazendas } from '@/features/farms/api.ts'
import {
  alertasClimaticosKey,
  comLeitura,
  lerPreferenciaAlerta,
  marcarAlertaLido,
  salvarPreferenciaAlerta,
} from '@/features/weather/api.ts'
import {
  acaoDoAlerta,
  grade,
  horaCurta,
  primeiroAviso,
  turnos,
  type TurnoId,
} from '@/features/weather/turno.ts'
import { rotulosDosAvisos, textoLegivel } from '@/features/weather/texto.ts'
import {
  categoriasAlerta,
  frequenciasAlerta,
  nomeCategoria,
  type AlertaClimatico,
  type AlertasClimaticos,
  type CategoriaAlerta,
  type FrequenciaAlerta,
} from '@/features/weather/types.ts'
import { useAlertasApresentados } from '@/features/weather/use-alertas-apresentados.ts'
import { Button } from '@/shared/components/ui/button.tsx'
import { cn } from '@/shared/lib/cn.ts'

const iconeDaCategoria: Record<CategoriaAlerta, LucideIcon> = {
  CHUVA: CloudRain,
  VENTO: Wind,
  TEMPESTADE: CloudLightning,
  GRANIZO: CloudHail,
  GEADA: Snowflake,
  UMIDADE_BAIXA: Droplets,
  TORNADO: Tornado,
}

const raiosPadrao = [30, 50, 80]

export function WeatherAlertsPage() {
  const queryClient = useQueryClient()
  const fazendas = useQuery({ queryKey: ['fazendas'], queryFn: listarFazendas })
  const alertas = useAlertasApresentados()
  const [params] = useSearchParams()
  const [fazendaId, setFazendaId] = useState(() => params.get('fazenda') ?? '')
  const [escolha, setEscolha] = useState<string | null>(() => params.get('aviso'))
  const [preferenciaAberta, setPreferenciaAberta] = useState(false)
  const [preferenciaSalva, setPreferenciaSalva] = useState(false)
  const fazendaPedida = fazendas.data?.some((item) => item.id === fazendaId) ? fazendaId : ''
  const selecionada = fazendaPedida || fazendas.data?.[0]?.id || ''
  const fazenda = fazendas.data?.find((item) => item.id === selecionada) ?? null
  const preferencia = useQuery({
    queryKey: ['preferencia-alerta', selecionada],
    queryFn: () => lerPreferenciaAlerta(selecionada),
    enabled: Boolean(selecionada),
  })
  const [raioLocal, setRaioLocal] = useState<number | null>(null)
  const [categoriasLocais, setCategoriasLocais] = useState<CategoriaAlerta[] | null>(null)
  const [frequenciaLocal, setFrequenciaLocal] = useState<FrequenciaAlerta | null>(null)
  const raio = raioLocal ?? preferencia.data?.raioKm ?? 30
  const categorias = categoriasLocais ?? preferencia.data?.categorias ?? []
  const frequencia = frequenciaLocal ?? preferencia.data?.frequencia ?? 'POR_EVENTO'
  const daFazenda = (alertas.data?.eventos ?? []).filter((evento) =>
    evento.fazendas.some((item) => item.id === selecionada),
  )
  const quadro = grade(daFazenda)
  const visiveis = [...quadro.values()].flat()
  const horaVazia = escolha?.startsWith('hora:') ? (escolha.slice(5) as TurnoId) : null
  const escolhido = horaVazia ? null : (visiveis.find((evento) => evento.id === escolha) ?? null)
  const foco = horaVazia ? null : (escolhido ?? primeiroAviso(quadro))
  const quadroVazio = visiveis.length === 0
  const leitura = useMutation({
    mutationFn: marcarAlertaLido,
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: alertasClimaticosKey })
      const anterior = queryClient.getQueryData<AlertasClimaticos>(alertasClimaticosKey)
      queryClient.setQueryData(alertasClimaticosKey, comLeitura(anterior, id))
      return { anterior }
    },
    onError: (_erro, _id, contexto) => {
      if (contexto?.anterior) queryClient.setQueryData(alertasClimaticosKey, contexto.anterior)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: alertasClimaticosKey }),
  })
  const salvar = useMutation({
    mutationFn: (corpo: { raioKm: number; categorias: CategoriaAlerta[]; frequencia: FrequenciaAlerta }) =>
      salvarPreferenciaAlerta(selecionada, corpo),
    onSuccess: (salva) => {
      setRaioLocal(salva.raioKm)
      queryClient.setQueryData(['preferencia-alerta', selecionada], salva)
    },
  })

  function trocarFazenda(id: string) {
    setFazendaId(id)
    setEscolha(null)
    setRaioLocal(null)
    setCategoriasLocais(null)
    setFrequenciaLocal(null)
    setPreferenciaAberta(false)
    setPreferenciaSalva(false)
  }

  function escolherRaio(proximo: number) {
    if (!preferencia.data || salvar.isPending) return
    setRaioLocal(proximo)
    salvar.mutate({ raioKm: proximo, categorias: preferencia.data.categorias, frequencia: preferencia.data.frequencia })
  }

  const opcoesRaio = raiosPadrao.includes(raio) ? raiosPadrao : [...raiosPadrao, raio].sort((a, b) => a - b)
  const lugar = [fazenda?.municipio, fazenda?.estado].filter(Boolean).join(', ')

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden bg-claridade">
      <div className="flex min-h-0 flex-1 flex-col overflow-auto">
      <header className="flex flex-col gap-6 px-6 py-6 lg:flex-row lg:items-end lg:justify-between lg:px-10">
        <div className="max-w-3xl">
          <h1 className="text-4xl leading-none">Alertas</h1>
          {fazenda ? (
            <p className="mt-3 text-xl leading-snug">
              As próximas 48 horas em {fazenda.nome}. O NEXO olha {raio} km a partir da sede.
            </p>
          ) : (
            <p className="mt-3 text-xl leading-snug">As próximas 48 horas a partir da sede.</p>
          )}
          {lugar && <p className="mt-2 text-base text-nevoa">{lugar}. A sede está no mapa.</p>}
          {fazenda && fazenda.latitude == null && (
            <p className="mt-2 max-w-2xl text-base text-nevoa">
              Esta fazenda ainda não tem a sede no mapa. Sem o ponto, o raio não é medido.
            </p>
          )}
        </div>
        {fazendas.data && fazendas.data.length > 0 && (
          <div className="flex w-full max-w-md flex-col gap-3">
            <div role="group" aria-label="Fazenda" className="flex flex-wrap gap-2">
              {fazendas.data.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={item.id === selecionada}
                  onClick={() => trocarFazenda(item.id)}
                  className={cn(
                    't-filtro min-h-12 rounded-full border px-4 text-base',
                    item.id === selecionada ? 'border-tinta bg-tinta text-cerca' : 'border-linha text-nevoa',
                  )}
                >
                  {item.nome}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Raio a partir da sede" className="flex flex-wrap gap-2">
              {opcoesRaio.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={item === raio}
                  disabled={!preferencia.data || salvar.isPending}
                  onClick={() => escolherRaio(item)}
                  className={cn(
                    't-filtro min-h-12 rounded-full border px-4 text-base',
                    item === raio ? 'border-chuva bg-chuva text-cerca' : 'border-linha text-nevoa',
                  )}
                >
                  {item} km
                </button>
              ))}
            </div>
            <p className="text-base text-nevoa">O padrão é 30 km. Dá para abrir até 80.</p>
            <Button variant="quiet" aria-expanded={preferenciaAberta} onClick={() => setPreferenciaAberta((valor) => !valor)}>
              {preferenciaAberta ? 'Fechar preferência' : 'O que eu quero receber'}
            </Button>
            {preferenciaAberta && preferencia.data && (
              <form
                className="grid gap-4"
                onSubmit={(event) => {
                  event.preventDefault()
                  setPreferenciaSalva(false)
                  salvar.mutate(
                    { raioKm: raio, categorias, frequencia },
                    {
                      onSuccess: () => {
                        setCategoriasLocais(null)
                        setFrequenciaLocal(null)
                        setPreferenciaSalva(true)
                      },
                    },
                  )
                }}
              >
                <fieldset>
                  <legend className="text-base">Categorias</legend>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {categoriasAlerta.map((categoria) => {
                      const ligada = categorias.includes(categoria.id)
                      return (
                        <label
                          key={categoria.id}
                          className={cn(
                            'flex min-h-12 items-center gap-2 rounded-full border px-4 text-base',
                            ligada ? 'border-tinta text-tinta' : 'border-linha text-nevoa',
                          )}
                        >
                          <input
                            type="checkbox"
                            className="size-4 shrink-0 accent-chuva"
                            checked={ligada}
                            onChange={() => {
                              setPreferenciaSalva(false)
                              setCategoriasLocais(
                                ligada ? categorias.filter((item) => item !== categoria.id) : [...categorias, categoria.id],
                              )
                            }}
                          />
                          {categoria.label}
                        </label>
                      )
                    })}
                  </div>
                </fieldset>
                <p className="text-base text-nevoa">Tornado só entra se o texto do INMET citar.</p>
                <label className="text-base" htmlFor="frequencia-alerta">
                  Frequência
                </label>
                <select
                  id="frequencia-alerta"
                  className="min-h-12 w-full rounded-controle border border-linha bg-orvalho px-3"
                  value={frequencia}
                  onChange={(event) => {
                    setPreferenciaSalva(false)
                    setFrequenciaLocal(event.target.value as FrequenciaAlerta)
                  }}
                >
                  {frequenciasAlerta.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
                <Button type="submit" disabled={salvar.isPending || categorias.length === 0}>
                  {salvar.isPending ? 'Salvando…' : 'Salvar preferência'}
                </Button>
                {preferenciaSalva && (
                  <p role="status" className="aviso-salvo text-base font-medium text-chuva">
                    Preferência salva.
                  </p>
                )}
              </form>
            )}
            {salvar.isError && (
              <p role="alert" className="text-base text-perigo">
                Não foi possível salvar a preferência.
              </p>
            )}
          </div>
        )}
      </header>

      {fazendas.data && fazendas.data.length === 0 && (
        <div className="px-6 py-10 lg:px-10">
          <p className="max-w-2xl text-lg">Cadastre a fazenda e marque a sede no mapa para receber os avisos.</p>
          <Link to="/" className="t-link mt-4 inline-flex min-h-12 items-center text-base font-medium text-chuva">
            Ir para a fazenda
          </Link>
        </div>
      )}

      {fazendas.isError && <p className="px-6 py-6 text-lg text-perigo lg:px-10">Não foi possível carregar as fazendas.</p>}
      {alertas.isError && <p className="px-6 py-6 text-lg text-perigo lg:px-10">Não foi possível carregar os alertas.</p>}
      {fazenda && alertas.isPending && <p className="px-6 py-8 text-lg text-nevoa lg:px-10">Carregando os avisos.</p>}

      {fazenda && alertas.isSuccess && (
        <>
          <div
            key={selecionada}
            className="turno-assenta grid flex-1 grid-cols-2 border-t border-linha lg:grid-cols-6"
            role="group"
            aria-label="Próximas 48 horas"
          >
            {turnos.map((turno) => {
              const lista = quadro.get(turno.id) ?? []
              const evento = lista[0] ?? null
              const selecionado = lista.some((item) => item.id === foco?.id) || (!evento && horaVazia === turno.id)
              const Icone = evento ? iconeDaCategoria[evento.categoria] : null
              return (
                <button
                  key={turno.id}
                  type="button"
                  aria-pressed={selecionado}
                  onClick={() => setEscolha(evento ? evento.id : `hora:${turno.id}`)}
                  className={cn(
                    'flex min-h-48 flex-col items-start gap-3 border-r border-b border-linha p-4 text-left lg:border-b-0 lg:p-5',
                    selecionado && 'bg-cerca',
                    evento && 'shadow-[inset_0_3px_0_0_var(--color-alerta)]',
                  )}
                >
                  <span className="text-sm font-medium tracking-wide text-nevoa uppercase">{turno.label}</span>
                  {evento && (
                    <>
                      {Icone && <Icone aria-hidden="true" size={22} />}
                      <span className="text-2xl leading-tight tracking-tight">{acaoDoAlerta(evento.categoria)}</span>
                      <span className="text-base text-alerta">{nomeCategoria(evento.categoria)}</span>
                      {lista.length > 1 && (
                        <span className="text-base text-nevoa">e mais {lista.length - 1}</span>
                      )}
                    </>
                  )}
                  {!evento && <span className="text-xl text-sadio">Nada previsto</span>}
                </button>
              )
            })}
          </div>

          <Detalhe
            key={foco?.id ?? horaVazia ?? 'vazio'}
            fazendaNome={fazenda.nome}
            temSede={fazenda.latitude != null}
            raio={raio}
            foco={foco}
            horaVazia={horaVazia}
            quadroVazio={quadroVazio}
            marcando={leitura.isPending}
            onVisto={() => foco && leitura.mutate(foco.id)}
            outros={outrosDoTurno(quadro, foco)}
            onEscolher={setEscolha}
          />
        </>
      )}
      </div>
      {fazenda && alertas.isSuccess && (
        <p className="shrink-0 border-t border-linha bg-cerca px-6 py-4 text-base text-nevoa lg:px-10">
          Avisos oficiais do INMET. Previsão das próximas 24 h por Open-Meteo.com, licença CC BY 4.0.
        </p>
      )}
    </section>
  )
}

function outrosDoTurno(quadro: Map<TurnoId, AlertaClimatico[]>, foco: AlertaClimatico | null) {
  if (!foco) return []
  for (const lista of quadro.values()) {
    if (lista.some((evento) => evento.id === foco.id)) return lista
  }
  return []
}

function Detalhe({
  fazendaNome,
  temSede,
  raio,
  foco,
  horaVazia,
  quadroVazio,
  marcando,
  onVisto,
  outros,
  onEscolher,
}: {
  fazendaNome: string
  temSede: boolean
  raio: number
  foco: AlertaClimatico | null
  horaVazia: TurnoId | null
  quadroVazio: boolean
  marcando: boolean
  onVisto: () => void
  outros: AlertaClimatico[]
  onEscolher: (id: string) => void
}) {
  const [textoAberto, setTextoAberto] = useState(false)
  const texto = textoLegivel(foco?.texto?.trim() ?? '')
  const avisos = rotulosDosAvisos(outros)
  const aberto = avisos.find((aviso) => aviso.id === foco?.id)

  return (
    <div className="border-t border-linha bg-cerca px-6 py-6 lg:px-10">
      {foco && (
        <>
          <p className="text-sm font-medium tracking-wide text-alerta uppercase">
            {nomeCategoria(foco.categoria)} · {horaCurta(foco.inicio)}
            {foco.lido ? ' · visto' : ''}
          </p>
          <h2 className="mt-3 max-w-3xl text-3xl leading-tight tracking-tight lg:text-4xl">{foco.frase}</h2>
          {aberto?.detalhe && <p className="mt-3 max-w-3xl text-lg text-nevoa">{aberto.detalhe}</p>}
          {texto && (
            <div className="mt-4">
              <button
                type="button"
                className="t-link inline-flex min-h-12 items-center text-base font-medium text-chuva"
                aria-expanded={textoAberto}
                onClick={() => setTextoAberto((valor) => !valor)}
              >
                {textoAberto ? 'Fechar o texto do INMET' : 'Ler o texto do INMET'}
              </button>
              {textoAberto && <p className="mt-1 max-w-3xl text-base leading-snug text-nevoa">{texto}</p>}
            </div>
          )}
          {avisos.length > 1 && (
            <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Avisos neste horário">
              {avisos.map((aviso) => {
                const ativo = aviso.id === foco.id
                return (
                  <button
                    key={aviso.id}
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => onEscolher(aviso.id)}
                    className={cn(
                      't-filtro inline-flex min-h-12 items-center rounded-full border px-4 text-left text-base',
                      ativo ? 'border-tinta bg-tinta text-cerca' : 'border-linha text-tinta',
                    )}
                  >
                    {aviso.nome}
                  </button>
                )
              })}
            </div>
          )}
          <div className="mt-5">
            <Button onClick={onVisto} disabled={foco.lido || marcando}>
              {foco.lido ? 'Visto' : 'Marcar como visto'}
            </Button>
          </div>
        </>
      )}
      {!foco && quadroVazio && !horaVazia && (
        <>
          <h2 className="text-4xl leading-tight tracking-tight">Tudo quieto por aqui.</h2>
          <p className="mt-4 max-w-3xl text-lg leading-snug text-nevoa">
            {temSede
              ? `${fazendaNome} não tem aviso nas próximas 48 horas. O raio de ${raio} km a partir da sede continua sendo observado.`
              : `${fazendaNome} ainda não tem a sede no mapa. Sem o ponto, o NEXO não cruza o INMET nem a Open-Meteo.`}
          </p>
        </>
      )}
      {!foco && (horaVazia || !quadroVazio) && (
        <>
          <h2 className="text-4xl leading-tight tracking-tight">Nada entra neste horário.</h2>
          <p className="mt-4 max-w-3xl text-lg leading-snug text-nevoa">
            Os outros horários continuam na grade acima.
          </p>
        </>
      )}
    </div>
  )
}

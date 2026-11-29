import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { criarAtividade, listarAtividades } from '@/features/activities/api.ts'
import {
  agruparPorMes,
  custoTotal,
  juntarAtividades,
  juntarOcorrencias,
  type LinhaAtividade,
  type LinhaOcorrencia,
} from '@/features/activities/registros.ts'
import { TIPOS_ATIVIDADE, type AtividadeRequest, type OcorrenciaRequest } from '@/features/activities/types/index.ts'
import { EditarRegistro, type Edicao } from '@/features/activities/components/editar-registro.tsx'
import { AtividadeForm, OcorrenciaForm } from '@/features/dashboard/components/register-sheet.tsx'
import { GerenciarTalhoes } from '@/features/plots/components/gerenciar-talhoes.tsx'
import { alterarSituacaoOcorrencia, criarOcorrencia, listarOcorrencias } from '@/features/diagnosis/api.ts'
import { useFazendaEscolhida } from '@/features/farms/use-fazenda-escolhida.ts'
import { Falha, PaginaOperacional } from '@/shared/components/layout/pagina-operacional.tsx'
import { Button } from '@/shared/components/ui/button.tsx'
import { Chips } from '@/shared/components/ui/chips.tsx'
import { Field } from '@/shared/components/ui/field.tsx'
import { Modal } from '@/shared/components/ui/modal.tsx'
import { ApiError } from '@/shared/lib/api.ts'
import { cn } from '@/shared/lib/cn.ts'
import {
  dataCurta,
  mesDoAno,
  moeda,
  rotuloAtividade,
  rotuloCategoria,
  rotuloSeveridade,
} from '@/shared/lib/format.ts'

type Ver = 'atividades' | 'ocorrencias'

const controle = 'h-12 w-full rounded-controle border border-linha bg-orvalho px-3 text-base text-tinta'

export function ActivitiesPage() {
  const escolha = useFazendaEscolhida()
  const { fazenda, talhoes, talhaoId, params, atualizar } = escolha
  const queryClient = useQueryClient()
  const ver: Ver = params.get('ver') === 'ocorrencias' ? 'ocorrencias' : 'atividades'
  const tipo = params.get('tipo') ?? 'todos'
  const [registro, setRegistro] = useState<Ver | null>(null)
  const [talhaoDoRegistro, setTalhaoDoRegistro] = useState('')
  const [erro, setErro] = useState('')
  const [salvo, setSalvo] = useState('')
  const [edicao, setEdicao] = useState<Edicao | null>(null)
  const [talhoesAbertos, setTalhoesAbertos] = useState(false)

  const lista = talhoes.data ?? []
  const atividades = useQueries({
    queries: lista.map((talhao) => ({ queryKey: ['atividades', talhao.id], queryFn: () => listarAtividades(talhao.id) })),
  })
  const ocorrencias = useQueries({
    queries: lista.map((talhao) => ({ queryKey: ['ocorrencias', talhao.id], queryFn: () => listarOcorrencias(talhao.id) })),
  })

  const linhasAtividade = juntarAtividades(lista, atividades.map((consulta) => consulta.data)).filter(
    (linha) => (!talhaoId || linha.talhao.id === talhaoId) && (tipo === 'todos' || linha.atividade.tipo === tipo),
  )
  const linhasOcorrencia = juntarOcorrencias(lista, ocorrencias.map((consulta) => consulta.data)).filter(
    (linha) => !talhaoId || linha.talhao.id === talhaoId,
  )
  const consultas = ver === 'atividades' ? atividades : ocorrencias
  const carregando = consultas.some((consulta) => consulta.isPending)
  const falhou = consultas.some((consulta) => consulta.isError)

  const salvarAtividade = useMutation({
    mutationFn: ({ id, body }: { id: string; body: AtividadeRequest }) => criarAtividade(id, body),
    onSuccess: async (_item, { id }) => {
      await queryClient.invalidateQueries({ queryKey: ['atividades', id] })
      fechar('Atividade salva.')
    },
    onError: (error) => setErro(error instanceof ApiError ? error.message : 'Não foi possível salvar a atividade.'),
  })
  const salvarOcorrencia = useMutation({
    mutationFn: ({ id, body }: { id: string; body: OcorrenciaRequest }) => criarOcorrencia(id, body),
    onSuccess: async (_item, { id }) => {
      await queryClient.invalidateQueries({ queryKey: ['ocorrencias', id] })
      fechar('Ocorrência salva.')
    },
    onError: (error) => setErro(error instanceof ApiError ? error.message : 'Não foi possível salvar a ocorrência.'),
  })

  function abrir(qual: Ver) {
    setErro('')
    setSalvo('')
    setTalhaoDoRegistro(talhaoId ?? lista[0]?.id ?? '')
    setRegistro(qual)
  }

  function fechar(mensagem = '') {
    setRegistro(null)
    setErro('')
    setSalvo(mensagem)
  }

  const enviando = salvarAtividade.isPending || salvarOcorrencia.isPending

  return (
    <PaginaOperacional
      titulo="Atividades"
      descricao={
        fazenda
          ? `O que foi feito e o que foi visto em ${fazenda.nome}, talhão por talhão.`
          : 'O que foi feito e o que foi visto em cada talhão.'
      }
      escolha={escolha}
      acoes={
        lista.length > 0 && (
          <>
            <Button onClick={() => abrir('atividades')}>Registrar atividade</Button>
            <Button variant="quiet" onClick={() => abrir('ocorrencias')}>
              Registrar ocorrência
            </Button>
            <Button variant="quiet" onClick={() => setTalhoesAbertos(true)}>
              Talhões
            </Button>
          </>
        )
      }
      filtros={
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Chips
            rotulo="Mostrar"
            valor={ver}
            onChange={(id) => atualizar({ ver: id === 'ocorrencias' ? 'ocorrencias' : null, tipo: null })}
            opcoes={[
              { id: 'atividades', label: 'Atividades' },
              { id: 'ocorrencias', label: 'Ocorrências' },
            ]}
          />
          {ver === 'atividades' && (
            <label className="flex items-center gap-3 text-base text-nevoa sm:ml-auto">
              Tipo
              <select
                className="h-12 rounded-controle border border-linha bg-orvalho px-3 text-base text-tinta"
                value={tipo}
                onChange={(event) => atualizar({ tipo: event.target.value === 'todos' ? null : event.target.value })}
              >
                <option value="todos">Todos</option>
                {TIPOS_ATIVIDADE.map((item) => (
                  <option key={item} value={item}>
                    {rotuloAtividade(item)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      }
    >
      {salvo && (
        <p role="status" className="aviso-salvo px-6 pt-6 text-base font-medium text-chuva lg:px-10">
          {salvo}
        </p>
      )}
      {falhou && (
        <Falha
          mensagem={`Não foi possível carregar ${ver === 'atividades' ? 'as atividades' : 'as ocorrências'} de algum talhão.`}
          onTentar={() => consultas.forEach((consulta) => consulta.isError && consulta.refetch())}
        />
      )}
      {carregando && <p className="px-6 py-6 text-lg text-nevoa lg:px-10">Carregando registros…</p>}
      {!carregando && ver === 'atividades' && (
        <ListaAtividades
          linhas={linhasAtividade}
          filtrada={tipo !== 'todos'}
          onEditar={(linha) => setEdicao({ tipo: 'atividade', linha })}
        />
      )}
      {!carregando && ver === 'ocorrencias' && (
        <ListaOcorrencias
          linhas={linhasOcorrencia}
          fazendaId={fazenda?.id ?? ''}
          onEditar={(linha) => setEdicao({ tipo: 'ocorrencia', linha })}
        />
      )}

      <Modal
        open={edicao != null}
        title={edicao?.tipo === 'ocorrencia' ? 'Editar ocorrência' : 'Editar atividade'}
        onClose={() => setEdicao(null)}
        className="w-full max-w-lg"
      >
        {edicao && (
          <EditarRegistro
            key={edicao.tipo === 'atividade' ? edicao.linha.atividade.id : edicao.linha.ocorrencia.id}
            edicao={edicao}
            onConcluir={(aviso) => {
              setEdicao(null)
              setSalvo(aviso)
            }}
          />
        )}
      </Modal>

      <Modal open={talhoesAbertos} title="Talhões" onClose={() => setTalhoesAbertos(false)} className="w-full max-w-lg">
        {talhoesAbertos && fazenda && <GerenciarTalhoes fazendaId={fazenda.id} talhoes={lista} />}
      </Modal>

      <Modal
        open={registro != null}
        title={registro === 'ocorrencias' ? 'Registrar ocorrência' : 'Registrar atividade'}
        onClose={() => !enviando && fechar()}
        className="w-full max-w-lg"
      >
        {registro && (
          <>
            <Field label="Talhão">
              <select className={controle} value={talhaoDoRegistro} onChange={(event) => setTalhaoDoRegistro(event.target.value)}>
                {lista.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nome}
                    {item.cultura ? ` · ${item.cultura}` : ''}
                  </option>
                ))}
              </select>
            </Field>
            {registro === 'atividades' ? (
              <AtividadeForm
                enviando={enviando}
                onSubmit={(body) => salvarAtividade.mutate({ id: talhaoDoRegistro, body })}
                onCancelar={() => fechar()}
              />
            ) : (
              <OcorrenciaForm
                enviando={enviando}
                onSubmit={(body) => salvarOcorrencia.mutate({ id: talhaoDoRegistro, body })}
                onCancelar={() => fechar()}
              />
            )}
            {erro && (
              <p role="alert" className="mt-3 text-base text-perigo">
                {erro}
              </p>
            )}
          </>
        )}
      </Modal>
    </PaginaOperacional>
  )
}

function ListaAtividades({
  linhas,
  filtrada,
  onEditar,
}: {
  linhas: LinhaAtividade[]
  filtrada: boolean
  onEditar: (linha: LinhaAtividade) => void
}) {
  if (linhas.length === 0) {
    return (
      <p className="px-6 py-10 text-lg text-nevoa lg:px-10">
        {filtrada
          ? 'Nenhuma atividade deste tipo no recorte.'
          : 'Nenhuma atividade ainda. Registre aqui ou mande um relato em Mensagens.'}
      </p>
    )
  }
  const total = custoTotal(linhas)

  return (
    <div className="px-6 py-6 lg:px-10">
      <p className="text-base text-nevoa">
        {linhas.length} {linhas.length === 1 ? 'atividade' : 'atividades'}
        {total > 0 ? ` · ${moeda(total)} em custos lançados` : ''}
      </p>
      {agruparPorMes(linhas, (linha) => linha.atividade.dataAtividade).map((grupo) => (
        <section key={grupo.mes} className="mt-6">
          <h2 className="text-sm font-medium tracking-wide text-nevoa uppercase">{mesDoAno(grupo.mes)}</h2>
          <ul className="mt-2 border-t border-linha">
            {grupo.itens.map((linha) => {
              const { atividade, talhao } = linha
              return (
              <li
                key={atividade.id}
                className="grid gap-1 border-b border-linha py-4 sm:grid-cols-[7rem_minmax(0,14rem)_minmax(0,1fr)_auto] sm:gap-x-6"
              >
                <span className="text-base text-nevoa">{dataCurta(atividade.dataAtividade)}</span>
                <span className="min-w-0">
                  <span className="block text-lg font-medium">{rotuloAtividade(atividade.tipo)}</span>
                  <span className="block truncate text-base text-nevoa">{talhao.nome}</span>
                </span>
                <span className="min-w-0 text-base wrap-anywhere">
                  {atividade.descricao || <span className="text-nevoa">Sem descrição.</span>}
                  {atividade.insumos && <span className="mt-1 block text-nevoa">Insumos: {atividade.insumos}</span>}
                </span>
                <span className="flex flex-wrap items-start gap-2 sm:flex-col sm:items-end">
                  <span className="text-base">{atividade.custo != null ? moeda(atividade.custo) : ''}</span>
                  <Button variant="quiet" className="min-h-10 px-4 text-sm" onClick={() => onEditar(linha)}>
                    Editar
                  </Button>
                </span>
              </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

const tomSeveridade: Record<string, string> = {
  ALTA: 'border-perigo text-perigo',
  MEDIA: 'border-alerta text-alerta',
  BAIXA: 'border-sadio text-sadio',
}

function ListaOcorrencias({
  linhas,
  fazendaId,
  onEditar,
}: {
  linhas: LinhaOcorrencia[]
  fazendaId: string
  onEditar: (linha: LinhaOcorrencia) => void
}) {
  const queryClient = useQueryClient()
  const situacao = useMutation({
    mutationFn: ({ linha, resolvida }: { linha: LinhaOcorrencia; resolvida: boolean }) =>
      alterarSituacaoOcorrencia(linha.talhao.id, linha.ocorrencia.id, resolvida ? 'RESOLVIDA' : 'ABERTA'),
    onSuccess: (_item, { linha }) => queryClient.invalidateQueries({ queryKey: ['ocorrencias', linha.talhao.id] }),
  })

  if (linhas.length === 0) {
    return <p className="px-6 py-10 text-lg text-nevoa lg:px-10">Nenhuma ocorrência registrada no recorte.</p>
  }
  const abertas = linhas.filter((linha) => linha.ocorrencia.situacao === 'ABERTA').length

  return (
    <div className="px-6 py-6 lg:px-10">
      <p className="text-base text-nevoa">
        {linhas.length} {linhas.length === 1 ? 'ocorrência' : 'ocorrências'} · {abertas}{' '}
        {abertas === 1 ? 'aberta' : 'abertas'}
      </p>
      {situacao.isError && (
        <p role="alert" className="mt-3 text-base text-perigo">
          Não foi possível mudar a situação da ocorrência.
        </p>
      )}
      {agruparPorMes(linhas, (linha) => linha.ocorrencia.dataObservacao).map((grupo) => (
        <section key={grupo.mes} className="mt-6">
          <h2 className="text-sm font-medium tracking-wide text-nevoa uppercase">{mesDoAno(grupo.mes)}</h2>
          <ul className="mt-2 border-t border-linha">
            {grupo.itens.map((linha) => {
              const { ocorrencia, talhao } = linha
              const mudando = situacao.isPending && situacao.variables?.linha.ocorrencia.id === ocorrencia.id
              return (
              <li
                key={ocorrencia.id}
                className="grid gap-2 border-b border-linha py-4 sm:grid-cols-[7rem_minmax(0,14rem)_minmax(0,1fr)_auto] sm:gap-x-6"
              >
                <span className="text-base text-nevoa">{dataCurta(ocorrencia.dataObservacao)}</span>
                <span className="min-w-0">
                  <span className="block text-lg font-medium">{rotuloCategoria(ocorrencia.categoria)}</span>
                  <span className="block truncate text-base text-nevoa">{talhao.nome}</span>
                </span>
                <span className="min-w-0 text-base wrap-anywhere">
                  {ocorrencia.descricao}
                  {ocorrencia.evidenciaId && (
                    <Link
                      className="t-link mt-1 block text-chuva"
                      to={`/evidencias?fazenda=${encodeURIComponent(fazendaId)}&talhao=${encodeURIComponent(talhao.id)}`}
                    >
                      Ver a evidência
                    </Link>
                  )}
                </span>
                <span className="flex flex-wrap items-start gap-2 sm:justify-end">
                  <span
                    className={cn(
                      'inline-flex min-h-8 items-center rounded-controle border bg-cerca px-3 text-base',
                      tomSeveridade[ocorrencia.severidade] ?? 'border-linha',
                    )}
                  >
                    {rotuloSeveridade(ocorrencia.severidade)}
                  </span>
                  <span className="inline-flex min-h-8 items-center text-base text-nevoa">
                    {ocorrencia.situacao === 'ABERTA' ? 'Aberta' : 'Resolvida'}
                  </span>
                  <Button
                    variant="quiet"
                    className="min-h-10 px-4 text-sm"
                    disabled={mudando}
                    onClick={() => situacao.mutate({ linha, resolvida: ocorrencia.situacao === 'ABERTA' })}
                  >
                    {mudando ? 'Salvando…' : ocorrencia.situacao === 'ABERTA' ? 'Marcar resolvida' : 'Reabrir'}
                  </Button>
                  <Button variant="quiet" className="min-h-10 px-4 text-sm" onClick={() => onEditar(linha)}>
                    Editar
                  </Button>
                </span>
              </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

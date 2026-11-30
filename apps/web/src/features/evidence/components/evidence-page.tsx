import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { analisarFoto, enviarEvidencia, listarDiagnosticos, listarEvidencias } from '@/features/evidence/api.ts'
import { AnaliseFoto } from '@/features/evidence/components/analise-foto.tsx'
import { MidiaEvidencia } from '@/features/evidence/components/midia-evidencia.tsx'
import {
  fraseDoDiagnostico,
  porcentagem,
  rotuloTipoEvidencia,
  tipoDoArquivo,
  tomDoResultado,
  type Diagnostico,
  type Evidencia,
  type TipoEvidencia,
} from '@/features/evidence/types.ts'
import type { Talhao } from '@/features/farms/types/index.ts'
import { useFazendaEscolhida } from '@/features/farms/use-fazenda-escolhida.ts'
import { useConexao } from '@/shared/offline/conexao.ts'
import { Falha, PaginaOperacional } from '@/shared/components/layout/pagina-operacional.tsx'
import { Button } from '@/shared/components/ui/button.tsx'
import { Chips } from '@/shared/components/ui/chips.tsx'
import { Field } from '@/shared/components/ui/field.tsx'
import { Modal } from '@/shared/components/ui/modal.tsx'
import { ApiError } from '@/shared/lib/api.ts'
import { cn } from '@/shared/lib/cn.ts'
import { dataHora, tamanhoArquivo } from '@/shared/lib/format.ts'

const controle = 'h-12 w-full rounded-controle border border-linha bg-orvalho px-3 text-base text-tinta'
const tipos: Array<TipoEvidencia | 'todas'> = ['todas', 'FOTO', 'AUDIO', 'VIDEO', 'DOCUMENTO']

type Item = { evidencia: Evidencia; talhao: Talhao; diagnostico: Diagnostico | null }

export function EvidencePage() {
  const escolha = useFazendaEscolhida()
  const { fazenda, talhoes, talhaoId, params, atualizar } = escolha
  const lista = talhoes.data ?? []
  const tipo = (tipos as string[]).includes(params.get('tipo') ?? '') ? (params.get('tipo') as TipoEvidencia) : 'todas'
  const [envioAberto, setEnvioAberto] = useState(false)
  const [analise, setAnalise] = useState<Item | null>(null)
  const [aviso, setAviso] = useState('')

  const evidencias = useQueries({
    queries: lista.map((talhao) => ({ queryKey: ['evidencias', talhao.id], queryFn: () => listarEvidencias(talhao.id) })),
  })
  const diagnosticos = useQueries({
    queries: lista.map((talhao) => ({ queryKey: ['diagnosticos', talhao.id], queryFn: () => listarDiagnosticos(talhao.id) })),
  })

  // A lista de diagnósticos vem do mais novo para o mais antigo: o primeiro de cada foto é o atual.
  const ultimoPorFoto = new Map<string, Diagnostico>()
  for (const consulta of diagnosticos) {
    for (const diagnostico of consulta.data ?? []) {
      if (!ultimoPorFoto.has(diagnostico.evidenciaId)) ultimoPorFoto.set(diagnostico.evidenciaId, diagnostico)
    }
  }
  const itens: Item[] = lista
    .flatMap((talhao, indice) =>
      (evidencias[indice]?.data ?? []).map((evidencia) => ({
        evidencia,
        talhao,
        diagnostico: ultimoPorFoto.get(evidencia.id) ?? null,
      })),
    )
    .filter((item) => (!talhaoId || item.talhao.id === talhaoId) && (tipo === 'todas' || item.evidencia.tipo === tipo))
    .sort((a, b) => b.evidencia.criadaEm.localeCompare(a.evidencia.criadaEm))
  const carregando = evidencias.some((consulta) => consulta.isPending)
  const falhou = evidencias.some((consulta) => consulta.isError)

  return (
    <PaginaOperacional
      titulo="Evidências"
      descricao={
        fazenda
          ? `Fotos, áudios e documentos dos talhões de ${fazenda.nome}. Uma foto de folha pode passar pelo modelo de doenças.`
          : 'Fotos, áudios e documentos de cada talhão.'
      }
      escolha={escolha}
      acoes={lista.length > 0 && <Button onClick={() => setEnvioAberto(true)}>Enviar arquivo</Button>}
      filtros={
        <Chips
          rotulo="Tipo"
          valor={tipo}
          onChange={(id) => atualizar({ tipo: id === 'todas' ? null : id })}
          opcoes={tipos.map((item) => ({ id: item, label: item === 'todas' ? 'Todas' : rotuloTipoEvidencia[item] }))}
        />
      }
    >
      {aviso && (
        <p role="status" className="aviso-salvo px-6 pt-6 text-base font-medium text-chuva lg:px-10">
          {aviso}
        </p>
      )}
      {falhou && (
        <Falha
          mensagem="Não foi possível carregar as evidências de algum talhão."
          onTentar={() => evidencias.forEach((consulta) => consulta.isError && consulta.refetch())}
        />
      )}
      {carregando && <p className="px-6 py-6 text-lg text-nevoa lg:px-10">Carregando evidências…</p>}
      {!carregando && itens.length === 0 && (
        <p className="px-6 py-10 text-lg text-nevoa lg:px-10">
          {tipo === 'todas'
            ? 'Nenhuma evidência ainda. Envie uma foto aqui ou mande um relato com foto em Mensagens.'
            : 'Nenhuma evidência deste tipo no recorte.'}
        </p>
      )}
      {!carregando && itens.length > 0 && (
        <ul className="grid gap-4 px-6 py-6 sm:grid-cols-2 lg:px-10 xl:grid-cols-3">
          {itens.map((item) => (
            <li key={item.evidencia.id} className="flex min-w-0 flex-col gap-3 rounded-controle border border-linha bg-cerca p-4">
              <MidiaEvidencia evidencia={item.evidencia} />
              <div className="min-w-0">
                <p className="truncate text-base font-medium" title={item.evidencia.nomeOriginal}>
                  {rotuloTipoEvidencia[item.evidencia.tipo]} · {item.talhao.nome}
                </p>
                <p className="text-base text-nevoa">
                  {dataHora(item.evidencia.criadaEm)} · {tamanhoArquivo(item.evidencia.tamanhoBytes)}
                </p>
              </div>
              {item.evidencia.tipo === 'FOTO' && (
                <div className="mt-auto flex flex-col items-start gap-2">
                  {item.diagnostico && (
                    <p className={cn('text-base font-medium', tomDoResultado(item.diagnostico))}>
                      {fraseDoDiagnostico(item.diagnostico)}
                      {item.diagnostico.confianca != null ? ` · ${porcentagem(item.diagnostico.confianca)}` : ''}
                      {item.diagnostico.simulado ? ' (simulado)' : ''}
                    </p>
                  )}
                  <Button variant="quiet" onClick={() => setAnalise(item)}>
                    {item.diagnostico ? 'Ver análise' : 'Analisar doença'}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <Modal open={envioAberto} title="Enviar arquivo" onClose={() => setEnvioAberto(false)} className="w-full max-w-lg">
        {envioAberto && (
          <EnviarEvidencia
            talhoes={lista}
            talhaoInicial={talhaoId ?? lista[0]?.id ?? ''}
            onCancelar={() => setEnvioAberto(false)}
            onEnviado={(evidencia, talhao, diagnostico) => {
              setEnvioAberto(false)
              setAviso(`${rotuloTipoEvidencia[evidencia.tipo]} enviada para ${talhao.nome}.`)
              if (diagnostico) setAnalise({ evidencia, talhao, diagnostico })
            }}
          />
        )}
      </Modal>

      <Modal open={analise != null} title="Doença na foto" onClose={() => setAnalise(null)} className="w-full max-w-lg">
        {analise && (
          <AnaliseFoto
            key={analise.evidencia.id}
            evidencia={analise.evidencia}
            talhao={analise.talhao}
            ultimo={analise.diagnostico}
            onFechar={() => setAnalise(null)}
          />
        )}
      </Modal>
    </PaginaOperacional>
  )
}

function EnviarEvidencia({
  talhoes,
  talhaoInicial,
  onCancelar,
  onEnviado,
}: {
  talhoes: Talhao[]
  talhaoInicial: string
  onCancelar: () => void
  onEnviado: (evidencia: Evidencia, talhao: Talhao, diagnostico: Diagnostico | null) => void
}) {
  const queryClient = useQueryClient()
  const online = useConexao()
  const [talhaoId, setTalhaoId] = useState(talhaoInicial)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [analisar, setAnalisar] = useState(true)
  const [erro, setErro] = useState('')
  const tipo = arquivo ? tipoDoArquivo(arquivo) : null

  const enviar = useMutation({
    mutationFn: async () => {
      const talhao = talhoes.find((item) => item.id === talhaoId)
      if (!talhao || !arquivo || !tipo) throw new Error('Escolha o talhão e o arquivo.')
      const evidencia = await enviarEvidencia(talhao.id, tipo, arquivo)
      await queryClient.invalidateQueries({ queryKey: ['evidencias', talhao.id] })
      let diagnostico: Diagnostico | null = null
      if (tipo === 'FOTO' && analisar) {
        // A foto já está salva; se o modelo falhar, a pessoa analisa depois pelo cartão.
        diagnostico = await analisarFoto(evidencia.id, null).catch(() => null)
        await queryClient.invalidateQueries({ queryKey: ['diagnosticos', talhao.id] })
      }
      return { evidencia, talhao, diagnostico }
    },
    onSuccess: ({ evidencia, talhao, diagnostico }) => onEnviado(evidencia, talhao, diagnostico),
    onError: (error) => setErro(error instanceof ApiError || error instanceof Error ? error.message : 'Não foi possível enviar.'),
  })

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setErro('')
    if (!arquivo) {
      setErro('Escolha o arquivo.')
      return
    }
    if (!tipo) {
      setErro('Envie foto (JPEG, PNG, WebP), áudio, vídeo MP4 ou PDF.')
      return
    }
    enviar.mutate()
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {!online && (
        <p role="status" className="mb-4 text-base text-alerta">
          Sem internet agora. Para guardar uma foto e enviar depois, use Mensagens: o relato fica salvo no aparelho.
        </p>
      )}
      <Field label="Talhão">
        <select className={controle} value={talhaoId} onChange={(event) => setTalhaoId(event.target.value)}>
          {talhoes.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nome}
              {item.cultura ? ` · ${item.cultura}` : ''}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Arquivo">
        <input
          className="block w-full text-base text-tinta file:mr-3 file:min-h-12 file:rounded-controle file:border file:border-linha file:bg-orvalho file:px-3"
          type="file"
          accept="image/jpeg,image/png,image/webp,audio/*,video/mp4,application/pdf"
          disabled={enviar.isPending}
          onChange={(event) => {
            setErro('')
            setArquivo(event.target.files?.[0] ?? null)
          }}
        />
      </Field>
      {tipo === 'FOTO' && (
        <label className="mb-6 flex items-start gap-3 text-base text-tinta">
          <input
            type="checkbox"
            className="mt-1 size-4 accent-chuva"
            checked={analisar}
            onChange={(event) => setAnalisar(event.target.checked)}
          />
          <span>Analisar doença na foto depois de enviar.</span>
        </label>
      )}
      {erro && (
        <p role="alert" className="mb-4 text-base text-perigo">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={enviar.isPending || !online}>
          {enviar.isPending ? 'Enviando…' : 'Enviar'}
        </Button>
        <Button type="button" variant="quiet" onClick={onCancelar} disabled={enviar.isPending}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}

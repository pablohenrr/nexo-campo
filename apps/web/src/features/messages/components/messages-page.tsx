import { useQuery } from '@tanstack/react-query'
import { Camera, CloudOff, FileAudio, RotateCw, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { MensagemCampo } from '@/features/activities/types/index.ts'
import { ouvirSessao, sessaoAtual } from '@/features/auth/session.ts'
import { listarMensagens } from '@/features/diagnosis/api.ts'
import { GravadorAudio } from '@/features/diagnosis/components/gravador-audio.tsx'
import { enviarRelato, sincronizarRascunhos, tentarDeNovo } from '@/features/messages/envio.ts'
import { useConexao } from '@/shared/offline/conexao.ts'
import { removerRascunho, useRascunhos, type Rascunho } from '@/shared/offline/rascunhos.ts'
import { Button } from '@/shared/components/ui/button.tsx'
import { ApiError } from '@/shared/lib/api.ts'
import { cn } from '@/shared/lib/cn.ts'
import { dataHora, rotuloAtividade, rotuloCategoria } from '@/shared/lib/format.ts'

const situacoes: Record<string, string> = {
  REGISTRADA: 'Registrado no talhão',
  SEM_TALHAO: 'Falta dizer o talhão',
  IGNORADA: 'Nada para registrar',
  FALHOU: 'A leitura falhou',
}

const faltas: Record<string, string> = {
  nomeTalhao: 'talhão',
  data: 'data',
  insumos: 'insumos',
  custo: 'custo',
  descricao: 'descrição',
}

const exemplos = [
  'Apliquei 2 litros de glifosato no Talhão 01 hoje, gastei 800 reais.',
  'Vi lagarta no Talhão 03, ataque médio nas bordas.',
  'Terminei a colheita do talhão da baixada ontem.',
]

/**
 * Conversa com o assistente de campo dentro do sistema: o mesmo caminho do WhatsApp. Sem internet,
 * o relato fica guardado no aparelho e sai sozinho quando a conexão volta.
 */
export function MessagesPage() {
  const sessao = useSyncExternalStore(ouvirSessao, sessaoAtual, () => null)
  const mensagens = useQuery({ queryKey: ['mensagens'], queryFn: listarMensagens })
  const rascunhos = useRascunhos(sessao?.usuarioId ?? null)
  const online = useConexao()
  const fim = useRef<HTMLDivElement>(null)
  const conversa = [...(mensagens.data ?? [])].sort((a, b) => a.criadaEm.localeCompare(b.criadaEm))

  useEffect(() => {
    fim.current?.scrollIntoView({ block: 'end' })
  }, [conversa.length, rascunhos.length])

  return (
    <section className="flex h-full min-h-0 flex-col bg-claridade">
      <header className="border-b border-linha px-6 py-6 lg:px-10">
        <h1 className="text-4xl leading-none">Mensagens</h1>
        <p className="mt-3 max-w-3xl text-xl leading-snug">
          Conte o que aconteceu no campo, como no WhatsApp. O assistente registra no talhão citado.
        </p>
        {!online && (
          <p role="status" className="mt-3 flex items-center gap-2 text-base text-alerta">
            <CloudOff aria-hidden="true" size={18} />
            Sem internet. O que você mandar fica guardado neste aparelho e sai quando a conexão voltar.
          </p>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 lg:px-10">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          {mensagens.isPending && <p className="text-lg text-nevoa">Carregando a conversa…</p>}
          {mensagens.isError && (
            <div>
              <p role="alert" className="text-lg text-perigo">
                {mensagens.error instanceof ApiError && mensagens.error.status === 0
                  ? 'Sem conexão com a API. A conversa aparece quando a conexão voltar.'
                  : 'Não foi possível carregar a conversa.'}
              </p>
              <Button className="mt-3" variant="quiet" onClick={() => mensagens.refetch()}>
                Tentar de novo
              </Button>
            </div>
          )}
          {mensagens.isSuccess && conversa.length === 0 && rascunhos.length === 0 && (
            <div className="rounded-controle border border-linha bg-cerca p-5">
              <p className="text-lg">Nenhuma mensagem ainda. Experimente escrever:</p>
              <ul className="mt-3 flex flex-col gap-2 text-base text-nevoa">
                {exemplos.map((exemplo) => (
                  <li key={exemplo}>“{exemplo}”</li>
                ))}
              </ul>
              <p className="mt-3 text-base text-nevoa">Também dá para mandar foto ou gravar um áudio.</p>
            </div>
          )}
          {conversa.map((mensagem) => (
            <Troca key={mensagem.id} mensagem={mensagem} />
          ))}
          {rascunhos.map((rascunho) => (
            <RascunhoItem key={rascunho.id} rascunho={rascunho} online={online} />
          ))}
          <div ref={fim} />
        </div>
      </div>

      <Compositor pendentes={rascunhos.length} />
    </section>
  )
}

function Troca({ mensagem }: { mensagem: MensagemCampo }) {
  const leitura = mensagem.interpretacao
  const origem = mensagem.texto || mensagem.transcricao
  const faltantes = (leitura?.camposFaltantes ?? []).map((campo) => faltas[campo] ?? campo)
  const resumo = leitura?.atividade
    ? `${rotuloAtividade(leitura.atividade.tipo)}${leitura.nomeTalhao ? ` · ${leitura.nomeTalhao}` : ''}`
    : leitura?.ocorrencia
      ? `${rotuloCategoria(leitura.ocorrencia.categoria)}${leitura.nomeTalhao ? ` · ${leitura.nomeTalhao}` : ''}`
      : null

  return (
    <article className="flex flex-col gap-2">
      <div className="ml-auto max-w-[85%] rounded-controle bg-chuva px-4 py-3 text-cerca">
        {mensagem.evidenciaId && (
          <span className="mb-1 flex items-center gap-2 text-sm opacity-90">
            <Camera aria-hidden="true" size={16} />
            Com anexo
          </span>
        )}
        {mensagem.transcricao && !mensagem.texto && (
          <span className="mb-1 flex items-center gap-2 text-sm opacity-90">
            <FileAudio aria-hidden="true" size={16} />
            Áudio transcrito
          </span>
        )}
        <p className="text-base wrap-anywhere whitespace-pre-line">{origem || 'Mensagem sem texto.'}</p>
        <p className="mt-1 text-right text-sm opacity-80">
          {dataHora(mensagem.criadaEm)} · {mensagem.canal === 'WHATSAPP' ? 'WhatsApp' : 'App'}
        </p>
      </div>
      <div className="mr-auto max-w-[85%] rounded-controle border border-linha bg-cerca px-4 py-3">
        <p className="text-base wrap-anywhere whitespace-pre-line">
          {mensagem.resposta || leitura?.resumo || 'Recebido.'}
        </p>
        <p
          className={cn(
            'mt-2 text-sm font-medium',
            mensagem.situacao === 'REGISTRADA' ? 'text-sadio' : mensagem.situacao === 'FALHOU' ? 'text-perigo' : 'text-alerta',
          )}
        >
          {situacoes[mensagem.situacao] ?? mensagem.situacao}
          {resumo ? ` · ${resumo}` : ''}
          {leitura ? ` · ${Math.round(leitura.confianca * 100)}% de confiança` : ''}
        </p>
        {faltantes.length > 0 && <p className="mt-1 text-sm text-nevoa">Faltou: {faltantes.join(', ')}.</p>}
        {mensagem.situacao === 'REGISTRADA' && (
          <Link to={mensagem.ocorrenciaId ? '/atividades?ver=ocorrencias' : '/atividades'} className="t-link mt-2 inline-block text-sm text-chuva">
            Ver em Atividades
          </Link>
        )}
      </div>
    </article>
  )
}

function RascunhoItem({ rascunho, online }: { rascunho: Rascunho; online: boolean }) {
  const [removendo, setRemovendo] = useState(false)
  const estado =
    rascunho.situacao === 'enviando'
      ? 'Enviando…'
      : rascunho.situacao === 'falhou'
        ? `Não foi enviado: ${rascunho.erro ?? 'erro desconhecido'}`
        : online
          ? 'Na fila para enviar'
          : 'Guardado no aparelho · sai quando a internet voltar'

  return (
    <article className="ml-auto max-w-[85%] rounded-controle border border-dashed border-chuva bg-cerca px-4 py-3">
      {rascunho.nomeArquivo && (
        <span className="mb-1 flex items-center gap-2 text-sm text-nevoa">
          <Camera aria-hidden="true" size={16} />
          {rascunho.tipoArquivo?.startsWith('audio/') ? 'Áudio gravado' : 'Foto anexada'}
        </span>
      )}
      <p className="text-base wrap-anywhere whitespace-pre-line">{rascunho.texto || 'Relato sem texto.'}</p>
      <p className={cn('mt-2 text-sm', rascunho.situacao === 'falhou' ? 'text-perigo' : 'text-alerta')}>{estado}</p>
      {rascunho.situacao === 'falhou' && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="quiet" className="min-h-10" onClick={() => void tentarDeNovo(rascunho)} disabled={!online}>
            <RotateCw aria-hidden="true" size={16} className="mr-2" />
            Tentar de novo
          </Button>
          <Button
            variant="quiet"
            className="min-h-10"
            disabled={removendo}
            onClick={async () => {
              setRemovendo(true)
              await removerRascunho(rascunho.id, rascunho.usuarioId)
            }}
          >
            <Trash2 aria-hidden="true" size={16} className="mr-2" />
            Descartar
          </Button>
        </div>
      )}
    </article>
  )
}

function Compositor({ pendentes }: { pendentes: number }) {
  const foto = useRef<HTMLInputElement>(null)
  const online = useConexao()
  const [texto, setTexto] = useState('')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [gravando, setGravando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [anterior, setAnterior] = useState({ online, pendentes })
  // O aviso de relato guardado sai quando a conexão volta ou a fila de rascunhos esvazia.
  // Só nas viradas: com a API fora do ar o relato também fica guardado mesmo com o aparelho "online".
  if (anterior.online !== online || anterior.pendentes !== pendentes) {
    const voltou = !anterior.online && online
    const esvaziou = anterior.pendentes > 0 && pendentes === 0
    setAnterior({ online, pendentes })
    if (voltou || esvaziou) setAviso('')
  }
  const audio = arquivo?.type.startsWith('audio/') ? arquivo : null

  async function enviar(event: FormEvent) {
    event.preventDefault()
    setErro('')
    setAviso('')
    if (gravando) {
      setErro('Pare a gravação antes de enviar.')
      return
    }
    if (!texto.trim() && !arquivo) {
      setErro('Escreva o relato, grave um áudio ou escolha uma foto.')
      return
    }
    setEnviando(true)
    try {
      const resultado = await enviarRelato({ texto: texto.trim() || null, arquivo })
      setTexto('')
      setArquivo(null)
      if (foto.current) foto.current.value = ''
      if (resultado.situacao === 'guardado') setAviso('Sem conexão: o relato ficou guardado e sai quando a internet voltar.')
      else void sincronizarRascunhos()
    } catch (error) {
      setErro(error instanceof ApiError ? error.message : 'Não foi possível enviar o relato.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="border-t border-linha bg-cerca px-6 py-4 lg:px-10">
      <div className="mx-auto flex max-w-3xl flex-col gap-3">
        <label className="sr-only" htmlFor="relato-texto">
          Relato
        </label>
        <textarea
          id="relato-texto"
          className="min-h-20 w-full rounded-controle border border-linha bg-orvalho px-3 py-2 text-base text-tinta"
          placeholder="Ex.: Pulverizei fungicida no Talhão 02 hoje."
          value={texto}
          maxLength={4000}
          disabled={enviando}
          onChange={(event) => setTexto(event.target.value)}
        />
        <GravadorAudio
          arquivo={audio}
          onArquivo={(file) => {
            if (foto.current) foto.current.value = ''
            setErro('')
            setArquivo(file)
          }}
          onGravando={setGravando}
          desabilitado={enviando}
        >
          <input
            ref={foto}
            aria-label="Foto"
            className="block w-full text-base text-tinta file:mr-3 file:min-h-12 file:rounded-controle file:border file:border-linha file:bg-orvalho file:px-3"
            type="file"
            accept="image/*"
            capture="environment"
            disabled={enviando || gravando}
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null
              if (file && !file.type.startsWith('image/')) {
                event.target.value = ''
                setErro('Escolha uma foto.')
                return
              }
              setErro('')
              setArquivo(file)
            }}
          />
        </GravadorAudio>
        {erro && (
          <p role="alert" className="text-base text-perigo">
            {erro}
          </p>
        )}
        {aviso && (
          <p role="status" className="text-base text-alerta">
            {aviso}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={enviando || gravando}>
            {enviando ? 'Enviando…' : online ? 'Enviar' : 'Guardar para enviar depois'}
          </Button>
        </div>
      </div>
    </form>
  )
}

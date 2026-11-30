import type { MensagemCampo } from '@/features/activities/types/index.ts'
import { sessaoAtual } from '@/features/auth/session.ts'
import { ApiError, api } from '@/shared/lib/api.ts'
import { queryClient } from '@/shared/lib/query.ts'
import { novoId } from '@/shared/offline/conexao.ts'
import {
  atualizarRascunho,
  guardarRascunho,
  listarRascunhos,
  removerRascunho,
  type Rascunho,
} from '@/shared/offline/rascunhos.ts'

export type Relato = { texto: string | null; arquivo: File | null }
export type ResultadoEnvio = { situacao: 'enviado'; mensagem: MensagemCampo } | { situacao: 'guardado' }

/** Envia com a chave do aparelho. Se a mesma chave chegar de novo, a API devolve o registro já criado. */
export function enviarComChave(relato: Relato, chave: string) {
  const body = new FormData()
  if (relato.texto) body.set('texto', relato.texto)
  if (relato.arquivo) body.set('arquivo', relato.arquivo)
  return api<MensagemCampo>('/api/ingestao/mensagens', {
    method: 'POST',
    body,
    headers: { 'Idempotency-Key': chave },
  })
}

// Sem resposta ou erro do servidor (5xx): vai para a fila e tenta de novo depois. Reenviar é seguro
// porque a chave de envio impede registro duplicado. Só erro de conteúdo (4xx) volta para a pessoa.
function semRede(error: unknown) {
  return error instanceof ApiError && (error.status === 0 || error.status >= 500)
}

/**
 * Envia o relato. Sem internet, ou se a requisição não sai, guarda como rascunho no aparelho para
 * mandar ao reconectar. Erros de conteúdo (400) voltam para a pessoa corrigir na hora.
 */
export async function enviarRelato(relato: Relato): Promise<ResultadoEnvio> {
  const sessao = sessaoAtual()
  if (!sessao) throw new ApiError(401, 'A sessão expirou. Entre de novo.')
  const chave = novoId()

  if (navigator.onLine) {
    try {
      const mensagem = await enviarComChave(relato, chave)
      await atualizarTelas()
      return { situacao: 'enviado', mensagem }
    } catch (error) {
      if (!semRede(error)) throw error
    }
  }

  await guardarRascunho({
    id: chave,
    usuarioId: sessao.usuarioId,
    texto: relato.texto,
    arquivo: relato.arquivo,
    nomeArquivo: relato.arquivo?.name ?? null,
    tipoArquivo: relato.arquivo?.type ?? null,
    criadoEm: new Date().toISOString(),
    situacao: 'pendente',
    erro: null,
  })
  return { situacao: 'guardado' }
}

let emAndamento: Promise<number> | null = null

/**
 * Manda os rascunhos pendentes, um de cada vez e na ordem em que foram feitos. Para na primeira falha
 * de rede (ainda sem sinal); erro de conteúdo marca só aquele rascunho, que fica para a pessoa decidir.
 * Devolve quantos foram enviados.
 */
export function sincronizarRascunhos(): Promise<number> {
  if (emAndamento) return emAndamento
  emAndamento = (async () => {
    const sessao = sessaoAtual()
    if (!sessao || !navigator.onLine) return 0
    let enviados = 0
    for (const rascunho of await listarRascunhos(sessao.usuarioId)) {
      if (rascunho.situacao === 'falhou') continue
      await atualizarRascunho(rascunho.id, sessao.usuarioId, { situacao: 'enviando', erro: null })
      try {
        await enviarComChave(relatoDo(rascunho), rascunho.id)
        await removerRascunho(rascunho.id, sessao.usuarioId)
        enviados += 1
      } catch (error) {
        if (semRede(error) || (error instanceof ApiError && error.status === 401)) {
          await atualizarRascunho(rascunho.id, sessao.usuarioId, { situacao: 'pendente' })
          break
        }
        await atualizarRascunho(rascunho.id, sessao.usuarioId, {
          situacao: 'falhou',
          erro: error instanceof ApiError ? error.message : 'Não foi possível enviar.',
        })
      }
    }
    if (enviados > 0) await atualizarTelas()
    return enviados
  })().finally(() => {
    emAndamento = null
  })
  return emAndamento
}

export async function tentarDeNovo(rascunho: Rascunho) {
  await atualizarRascunho(rascunho.id, rascunho.usuarioId, { situacao: 'pendente', erro: null })
  return sincronizarRascunhos()
}

function relatoDo(rascunho: Rascunho): Relato {
  const arquivo = rascunho.arquivo
    ? new File([rascunho.arquivo], rascunho.nomeArquivo ?? 'arquivo', { type: rascunho.tipoArquivo ?? rascunho.arquivo.type })
    : null
  return { texto: rascunho.texto, arquivo }
}

async function atualizarTelas() {
  await Promise.all(
    ['mensagens', 'atividades', 'ocorrencias', 'evidencias'].map((chave) =>
      queryClient.invalidateQueries({ queryKey: [chave] }),
    ),
  )
}

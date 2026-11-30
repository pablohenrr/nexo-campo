import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { apagarAtividade, atualizarAtividade } from '@/features/activities/api.ts'
import type { LinhaAtividade, LinhaOcorrencia } from '@/features/activities/registros.ts'
import type { AtividadeRequest, OcorrenciaRequest } from '@/features/activities/types/index.ts'
import { AtividadeForm, OcorrenciaForm } from '@/features/dashboard/components/register-sheet.tsx'
import { apagarOcorrencia, atualizarOcorrencia } from '@/features/diagnosis/api.ts'
import { Button } from '@/shared/components/ui/button.tsx'
import { ApiError } from '@/shared/lib/api.ts'

export type Edicao = { tipo: 'atividade'; linha: LinhaAtividade } | { tipo: 'ocorrencia'; linha: LinhaOcorrencia }

/** Edita ou apaga uma atividade ou ocorrência. Apagar pede confirmação na própria tela. */
export function EditarRegistro({ edicao, onConcluir }: { edicao: Edicao; onConcluir: (aviso: string) => void }) {
  const queryClient = useQueryClient()
  const [confirmando, setConfirmando] = useState(false)
  const [erro, setErro] = useState('')
  const talhaoId = edicao.linha.talhao.id
  const chave = edicao.tipo === 'atividade' ? 'atividades' : 'ocorrencias'
  const nome = edicao.tipo === 'atividade' ? 'atividade' : 'ocorrência'

  const salvar = useMutation({
    mutationFn: async (body: AtividadeRequest | OcorrenciaRequest): Promise<void> => {
      if (edicao.tipo === 'atividade') await atualizarAtividade(talhaoId, edicao.linha.atividade.id, body as AtividadeRequest)
      else await atualizarOcorrencia(talhaoId, edicao.linha.ocorrencia.id, body as OcorrenciaRequest)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [chave, talhaoId] })
      onConcluir(edicao.tipo === 'atividade' ? 'Atividade atualizada.' : 'Ocorrência atualizada.')
    },
    onError: (error) => setErro(error instanceof ApiError ? error.message : `Não foi possível salvar a ${nome}.`),
  })

  const apagar = useMutation({
    mutationFn: () =>
      edicao.tipo === 'atividade'
        ? apagarAtividade(talhaoId, edicao.linha.atividade.id)
        : apagarOcorrencia(talhaoId, edicao.linha.ocorrencia.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [chave, talhaoId] })
      onConcluir(edicao.tipo === 'atividade' ? 'Atividade apagada.' : 'Ocorrência apagada.')
    },
    onError: (error) => setErro(error instanceof ApiError ? error.message : `Não foi possível apagar a ${nome}.`),
  })

  const ocupado = salvar.isPending || apagar.isPending

  return (
    <div>
      <p className="mb-4 text-base text-nevoa">{edicao.linha.talhao.nome}</p>
      {edicao.tipo === 'atividade' ? (
        <AtividadeForm
          enviando={ocupado}
          rotulo="Salvar alterações"
          inicial={{
            tipo: edicao.linha.atividade.tipo,
            descricao: edicao.linha.atividade.descricao,
            dataAtividade: edicao.linha.atividade.dataAtividade,
            custo: edicao.linha.atividade.custo,
            insumos: edicao.linha.atividade.insumos,
          }}
          onSubmit={(body) => salvar.mutate(body)}
          onCancelar={() => onConcluir('')}
        />
      ) : (
        <OcorrenciaForm
          enviando={ocupado}
          rotulo="Salvar alterações"
          inicial={{
            categoria: edicao.linha.ocorrencia.categoria,
            severidade: edicao.linha.ocorrencia.severidade,
            descricao: edicao.linha.ocorrencia.descricao,
            dataObservacao: edicao.linha.ocorrencia.dataObservacao,
            evidenciaId: edicao.linha.ocorrencia.evidenciaId,
          }}
          onSubmit={(body) => salvar.mutate(body)}
          onCancelar={() => onConcluir('')}
        />
      )}

      <div className="mt-6 border-t border-linha pt-4">
        {confirmando ? (
          <div className="flex flex-col gap-3">
            <p className="text-base">Apagar esta {nome}? Não dá para desfazer.</p>
            <div className="flex flex-wrap gap-2">
              <Button className="border-perigo bg-perigo" onClick={() => apagar.mutate()} disabled={ocupado}>
                {apagar.isPending ? 'Apagando…' : `Apagar ${nome}`}
              </Button>
              <Button variant="quiet" onClick={() => setConfirmando(false)} disabled={ocupado}>
                Manter
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="quiet" className="text-perigo" onClick={() => setConfirmando(true)} disabled={ocupado}>
            Apagar {nome}
          </Button>
        )}
      </div>
      {erro && (
        <p role="alert" className="mt-3 text-base text-perigo">
          {erro}
        </p>
      )}
    </div>
  )
}

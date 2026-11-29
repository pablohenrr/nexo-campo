import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { criarOcorrencia } from '@/features/diagnosis/api.ts'
import { analisarFoto, listarCulturasSuportadas } from '@/features/evidence/api.ts'
import { MidiaEvidencia } from '@/features/evidence/components/midia-evidencia.tsx'
import { fraseDoDiagnostico, porcentagem, tomDoResultado, type Diagnostico, type Evidencia } from '@/features/evidence/types.ts'
import type { Talhao } from '@/features/farms/types/index.ts'
import { Button } from '@/shared/components/ui/button.tsx'
import { Field } from '@/shared/components/ui/field.tsx'
import { ApiError } from '@/shared/lib/api.ts'
import { cn } from '@/shared/lib/cn.ts'
import { hojeIso } from '@/shared/lib/format.ts'

const controle = 'h-12 w-full rounded-controle border border-linha bg-orvalho px-3 text-base text-tinta'

/**
 * Passa a foto pelo modelo de doenças e mostra a leitura como hipótese. Uma doença provável pode virar
 * ocorrência do talhão, com a foto anexada.
 */
export function AnaliseFoto({
  evidencia,
  talhao,
  ultimo,
  onFechar,
}: {
  evidencia: Evidencia
  talhao: Talhao
  ultimo: Diagnostico | null
  onFechar: () => void
}) {
  const queryClient = useQueryClient()
  const [cultura, setCultura] = useState('auto')
  const [resultado, setResultado] = useState<Diagnostico | null>(ultimo)
  const [ocorrenciaCriada, setOcorrenciaCriada] = useState(false)
  const culturas = useQuery({ queryKey: ['culturas-suportadas'], queryFn: listarCulturasSuportadas, staleTime: Infinity })

  const analisar = useMutation({
    mutationFn: () => analisarFoto(evidencia.id, cultura === 'auto' ? null : cultura),
    onSuccess: async (diagnostico) => {
      setResultado(diagnostico)
      setOcorrenciaCriada(false)
      await queryClient.invalidateQueries({ queryKey: ['diagnosticos', talhao.id] })
    },
  })

  const registrar = useMutation({
    mutationFn: (diagnostico: Diagnostico) =>
      criarOcorrencia(talhao.id, {
        categoria: 'DOENCA',
        severidade: 'MEDIA',
        descricao: `${diagnostico.nomeDoenca ?? 'Doença'} provável na foto (${porcentagem(diagnostico.confianca)} de confiança do modelo). Confirmar no campo.`,
        dataObservacao: hojeIso(),
        evidenciaId: evidencia.id,
      }),
    onSuccess: async () => {
      setOcorrenciaCriada(true)
      await queryClient.invalidateQueries({ queryKey: ['ocorrencias', talhao.id] })
    },
  })

  return (
    <div className="flex flex-col gap-4">
      <MidiaEvidencia evidencia={evidencia} />
      <p className="text-base text-nevoa">
        {talhao.nome}
        {talhao.cultura ? ` · ${talhao.cultura}` : ''}
      </p>

      <Field label="Cultura da foto">
        <select className={controle} value={cultura} onChange={(event) => setCultura(event.target.value)} disabled={analisar.isPending}>
          <option value="auto">Pela cultura do talhão{talhao.cultura ? ` (${talhao.cultura})` : ''}</option>
          {(culturas.data ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.nome}
            </option>
          ))}
        </select>
      </Field>
      {culturas.data && (
        <p className="-mt-4 text-sm text-nevoa">
          O modelo reconhece {culturas.data.map((item) => item.nome.toLocaleLowerCase('pt-BR')).join(', ')}.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => analisar.mutate()} disabled={analisar.isPending}>
          {analisar.isPending ? 'Analisando a foto…' : resultado ? 'Analisar de novo' : 'Analisar doença'}
        </Button>
        <Button variant="quiet" onClick={onFechar} disabled={analisar.isPending}>
          Fechar
        </Button>
      </div>
      {analisar.isError && (
        <p role="alert" className="text-base text-perigo">
          {analisar.error instanceof ApiError ? analisar.error.message : 'Não foi possível analisar a foto.'}
        </p>
      )}

      {resultado && (
        <div role="status" className="rounded-controle border border-linha bg-cerca p-4">
          <p className={cn('text-2xl leading-tight', tomDoResultado(resultado))}>{fraseDoDiagnostico(resultado)}</p>
          <p className="mt-2 text-base text-nevoa">
            {[resultado.nomeCultura, resultado.confianca != null ? `${porcentagem(resultado.confianca)} de confiança` : null]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {resultado.sintomas && !resultado.simulado && (
            <p className="mt-3 text-base">
              <span className="font-medium">O que aparece na foto: </span>
              {resultado.sintomas}
            </p>
          )}
          {resultado.recomendacao && !resultado.simulado && (
            <p className="mt-2 text-base">
              <span className="font-medium">Próximo passo: </span>
              {resultado.recomendacao}
            </p>
          )}
          {resultado.resultado === 'INCONCLUSIVO' && !resultado.recomendacao && (
            <p className="mt-2 text-base">Tire outra foto mais perto da folha, com luz natural, ou escolha a cultura.</p>
          )}
          <p className="mt-2 text-base text-nevoa">
            É uma hipótese {resultado.modelo.startsWith('ia:') ? 'da análise por IA' : 'do modelo'}. Confirme no campo ou com o agrônomo.
          </p>
          {resultado.simulado && (
            <p className="mt-2 text-base font-medium text-alerta">
              Resultado simulado: o modelo de doenças ainda não está ligado nesta instalação.
            </p>
          )}
          {resultado.resultado === 'DOENCA_PROVAVEL' && (
            <div className="mt-4">
              {ocorrenciaCriada ? (
                <p className="text-base font-medium text-chuva">Ocorrência registrada no talhão, com a foto.</p>
              ) : (
                <Button variant="quiet" onClick={() => registrar.mutate(resultado)} disabled={registrar.isPending}>
                  {registrar.isPending ? 'Registrando…' : 'Registrar como ocorrência'}
                </Button>
              )}
              {registrar.isError && (
                <p role="alert" className="mt-2 text-base text-perigo">
                  Não foi possível registrar a ocorrência.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import type { Talhao } from '@/features/farms/types/index.ts'
import { apagarTalhao, atualizarTalhao } from '@/features/plots/api.ts'
import { Button } from '@/shared/components/ui/button.tsx'
import { Field, TextInput } from '@/shared/components/ui/field.tsx'
import { ApiError } from '@/shared/lib/api.ts'
import { hectares } from '@/shared/lib/format.ts'

const controle = 'h-12 w-full rounded-controle border border-linha bg-orvalho px-3 text-base text-tinta'

/**
 * Lista os talhões da fazenda para renomear, trocar cultura, área e situação, ou apagar. O contorno
 * continua o mesmo; para redesenhar, apague e desenhe de novo no mapa.
 */
export function GerenciarTalhoes({ fazendaId, talhoes }: { fazendaId: string; talhoes: Talhao[] }) {
  const [editando, setEditando] = useState<Talhao | null>(null)
  const [aviso, setAviso] = useState('')

  if (editando) {
    return (
      <EditarTalhao
        fazendaId={fazendaId}
        talhao={editando}
        onConcluir={(mensagem) => {
          setEditando(null)
          setAviso(mensagem)
        }}
      />
    )
  }

  return (
    <div>
      {aviso && (
        <p role="status" className="mb-4 text-base font-medium text-chuva">
          {aviso}
        </p>
      )}
      {talhoes.length === 0 && <p className="text-base text-nevoa">Esta fazenda ainda não tem talhão.</p>}
      <ul className="flex flex-col divide-y divide-linha border-y border-linha">
        {talhoes.map((talhao) => (
          <li key={talhao.id} className="flex items-center gap-3 py-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-medium">{talhao.nome}</span>
              <span className="block text-sm text-nevoa">
                {[talhao.cultura, hectares(talhao.areaHectares), talhao.situacao === 'ATIVO' ? 'Ativo' : 'Inativo']
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
            <Button variant="quiet" className="min-h-10 px-4 text-sm" onClick={() => setEditando(talhao)}>
              Editar
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function EditarTalhao({
  fazendaId,
  talhao,
  onConcluir,
}: {
  fazendaId: string
  talhao: Talhao
  onConcluir: (aviso: string) => void
}) {
  const queryClient = useQueryClient()
  const [nome, setNome] = useState(talhao.nome)
  const [cultura, setCultura] = useState(talhao.cultura ?? '')
  const [area, setArea] = useState(talhao.areaHectares != null ? String(talhao.areaHectares).replace('.', ',') : '')
  const [ativo, setAtivo] = useState(talhao.situacao === 'ATIVO')
  const [confirmando, setConfirmando] = useState(false)
  const [erro, setErro] = useState('')

  async function atualizarListas() {
    await queryClient.invalidateQueries({ queryKey: ['talhoes', fazendaId] })
  }

  const salvar = useMutation({
    mutationFn: (areaHectares: number | null) =>
      atualizarTalhao(fazendaId, talhao.id, {
        nome: nome.trim(),
        cultura: cultura.trim() || null,
        areaHectares,
        situacao: ativo ? 'ATIVO' : 'INATIVO',
        limiteWkt: talhao.limiteWkt,
      }),
    onSuccess: async () => {
      await atualizarListas()
      onConcluir('Talhão atualizado.')
    },
    onError: (error) => setErro(error instanceof ApiError ? error.message : 'Não foi possível salvar o talhão.'),
  })

  const apagar = useMutation({
    mutationFn: () => apagarTalhao(fazendaId, talhao.id),
    onSuccess: async () => {
      await atualizarListas()
      await queryClient.invalidateQueries({ queryKey: ['mensagens'] })
      onConcluir(`${talhao.nome} foi apagado.`)
    },
    onError: (error) => setErro(error instanceof ApiError ? error.message : 'Não foi possível apagar o talhão.'),
  })

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setErro('')
    if (!nome.trim()) {
      setErro('Informe o nome do talhão.')
      return
    }
    const limpo = area.trim().replace(',', '.')
    const numero = limpo ? Number(limpo) : null
    if (numero != null && (!Number.isFinite(numero) || numero <= 0)) {
      setErro('A área precisa ser um número maior que zero.')
      return
    }
    salvar.mutate(numero)
  }

  const ocupado = salvar.isPending || apagar.isPending

  return (
    <form onSubmit={onSubmit} noValidate>
      <Field label="Nome">
        <TextInput value={nome} maxLength={160} onChange={(event) => setNome(event.target.value)} />
      </Field>
      <Field label="Cultura">
        <TextInput value={cultura} maxLength={120} onChange={(event) => setCultura(event.target.value)} />
      </Field>
      <Field label="Área em hectares">
        <TextInput inputMode="decimal" value={area} onChange={(event) => setArea(event.target.value)} />
      </Field>
      <Field label="Situação">
        <select className={controle} value={ativo ? 'ATIVO' : 'INATIVO'} onChange={(event) => setAtivo(event.target.value === 'ATIVO')}>
          <option value="ATIVO">Ativo</option>
          <option value="INATIVO">Inativo</option>
        </select>
      </Field>
      {erro && (
        <p role="alert" className="mb-4 text-base text-perigo">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={ocupado}>
          {salvar.isPending ? 'Salvando…' : 'Salvar alterações'}
        </Button>
        <Button type="button" variant="quiet" onClick={() => onConcluir('')} disabled={ocupado}>
          Voltar
        </Button>
      </div>

      <div className="mt-6 border-t border-linha pt-4">
        {confirmando ? (
          <div className="flex flex-col gap-3">
            <p className="text-base">
              Apagar {talhao.nome}? As atividades, ocorrências, evidências e análises dele também serão apagadas. Não dá
              para desfazer.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" className="border-perigo bg-perigo" onClick={() => apagar.mutate()} disabled={ocupado}>
                {apagar.isPending ? 'Apagando…' : 'Apagar talhão'}
              </Button>
              <Button type="button" variant="quiet" onClick={() => setConfirmando(false)} disabled={ocupado}>
                Manter
              </Button>
            </div>
          </div>
        ) : (
          <Button type="button" variant="quiet" className="text-perigo" onClick={() => setConfirmando(true)} disabled={ocupado}>
            Apagar talhão
          </Button>
        )}
      </div>
    </form>
  )
}

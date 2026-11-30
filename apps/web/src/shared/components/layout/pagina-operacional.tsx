import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { useFazendaEscolhida } from '@/features/farms/use-fazenda-escolhida.ts'
import { Button } from '@/shared/components/ui/button.tsx'
import { Chips } from '@/shared/components/ui/chips.tsx'
import { ApiError } from '@/shared/lib/api.ts'

type Escolha = ReturnType<typeof useFazendaEscolhida>

/**
 * Moldura comum de Atividades e Evidências: título, fazenda e talhão escolhidos e os estados de
 * carregamento, erro e conta sem fazenda. O conteúdo só aparece com a fazenda carregada.
 */
export function PaginaOperacional({
  titulo,
  descricao,
  escolha,
  acoes,
  filtros,
  children,
}: {
  titulo: string
  descricao: string
  escolha: Escolha
  acoes?: ReactNode
  filtros?: ReactNode
  children: ReactNode
}) {
  const { fazendas, fazenda, talhoes, talhaoId } = escolha

  return (
    <section className="h-full overflow-y-auto bg-claridade">
      <header className="flex flex-col gap-6 px-6 py-6 lg:flex-row lg:items-end lg:justify-between lg:px-10">
        <div className="max-w-3xl">
          <h1 className="text-4xl leading-none">{titulo}</h1>
          <p className="mt-3 text-xl leading-snug">{descricao}</p>
        </div>
        {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
      </header>

      {fazendas.isPending && <p className="px-6 py-6 text-lg text-nevoa lg:px-10">Carregando fazendas…</p>}
      {fazendas.isError && (
        <Falha
          mensagem={fazendas.error instanceof ApiError ? fazendas.error.message : 'Não foi possível carregar as fazendas.'}
          onTentar={() => fazendas.refetch()}
        />
      )}
      {fazendas.isSuccess && fazendas.data.length === 0 && (
        <div className="px-6 py-6 lg:px-10">
          <p className="max-w-2xl text-lg">Cadastre a fazenda e desenhe os talhões para começar a registrar.</p>
          <Link to="/" className="t-link mt-4 inline-flex min-h-12 items-center text-base font-medium text-chuva">
            Ir para a fazenda
          </Link>
        </div>
      )}

      {fazenda && (
        <>
          <div className="flex flex-col gap-3 border-b border-linha px-6 pb-6 lg:px-10">
            {fazendas.data && fazendas.data.length > 1 && (
              <Chips
                rotulo="Fazenda"
                valor={fazenda.id}
                onChange={escolha.escolherFazenda}
                opcoes={fazendas.data.map((item) => ({ id: item.id, label: item.nome }))}
              />
            )}
            {talhoes.data && talhoes.data.length > 0 && (
              <Chips
                rotulo="Talhão"
                tom="chuva"
                valor={talhaoId ?? 'todos'}
                onChange={(id) => escolha.escolherTalhao(id === 'todos' ? null : id)}
                opcoes={[{ id: 'todos', label: 'Todos os talhões' }, ...talhoes.data.map((item) => ({ id: item.id, label: item.nome }))]}
              />
            )}
            {filtros}
          </div>
          {talhoes.isPending && <p className="px-6 py-6 text-lg text-nevoa lg:px-10">Carregando talhões…</p>}
          {talhoes.isError && <Falha mensagem="Não foi possível carregar os talhões." onTentar={() => talhoes.refetch()} />}
          {talhoes.isSuccess && talhoes.data.length === 0 && (
            <div className="px-6 py-6 lg:px-10">
              <p className="max-w-2xl text-lg">{fazenda.nome} ainda não tem talhão. Desenhe o primeiro no mapa.</p>
              <Link
                to={`/?fazenda=${encodeURIComponent(fazenda.id)}`}
                className="t-link mt-4 inline-flex min-h-12 items-center text-base font-medium text-chuva"
              >
                Abrir o mapa da fazenda
              </Link>
            </div>
          )}
          {talhoes.isSuccess && talhoes.data.length > 0 && children}
        </>
      )}
    </section>
  )
}

export function Falha({ mensagem, onTentar }: { mensagem: string; onTentar: () => void }) {
  return (
    <div className="px-6 py-6 lg:px-10">
      <p role="alert" className="text-lg text-perigo">
        {mensagem}
      </p>
      <Button className="mt-4" variant="quiet" onClick={onTentar}>
        Tentar de novo
      </Button>
    </div>
  )
}

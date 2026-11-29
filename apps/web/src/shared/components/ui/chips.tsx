import { cn } from '@/shared/lib/cn.ts'

export type Opcao = { id: string; label: string }

/** Grupo de filtros em pílula, no mesmo desenho dos filtros de Alertas e Notícias. */
export function Chips({
  rotulo,
  opcoes,
  valor,
  onChange,
  tom = 'tinta',
}: {
  rotulo: string
  opcoes: Opcao[]
  valor: string
  onChange: (id: string) => void
  tom?: 'tinta' | 'chuva'
}) {
  return (
    <div role="group" aria-label={rotulo} className="flex min-w-0 flex-wrap gap-2">
      {opcoes.map((opcao) => {
        const ativo = opcao.id === valor
        return (
          <button
            key={opcao.id}
            type="button"
            aria-pressed={ativo}
            title={opcao.label}
            onClick={() => onChange(opcao.id)}
            className={cn(
              't-filtro min-h-12 max-w-full min-w-0 truncate rounded-full border px-4 text-base',
              ativo
                ? tom === 'chuva'
                  ? 'border-chuva bg-chuva text-cerca'
                  : 'border-tinta bg-tinta text-cerca'
                : 'border-linha text-nevoa',
            )}
          >
            {opcao.label}
          </button>
        )
      })}
    </div>
  )
}

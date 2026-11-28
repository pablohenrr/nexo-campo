import { useSearchParams } from 'react-router'
import { cenarioDeDados, type Cenario } from '@/features/news/break/fixtures.ts'

const opcoes: { id: Cenario | 'vivo'; label: string }[] = [
  { id: 'vivo', label: 'Ao vivo' },
  { id: 'demo', label: 'Demo' },
  { id: 'pior', label: 'Pior caso' },
  { id: 'vazio', label: 'Vazio' },
  { id: 'um', label: 'Um' },
  { id: 'cheio', label: '40 itens' },
  { id: 'erro', label: 'Erro' },
]

export function NewsDataToggle() {
  const [params, setParams] = useSearchParams()
  const ativo = cenarioDeDados(params.get('data')) ?? 'vivo'

  function escolher(id: Cenario | 'vivo') {
    const seguinte = new URLSearchParams(params)
    if (id === 'vivo') seguinte.delete('data')
    else seguinte.set('data', id)
    setParams(seguinte, { replace: true })
  }

  return (
    <div
      aria-label="Dados de ensaio"
      role="group"
      style={{
        position: 'fixed',
        bottom: 16,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 70,
        display: 'flex',
        gap: 2,
        padding: 4,
        background: '#e5e5e5',
        borderRadius: 999,
        fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        fontSize: 13,
        lineHeight: 1.2,
      }}
    >
      {opcoes.map((opcao) => {
        const ligado = ativo === opcao.id
        return (
          <button
            key={opcao.id}
            type="button"
            aria-pressed={ligado}
            onClick={() => escolher(opcao.id)}
            style={{
              border: 0,
              borderRadius: 999,
              padding: '6px 10px',
              background: ligado ? '#ffffff' : 'transparent',
              color: '#222',
              font: 'inherit',
              cursor: 'pointer',
            }}
          >
            {opcao.label}
          </button>
        )
      })}
    </div>
  )
}

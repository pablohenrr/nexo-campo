import { useEffect, useRef, useState } from 'react'
import { Link, useMatch } from 'react-router'
import { sessaoAtual } from '@/features/auth/session.ts'
import { idsDoLote, idsParaEstreia, observarLote } from '@/features/weather/estreia-alertas.ts'
import { useAlertasApresentados } from '@/features/weather/use-alertas-apresentados.ts'
import { horaCurta } from '@/features/weather/turno.ts'
import { nomeCategoria, type AlertaClimatico } from '@/features/weather/types.ts'
import { Button } from '@/shared/components/ui/button.tsx'

export function caminhoDoAviso(evento: AlertaClimatico) {
  const params = new URLSearchParams()
  const fazenda = evento.fazendas[0]?.id
  if (fazenda) params.set('fazenda', fazenda)
  params.set('aviso', evento.id)
  return `/alertas?${params.toString()}`
}

export function WeatherAlertPopup() {
  const naTelaDeAlertas = useMatch('/alertas') != null
  const conhecidos = useRef<Set<string> | null>(null)
  const [aberto, setAberto] = useState<AlertaClimatico | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const alertas = useAlertasApresentados()

  useEffect(() => {
    if (naTelaDeAlertas) setAberto(null)
  }, [naTelaDeAlertas])

  useEffect(() => {
    const eventos = alertas.bruto?.eventos
    if (!eventos) return
    const usuarioId = sessaoAtual()?.usuarioId
    if (usuarioId) observarLote(usuarioId, idsParaEstreia(eventos))
    const lote = usuarioId ? idsDoLote(usuarioId) : new Set<string>()
    const naoLidos = eventos.filter((evento) => !evento.lido)
    if (conhecidos.current === null) {
      conhecidos.current = new Set(naoLidos.map((evento) => evento.id))
      return
    }
    const novo = naoLidos.find((evento) => !conhecidos.current?.has(evento.id) && !lote.has(evento.id))
    for (const evento of naoLidos) conhecidos.current.add(evento.id)
    if (novo && !naTelaDeAlertas) setAberto(novo)
  }, [alertas.bruto, naTelaDeAlertas])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (aberto && !dialog.open) dialog.showModal()
    if (!aberto && dialog.open) dialog.close()
  }, [aberto])

  return (
    <dialog ref={dialogRef} aria-labelledby="alerta-climatico-titulo" onClose={() => setAberto(null)}>
      {aberto && (
        <div className="flex flex-col gap-4">
          <p className="text-sm font-medium tracking-wide text-alerta uppercase">
            {nomeCategoria(aberto.categoria)} · {horaCurta(aberto.inicio)}
          </p>
          <h2 id="alerta-climatico-titulo" className="text-2xl leading-tight">
            {aberto.frase}
          </h2>
          <p className="text-base text-nevoa">{aberto.fazendas.map((fazenda) => fazenda.nome).join(', ')}</p>
          <div className="flex flex-wrap gap-3">
            <Link to={caminhoDoAviso(aberto)} onClick={() => setAberto(null)}>
              <Button>Ver aviso</Button>
            </Link>
            <Button variant="quiet" onClick={() => setAberto(null)}>
              Agora não
            </Button>
          </div>
        </div>
      )}
    </dialog>
  )
}

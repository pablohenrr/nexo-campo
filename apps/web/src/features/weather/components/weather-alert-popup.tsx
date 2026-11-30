import { useEffect, useRef, useState } from 'react'
import { Link, useMatch } from 'react-router'
import { sessaoAtual } from '@/features/auth/session.ts'
import { useAlertasApresentados } from '@/features/weather/use-alertas-apresentados.ts'
import { horaCurta, turnoDoEvento } from '@/features/weather/turno.ts'
import { nomeCategoria, type AlertaClimatico } from '@/features/weather/types.ts'
import { Button } from '@/shared/components/ui/button.tsx'

/** Depois do login, o aviso que já estava valendo espera a tela assentar antes de abrir. */
export const ESPERA_POPUP_LOGIN_MS = 20_000

function caminhoDoAviso(evento: AlertaClimatico) {
  const params = new URLSearchParams()
  const fazenda = evento.fazendas[0]?.id
  if (fazenda) params.set('fazenda', fazenda)
  params.set('aviso', evento.id)
  return `/alertas?${params.toString()}`
}

/** Os mesmos avisos que acendem o sino: não lidos e valendo agora, o mais recente primeiro. */
function pendentes(eventos: AlertaClimatico[] | undefined) {
  return (eventos ?? [])
    .filter((evento) => !evento.lido && turnoDoEvento(evento.inicio, evento.fim) != null)
    .sort((a, b) => new Date(b.inicio).getTime() - new Date(a.inicio).getTime())
}

function chaveDoLogin(usuarioId: string) {
  return `nexo.popup-login.${usuarioId}`
}

function popupDoLoginJaSaiu(usuarioId: string) {
  try {
    return sessionStorage.getItem(chaveDoLogin(usuarioId)) != null
  } catch {
    return false
  }
}

function marcarPopupDoLogin(usuarioId: string) {
  try {
    sessionStorage.setItem(chaveDoLogin(usuarioId), '1')
  } catch {
    // Sem armazenamento, no pior caso o aviso do login sai de novo depois de recarregar.
  }
}

export function WeatherAlertPopup() {
  const naTelaDeAlertas = useMatch('/alertas') != null
  const alertas = useAlertasApresentados()
  const [aberto, setAberto] = useState<AlertaClimatico | null>(null)
  // undefined: a primeira lista ainda não chegou. null: chegou sem aviso valendo.
  const [doLogin, setDoLogin] = useState<string | null | undefined>(undefined)
  if (doLogin === undefined && alertas.data) setDoLogin(pendentes(alertas.data.eventos)[0]?.id ?? null)
  const conhecidos = useRef<Set<string> | null>(null)
  const fila = useRef<AlertaClimatico[]>([])
  const abertoRef = useRef<AlertaClimatico | null>(null)
  const vigentes = useRef<AlertaClimatico[]>([])
  const naTela = useRef(naTelaDeAlertas)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const visivel = naTelaDeAlertas ? null : aberto

  useEffect(() => {
    abertoRef.current = aberto
    naTela.current = naTelaDeAlertas
  }, [aberto, naTelaDeAlertas])

  /** Com um aviso na tela, o próximo espera a vez em vez de tomar o lugar dele. */
  function mostrar(evento: AlertaClimatico) {
    if (abertoRef.current) {
      if (abertoRef.current.id !== evento.id && !fila.current.some((item) => item.id === evento.id)) {
        fila.current.push(evento)
      }
      return
    }
    abertoRef.current = evento
    setAberto(evento)
  }

  function fechar() {
    const aindaValendo = new Set(vigentes.current.map((evento) => evento.id))
    fila.current = fila.current.filter((evento) => aindaValendo.has(evento.id))
    const proximo = fila.current.shift() ?? null
    abertoRef.current = proximo
    setAberto(proximo)
  }

  useEffect(() => {
    const eventos = alertas.data?.eventos
    if (!eventos) return
    const lista = pendentes(eventos)
    vigentes.current = lista
    if (conhecidos.current === null) {
      // No instante do login nada abre: o sino já mostra. O aviso do login sai mais tarde (abaixo).
      conhecidos.current = new Set(lista.map((evento) => evento.id))
      return
    }
    // Inclui os que a estreia libera aos poucos: para quem vê a tela, eles acabaram de chegar.
    const novos = lista.filter((evento) => !conhecidos.current?.has(evento.id))
    for (const evento of novos) conhecidos.current.add(evento.id)
    if (novos.length > 0 && !naTelaDeAlertas) mostrar(novos[0])
  }, [alertas.data, naTelaDeAlertas])

  // Uma vez por login: o mais recente dos avisos que já valiam, se ainda estiver valendo e sem leitura.
  useEffect(() => {
    const usuarioId = sessaoAtual()?.usuarioId
    if (!doLogin || !usuarioId || popupDoLoginJaSaiu(usuarioId)) return
    const id = window.setTimeout(() => {
      marcarPopupDoLogin(usuarioId)
      const evento = vigentes.current.find((item) => item.id === doLogin)
      if (evento && !naTela.current) mostrar(evento)
    }, ESPERA_POPUP_LOGIN_MS)
    return () => window.clearTimeout(id)
  }, [doLogin])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (visivel && !dialog.open) dialog.showModal()
    if (!visivel && dialog.open) dialog.close()
  }, [visivel])

  return (
    <dialog ref={dialogRef} aria-labelledby="alerta-climatico-titulo" onClose={() => abertoRef.current && fechar()}>
      {visivel && (
        <div className="flex flex-col gap-4">
          <p className="text-sm font-medium tracking-wide text-alerta uppercase">
            {nomeCategoria(visivel.categoria)} · {horaCurta(visivel.inicio)}
          </p>
          <h2 id="alerta-climatico-titulo" className="text-2xl leading-tight">
            {visivel.frase}
          </h2>
          <p className="text-base text-nevoa">{visivel.fazendas.map((fazenda) => fazenda.nome).join(', ')}</p>
          <div className="flex flex-wrap gap-3">
            <Link to={caminhoDoAviso(visivel)} onClick={fechar}>
              <Button>Ver aviso</Button>
            </Link>
            <Button variant="quiet" onClick={fechar}>
              Agora não
            </Button>
          </div>
        </div>
      )}
    </dialog>
  )
}

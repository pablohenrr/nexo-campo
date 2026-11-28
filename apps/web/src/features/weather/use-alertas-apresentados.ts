import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { sessaoAtual } from '@/features/auth/session.ts'
import { alertasClimaticosKey, LEITURA_ALERTAS_MS, listarAlertasClimaticos } from '@/features/weather/api.ts'
import { idsOcultos, idsParaEstreia, observarLote, proximaLiberacao } from '@/features/weather/estreia-alertas.ts'
import type { AlertasClimaticos } from '@/features/weather/types.ts'

export function useAlertasApresentados() {
  const alertas = useQuery({
    queryKey: alertasClimaticosKey,
    queryFn: listarAlertasClimaticos,
    refetchInterval: LEITURA_ALERTAS_MS,
  })
  const usuarioId = sessaoAtual()?.usuarioId ?? ''
  const [agora, setAgora] = useState(() => Date.now())

  const data = useMemo(() => {
    // `agora` só acorda este cálculo quando chega a hora do próximo aviso.
    if (!alertas.data || agora < 0) return alertas.data
    if (usuarioId) observarLote(usuarioId, idsParaEstreia(alertas.data.eventos))
    return apresentar(alertas.data, usuarioId)
  }, [alertas.data, usuarioId, agora])

  useEffect(() => {
    if (!usuarioId) return
    const em = proximaLiberacao(usuarioId)
    if (em == null) return
    const espera = Math.max(0, em - Date.now())
    const id = window.setTimeout(() => setAgora(Date.now()), espera)
    return () => window.clearTimeout(id)
  }, [usuarioId, alertas.data, agora])

  return { ...alertas, data, bruto: alertas.data }
}

function apresentar(alertas: AlertasClimaticos, usuarioId: string): AlertasClimaticos {
  if (!usuarioId) return alertas
  const ocultos = idsOcultos(usuarioId)
  if (ocultos.size === 0) return alertas
  const eventos = alertas.eventos.filter((evento) => !ocultos.has(evento.id))
  return { ...alertas, eventos, naoLidos: eventos.filter((evento) => !evento.lido).length }
}

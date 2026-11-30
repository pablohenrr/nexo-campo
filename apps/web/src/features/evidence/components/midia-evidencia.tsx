import { useQuery } from '@tanstack/react-query'
import { FileText } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { baixarEvidencia } from '@/features/evidence/api.ts'
import type { Evidencia } from '@/features/evidence/types.ts'
import { Button } from '@/shared/components/ui/button.tsx'
import { ApiError } from '@/shared/lib/api.ts'

/**
 * Mostra o arquivo da evidência. O arquivo exige o token, então chega como Blob e vira um endereço
 * local, liberado quando o componente sai da tela. Vídeo e documento só baixam a pedido.
 */
export function MidiaEvidencia({ evidencia, className }: { evidencia: Evidencia; className?: string }) {
  const [pedido, setPedido] = useState(evidencia.tipo === 'FOTO' || evidencia.tipo === 'AUDIO')
  const arquivo = useQuery({
    queryKey: ['evidencia-arquivo', evidencia.id],
    queryFn: () => baixarEvidencia(evidencia.id),
    enabled: pedido && evidencia.tipo !== 'DOCUMENTO',
    staleTime: Infinity,
    gcTime: 5 * 60_000,
  })
  const midia = useRef<HTMLImageElement & HTMLAudioElement & HTMLVideoElement>(null)

  useEffect(() => {
    const blob = arquivo.data
    const elemento = midia.current
    if (!blob || !elemento) return
    const endereco = URL.createObjectURL(blob)
    elemento.src = endereco
    return () => URL.revokeObjectURL(endereco)
  }, [arquivo.data])

  if (evidencia.tipo === 'DOCUMENTO') {
    return (
      <div className={className}>
        <AbrirDocumento evidencia={evidencia} />
      </div>
    )
  }

  if (!pedido) {
    return (
      <div className={className}>
        <Button variant="quiet" onClick={() => setPedido(true)}>
          Carregar vídeo
        </Button>
      </div>
    )
  }

  if (arquivo.isError) {
    return (
      <p className={`${className ?? ''} text-base text-perigo`}>
        {arquivo.error instanceof ApiError ? arquivo.error.message : 'Não foi possível abrir o arquivo.'}
      </p>
    )
  }

  return (
    <div className={className}>
      {arquivo.isPending && <p className="text-base text-nevoa">Carregando…</p>}
      {evidencia.tipo === 'FOTO' && (
        <img
          ref={midia}
          alt={`Foto ${evidencia.nomeOriginal}`}
          className="aspect-[4/3] w-full rounded-controle bg-orvalho object-cover"
          hidden={arquivo.isPending}
        />
      )}
      {evidencia.tipo === 'AUDIO' && <audio ref={midia} controls className="w-full" hidden={arquivo.isPending} />}
      {evidencia.tipo === 'VIDEO' && (
        <video ref={midia} controls className="aspect-video w-full rounded-controle bg-tinta" hidden={arquivo.isPending} />
      )}
    </div>
  )
}

function AbrirDocumento({ evidencia }: { evidencia: Evidencia }) {
  const [abrindo, setAbrindo] = useState(false)
  const [erro, setErro] = useState('')

  async function abrir() {
    setErro('')
    setAbrindo(true)
    // A aba abre no clique para o navegador não bloquear; o PDF entra quando chegar.
    const aba = window.open('', '_blank')
    try {
      const blob = await baixarEvidencia(evidencia.id)
      const endereco = URL.createObjectURL(blob)
      if (aba) aba.location.href = endereco
      else window.location.assign(endereco)
      window.setTimeout(() => URL.revokeObjectURL(endereco), 60_000)
    } catch (error) {
      aba?.close()
      setErro(error instanceof ApiError ? error.message : 'Não foi possível abrir o documento.')
    } finally {
      setAbrindo(false)
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <span className="flex items-center gap-2 text-base text-nevoa">
        <FileText aria-hidden="true" size={20} />
        Documento
      </span>
      <Button variant="quiet" onClick={abrir} disabled={abrindo}>
        {abrindo ? 'Abrindo…' : 'Abrir documento'}
      </Button>
      {erro && <p className="text-base text-perigo">{erro}</p>}
    </div>
  )
}

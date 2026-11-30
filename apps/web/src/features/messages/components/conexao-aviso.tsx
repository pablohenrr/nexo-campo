import { CloudOff, UploadCloud } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useMatch } from 'react-router'
import { sincronizarRascunhos } from '@/features/messages/envio.ts'
import { useConexao } from '@/shared/offline/conexao.ts'
import { recarregar, useRascunhos } from '@/shared/offline/rascunhos.ts'

/**
 * Mostra quando o aparelho está sem internet e quantos relatos esperam envio. Também dispara o envio
 * dos rascunhos ao abrir o sistema e quando a conexão volta.
 */
export function ConexaoAviso({ usuarioId }: { usuarioId: string }) {
  const online = useConexao()
  // Em Mensagens a própria tela já mostra a fila e o estado da conexão.
  const naConversa = useMatch('/mensagens') != null
  const rascunhos = useRascunhos(usuarioId)
  const pendentes = rascunhos.filter((item) => item.situacao !== 'falhou').length
  const falharam = rascunhos.length - pendentes

  useEffect(() => {
    void recarregar(usuarioId).then(() => sincronizarRascunhos())
  }, [usuarioId])

  useEffect(() => {
    if (online) void sincronizarRascunhos()
  }, [online])

  if (naConversa || (online && rascunhos.length === 0)) return null

  const texto = !online
    ? `Sem internet${rascunhos.length > 0 ? ` · ${rascunhos.length} ${rascunhos.length === 1 ? 'relato guardado' : 'relatos guardados'}` : ''}`
    : pendentes > 0
      ? `Enviando ${pendentes} ${pendentes === 1 ? 'relato guardado' : 'relatos guardados'}…`
      : `${falharam} ${falharam === 1 ? 'relato não foi enviado' : 'relatos não foram enviados'}`

  return (
    <Link
      to="/mensagens"
      role="status"
      className="fixed right-4 bottom-4 z-40 flex min-h-12 max-w-[calc(100%-2rem)] items-center gap-2 rounded-full border border-linha bg-cerca px-4 text-base text-tinta shadow-sm"
    >
      {online ? <UploadCloud aria-hidden="true" size={18} /> : <CloudOff aria-hidden="true" size={18} />}
      <span className="truncate">{texto}</span>
    </Link>
  )
}

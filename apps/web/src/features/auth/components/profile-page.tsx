import { useEffect, useState, type FormEvent } from 'react'
import { definirSessao, sessaoAtual } from '@/features/auth/session.ts'
import { ApiError, api } from '@/shared/lib/api.ts'
import { Button } from '@/shared/components/ui/button.tsx'
import { Field, TextInput } from '@/shared/components/ui/field.tsx'

type Perfil = {
  id: string
  nome: string
  email: string
  telefone: string | null
  perfil: string
  contaGoogle: boolean
}

const papeis: Record<string, string> = {
  PRODUTOR: 'Produtor',
  ADMIN: 'Administrador',
}

export function ProfilePage() {
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [estadoPerfil, setEstadoPerfil] = useState<'carregando' | 'carregado' | 'falha'>('carregando')
  const [tentativaCarregamento, setTentativaCarregamento] = useState(0)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')

  useEffect(() => {
    let ativo = true
    api<Perfil>('/api/usuarios/me')
      .then((dados) => {
        if (!ativo) return
        preencher(dados)
        setEstadoPerfil('carregado')
      })
      .catch((error: unknown) => {
        if (!ativo) return
        setErro(error instanceof ApiError ? error.message : 'Não foi possível carregar o perfil.')
        setEstadoPerfil('falha')
      })

    return () => { ativo = false }
  }, [tentativaCarregamento])

  function preencher(dados: Perfil) {
    setPerfil(dados)
    setNome(dados.nome)
    setTelefone(dados.telefone ?? '')
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setErro('')
    setSucesso('')
    if (!nome.trim()) {
      setErro('Informe seu nome.')
      return
    }
    setSalvando(true)
    try {
      const dados = await api<Perfil>('/api/usuarios/me', {
        method: 'PUT',
        body: JSON.stringify({ nome: nome.trim(), telefone: telefone.trim() || null }),
      })
      preencher(dados)
      // O nome também aparece no menu da conta, que lê a sessão.
      const sessao = sessaoAtual()
      if (sessao && sessao.nome !== dados.nome) definirSessao({ ...sessao, nome: dados.nome })
      setSucesso('Dados salvos.')
    } catch (error) {
      setErro(error instanceof ApiError ? error.message : 'Não foi possível salvar os dados.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="h-full overflow-y-auto bg-claridade px-6 py-10 lg:px-14">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-4xl leading-tight lg:text-5xl">Perfil</h1>
        <p className="mt-4 text-base text-nevoa">Seus dados pessoais e o telefone de contato.</p>
        {estadoPerfil === 'carregando' ? (
          <p className="mt-8 text-base text-nevoa">Carregando perfil…</p>
        ) : estadoPerfil === 'falha' ? (
          <div className="mt-8 rounded-controle border border-linha bg-orvalho p-6">
            <p role="alert" className="mb-4 text-base text-perigo">{erro}</p>
            <Button
              type="button"
              onClick={() => {
                setErro('')
                setEstadoPerfil('carregando')
                setTentativaCarregamento((tentativa) => tentativa + 1)
              }}
            >
              Tentar novamente
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="mt-8 rounded-controle border border-linha bg-orvalho p-6">
            <h2 className="mb-6 text-xl">Dados pessoais</h2>
            <Field label="Nome">
              <TextInput
                name="nome"
                autoComplete="name"
                maxLength={120}
                value={nome}
                onChange={(event) => setNome(event.target.value)}
              />
            </Field>
            <Field label="E-mail">
              <TextInput type="email" name="email" value={perfil?.email ?? ''} readOnly aria-describedby="email-ajuda" />
            </Field>
            <p id="email-ajuda" className="-mt-4 mb-6 text-sm text-nevoa">
              O e-mail identifica a sua conta{perfil?.contaGoogle ? ' e o login com o Google' : ''}, por isso não muda aqui.
            </p>
            <Field label="Telefone (opcional)">
              <TextInput
                type="tel"
                name="telefone"
                autoComplete="tel"
                placeholder="(11) 99999-9999"
                value={telefone}
                onChange={(event) => setTelefone(event.target.value)}
              />
            </Field>
            {perfil && (
              <p className="mb-6 text-base text-nevoa">Tipo de conta: {papeis[perfil.perfil] ?? perfil.perfil}</p>
            )}
            {erro && <p role="alert" className="mb-4 text-base text-perigo">{erro}</p>}
            {sucesso && <p role="status" className="mb-4 text-base text-chuva">{sucesso}</p>}
            <Button type="submit" disabled={salvando} className="w-full sm:w-auto">
              {salvando ? 'Salvando…' : 'Salvar alterações'}
            </Button>
          </form>
        )}
      </div>
    </section>
  )
}

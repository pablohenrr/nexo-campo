import { CloudOff, CloudRain, Leaf, Map as MapIcon, MessageSquare, Newspaper } from 'lucide-react'
import { useSyncExternalStore, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router'
import { ouvirSessao, sessaoAtual } from '@/features/auth/session.ts'

const passos = [
  {
    titulo: 'Desenhe a fazenda',
    texto: 'Marque o contorno da propriedade e os talhões sobre a imagem de satélite. Cada talhão guarda a cultura e a área.',
  },
  {
    titulo: 'Conte o que aconteceu',
    texto: 'Escreva, grave um áudio ou mande uma foto. O assistente entende o relato e registra a atividade ou a ocorrência no talhão citado.',
  },
  {
    titulo: 'Acompanhe a operação',
    texto: 'Histórico por talhão, avisos de clima para a região da fazenda e as evidências de cada registro no mesmo lugar.',
  },
]

const recursos: Array<{ icone: typeof MapIcon; titulo: string; texto: string }> = [
  { icone: MapIcon, titulo: 'Mapa da fazenda', texto: 'Satélite e maquete 3D com os talhões coloridos pelo estado de cada um.' },
  { icone: MessageSquare, titulo: 'Assistente de campo', texto: 'Texto, voz ou foto viram registro no talhão. Sem talhão claro, ele pergunta antes de gravar.' },
  { icone: CloudRain, titulo: 'Alertas de clima', texto: 'Avisos do INMET e previsão do Open-Meteo cruzados com o local de cada fazenda.' },
  { icone: Leaf, titulo: 'Doença na foto', texto: 'A foto da folha passa pelo modelo e volta como hipótese, com a confiança, para confirmar no campo.' },
  { icone: Newspaper, titulo: 'Notícias do agro', texto: 'O que saiu nas fontes públicas do setor, da mais nova para a mais antiga.' },
  { icone: CloudOff, titulo: 'Funciona sem sinal', texto: 'Sem internet, o relato fica guardado no aparelho e sai sozinho quando a conexão volta.' },
]

/** Primeira página para quem ainda não entrou: apresenta o NEXO Campo e leva ao cadastro ou à entrada. */
export function LandingPage() {
  const sessao = useSyncExternalStore(ouvirSessao, sessaoAtual, () => null)
  if (sessao) return <Navigate to="/" replace />

  return (
    <div className="min-h-dvh overflow-y-auto bg-claridade text-tinta">
      <header className="mx-auto flex w-full max-w-6xl items-center gap-4 px-6 py-6 lg:px-10">
        <span className="text-xl font-semibold tracking-tight">NEXO</span>
        <nav aria-label="Conta" className="ml-auto flex items-center gap-2">
          <Link to="/entrar" className="t-link inline-flex min-h-12 items-center px-3 text-base font-medium">
            Entrar
          </Link>
          <Botao para="/cadastrar">Criar conta</Botao>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 pt-10 pb-16 lg:grid-cols-[1.1fr_1fr] lg:px-10 lg:pt-16">
          <div>
            <p className="text-sm font-medium tracking-wide text-chuva uppercase">NEXO Campo</p>
            <h1 className="t-assenta mt-4 max-w-xl text-5xl leading-[1.05] tracking-tight lg:text-7xl">
              A operação da fazenda num só lugar.
            </h1>
            <p className="mt-6 max-w-lg text-xl leading-snug text-nevoa">
              Quem está no campo conta o que aconteceu. O NEXO registra no talhão certo, e o dono acompanha tudo no mapa.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Botao para="/cadastrar">Criar conta</Botao>
              <Botao para="/entrar" quieto>
                Já tenho conta
              </Botao>
            </div>
          </div>
          <IlustracaoTalhoes />
        </section>

        <section aria-labelledby="como-funciona" className="border-t border-linha bg-cerca">
          <div className="mx-auto w-full max-w-6xl px-6 py-16 lg:px-10">
            <h2 id="como-funciona" className="text-3xl tracking-tight lg:text-4xl">
              Como funciona
            </h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {passos.map((passo, indice) => (
                <li key={passo.titulo} className="flex flex-col gap-3">
                  <span className="text-sm font-medium tracking-wide text-chuva uppercase">Passo {indice + 1}</span>
                  <h3 className="text-2xl leading-tight">{passo.titulo}</h3>
                  <p className="text-lg text-nevoa">{passo.texto}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="recursos" className="mx-auto w-full max-w-6xl px-6 py-16 lg:px-10">
          <h2 id="recursos" className="text-3xl tracking-tight lg:text-4xl">
            O que já vem pronto
          </h2>
          <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {recursos.map((recurso) => (
              <li key={recurso.titulo} className="flex gap-4">
                <recurso.icone aria-hidden="true" size={26} className="mt-1 shrink-0 text-chuva" />
                <div>
                  <h3 className="text-xl leading-tight">{recurso.titulo}</h3>
                  <p className="mt-2 text-lg text-nevoa">{recurso.texto}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-linha bg-tinta text-cerca">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-6 py-16 lg:flex-row lg:items-center lg:justify-between lg:px-10">
            <h2 className="max-w-xl text-3xl leading-tight tracking-tight lg:text-4xl">
              Cadastre a fazenda e faça o primeiro registro em poucos minutos.
            </h2>
            <Link
              to="/cadastrar"
              className="t-botao inline-flex min-h-12 items-center justify-center rounded-full border border-sol bg-sol px-6 text-base font-medium text-tinta"
            >
              Começar agora
            </Link>
          </div>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-6 py-8 text-base text-nevoa lg:px-10">NEXO Campo</footer>
    </div>
  )
}

function Botao({ para, quieto = false, children }: { para: string; quieto?: boolean; children: ReactNode }) {
  return (
    <Link
      to={para}
      className={
        quieto
          ? 't-botao inline-flex min-h-12 items-center justify-center rounded-full border border-linha px-5 text-base font-medium text-tinta'
          : 't-botao inline-flex min-h-12 items-center justify-center rounded-full border border-chuva bg-chuva px-5 text-base font-medium text-cerca'
      }
    >
      {children}
    </Link>
  )
}

/** Talhões vistos de cima, nas cores do produto. Desenho ilustrativo, sem dado real. */
function IlustracaoTalhoes() {
  return (
    <svg viewBox="0 0 420 320" role="img" aria-label="Ilustração de talhões vistos de cima" className="w-full max-w-lg justify-self-center">
      <rect x="0" y="0" width="420" height="320" rx="20" fill="#1a2216" />
      <polygon points="30,40 190,28 205,150 40,165" fill="#145232" stroke="#e7efd8" strokeWidth="2" />
      <polygon points="210,30 390,45 380,140 220,150" fill="#6e3e10" stroke="#e7efd8" strokeWidth="2" />
      <polygon points="42,180 208,165 215,290 50,295" fill="#3f4e3c" stroke="#e7efd8" strokeWidth="2" />
      <polygon points="225,160 378,152 388,288 232,292" fill="#145232" stroke="#e07a2f" strokeWidth="4" />
      {Array.from({ length: 7 }, (_, linha) => (
        <line
          key={linha}
          x1={60}
          y1={60 + linha * 15}
          x2={180}
          y2={52 + linha * 15}
          stroke="#e7efd8"
          strokeOpacity="0.25"
          strokeWidth="2"
        />
      ))}
      <circle cx="305" cy="222" r="10" fill="#e07a2f" />
      <rect x="250" y="100" width="150" height="34" rx="17" fill="#f6f8f3" />
      <text x="325" y="122" textAnchor="middle" fontSize="14" fontFamily="Inter, sans-serif" fill="#1a2216">
        Lagarta · Talhão 04
      </text>
    </svg>
  )
}

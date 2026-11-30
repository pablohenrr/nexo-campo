// Funções do Cloudflare Pages: repassam /api e o login com Google para a API no Render, no mesmo
// domínio da web (como o nginx.conf faz no Docker). Assim não há CORS e o cookie do OAuth fica na web.
// API_ORIGIN é configurada no painel do Pages, ex.: https://nexo-campo-api.onrender.com
type Contexto = { request: Request; env: { API_ORIGIN?: string } }

export async function repassarParaApi({ request, env }: Contexto): Promise<Response> {
  const origemApi = env.API_ORIGIN?.trim()
  if (!origemApi) {
    return Response.json({ error: 'API_ORIGIN não configurada no Cloudflare Pages' }, { status: 500 })
  }
  const entrada = new URL(request.url)
  const destino = new URL(entrada.pathname + entrada.search, origemApi)
  const cabecalhos = new Headers(request.headers)
  // A chamada é de mesma origem para o navegador; o Origin da web faria a API aplicar CORS.
  cabecalhos.delete('origin')
  cabecalhos.delete('host')
  cabecalhos.set('x-forwarded-host', entrada.host)
  cabecalhos.set('x-forwarded-proto', 'https')
  const temCorpo = request.method !== 'GET' && request.method !== 'HEAD'
  return fetch(destino.toString(), {
    method: request.method,
    headers: cabecalhos,
    body: temCorpo ? request.body : undefined,
    redirect: 'manual',
  })
}

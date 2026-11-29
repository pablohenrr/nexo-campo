/*
 * Service worker do NEXO Campo: deixa o sistema abrir sem internet.
 *
 * - Telas (navegação): rede primeiro; sem rede, a última versão guardada do index.html.
 * - Arquivos do build (/assets/*, com hash no nome): guardados na primeira vez e servidos do aparelho.
 * - Leituras da API (GET /api/*): rede primeiro; sem rede, a última resposta guardada, para a pessoa
 *   ver fazendas, talhões e registros que já tinha aberto. Escritas nunca passam por aqui: relatos
 *   sem internet vão para a fila de rascunhos do app (IndexedDB), que tem chave contra duplicata.
 * - Ao sair da conta, o app apaga o cache da API (mensagem "limpar-api").
 */
const VERSAO = 'v1'
const CACHE_APP = `nexo-app-${VERSAO}`
const CACHE_API = `nexo-api-${VERSAO}`
const ESSENCIAIS = ['/', '/index.html', '/manifest.webmanifest', '/favicon.svg']

// A API devolve dados da conta; arquivos grandes e autenticação ficam fora do cache.
const API_FORA_DO_CACHE = [/^\/api\/autenticacao\//, /^\/api\/evidencias\/[^/]+\/arquivo$/, /^\/api\/webhooks\//]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_APP).then((cache) => cache.addAll(ESSENCIAIS)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((nomes) =>
        Promise.all(
          nomes
            .filter((nome) => nome.startsWith('nexo-') && nome !== CACHE_APP && nome !== CACHE_API)
            .map((nome) => caches.delete(nome)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'limpar-api') event.waitUntil(caches.delete(CACHE_API))
})

self.addEventListener('fetch', (event) => {
  const pedido = event.request
  if (pedido.method !== 'GET') return
  const url = new URL(pedido.url)
  if (url.origin !== self.location.origin) return

  if (pedido.mode === 'navigate') {
    event.respondWith(redePrimeiro(pedido, CACHE_APP, '/index.html'))
    return
  }
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cachePrimeiro(pedido))
    return
  }
  if (url.pathname.startsWith('/api/') && !API_FORA_DO_CACHE.some((regra) => regra.test(url.pathname))) {
    event.respondWith(redePrimeiro(pedido, CACHE_API))
  }
})

async function redePrimeiro(pedido, nomeCache, reserva) {
  const cache = await caches.open(nomeCache)
  try {
    const resposta = await fetch(pedido)
    if (resposta.ok) await cache.put(pedido, resposta.clone())
    return resposta
  } catch (erro) {
    const guardada = (await cache.match(pedido)) ?? (reserva ? await cache.match(reserva) : undefined)
    if (guardada) return guardada
    throw erro
  }
}

async function cachePrimeiro(pedido) {
  const cache = await caches.open(CACHE_APP)
  const guardada = await cache.match(pedido)
  if (guardada) return guardada
  const resposta = await fetch(pedido)
  if (resposta.ok) await cache.put(pedido, resposta.clone())
  return resposta
}

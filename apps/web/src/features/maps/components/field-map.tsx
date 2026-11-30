import { createElement, useEffect, useRef, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Feature, FeatureCollection, LineString, Polygon, Position } from 'geojson'
import { ArrowLeft, LocateFixed, Maximize2, Minimize2, Tractor } from 'lucide-react'
import { LngLatBounds, Map, Marker, type GeoJSONSource, type IControl, type MapLayerMouseEvent } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { FieldMaquette } from '@/features/maps/components/field-maquette.tsx'
import {
  createMapTilerLogo,
  createMapTilerTileJsonUrl,
  loadMapTilerSatellite,
} from '@/features/maps/mapTilerSatellite.ts'
import {
  boundsOf,
  focusPlot,
  mountFieldMap,
  setFarmOutlines,
  setFieldPlots,
  setSatelliteOverlay,
  setTerrainMode,
  type PlotFeature,
} from '@/features/maps/mountPlotMap.ts'
import { mapaClaro } from '@/features/maps/style.ts'
import { centroid } from '@/features/maps/wkt.ts'
import { svgDaCultura } from '@/features/plots/crop-icon.ts'
import { corEstado, rotuloEstado, type EstadoTalhao } from '@/features/plots/status.ts'
import '@/features/maps/plotMap.css'

export type ModoMapa = 'maquete' | 'satelite' | 'mapa'

const chaveMapa = import.meta.env.VITE_MAPTILER_KEY

/** Inclinação da foto: o satélite olha a fazenda de frente, com as fileiras encurtando ao fundo. */
const vistaDeFrente = { pitch: 60, bearing: 0 }

const iconeFazenda = renderToStaticMarkup(
  createElement(Tractor, { size: 22, strokeWidth: 2.2, 'aria-hidden': true }),
)

export type FazendaNoMapa = {
  id: string
  nome: string
  cor: string
  latitude: number | null
  longitude: number | null
  contorno: Array<{ latitude: number; longitude: number }> | null
}

/** No desenho o mapa fica reto, visto de cima, para o canto cair onde o clique marca. */
const vistaDeDrone = { pitch: 0, bearing: 0 }

function cameraDaVista(modo: ModoMapa) {
  return modo === 'satelite' ? vistaDeFrente : { pitch: 0, bearing: 0 }
}

function enquadrarDeCima(
  map: Map,
  plots: PlotFeature[],
  farmOutline: Array<{ latitude: number; longitude: number }> | null,
  center: { latitude: number; longitude: number } | null,
  padLeft: number,
  duration: number,
) {
  const caixa = map.getContainer()
  const folga = Math.round(Math.min(caixa.clientWidth, caixa.clientHeight) * 0.22)
  const padding = {
    top: Math.max(88, folga),
    right: Math.max(88, folga),
    bottom: Math.max(88, folga),
    left: Math.max(padLeft, folga),
  }
  const bounds = new LngLatBounds()
  const talhoes = boundsOf(plots)
  if (talhoes) bounds.extend(talhoes)
  farmOutline?.forEach((ponto) => bounds.extend([ponto.longitude, ponto.latitude]))
  if (temExtensao(bounds)) {
    map.fitBounds(bounds, { padding, maxZoom: 15.5, duration, ...vistaDeDrone })
    return
  }
  if (center) map.easeTo({ center: [center.longitude, center.latitude], zoom: 14, duration, ...vistaDeDrone })
}

function temExtensao(bounds: LngLatBounds) {
  if (bounds.isEmpty()) return false
  const sw = bounds.getSouthWest()
  const ne = bounds.getNorthEast()
  return Math.abs(ne.lng - sw.lng) > 1e-5 || Math.abs(ne.lat - sw.lat) > 1e-5
}

/** Movimento em tela: começa devagar, atravessa e assenta. Evita despejar o zoom no primeiro instante. */
function deslizar(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2
}

/** Um salto curto continua breve. Longe no mapa, o tempo segue a distância, não só o zoom. */
function duracaoDoVoo(zoomAtual: number, zoomDestino: number, reduzido: boolean, graus = 0) {
  if (reduzido) return 0
  const salto = Math.abs(zoomDestino - zoomAtual)
  const porZoom = salto < 1.25 ? 560 : Math.min(1700, Math.max(980, 520 + salto * 140))
  if (graus < 0.008) return porZoom
  const porChao = Math.min(1700, Math.max(1100, 800 + graus * 1600))
  return Math.round(Math.min(1700, Math.max(porZoom, porChao)))
}

function afastamento(lngA: number, latA: number, lngB: number, latB: number) {
  const dx = (lngA - lngB) * Math.cos((((latA + latB) / 2) * Math.PI) / 180)
  return Math.hypot(dx, latA - latB)
}

let ultimoEnquadramento: { lng: number; lat: number; zoom: number } | null = null

/** O carregamento dos talhões da fazenda nova não deve reiniciar um voo que já vai para lá. */
function jaEnquadrado(map: Map, lng: number, lat: number, zoom: number) {
  const atual = map.getCenter()
  const perto = afastamento(atual.lng, atual.lat, lng, lat) < 0.003 && Math.abs(map.getZoom() - zoom) < 0.4
  if (perto) return true
  return Boolean(
    map.isMoving()
    && ultimoEnquadramento
    && afastamento(ultimoEnquadramento.lng, ultimoEnquadramento.lat, lng, lat) < 0.005
    && Math.abs(ultimoEnquadramento.zoom - zoom) < 0.45,
  )
}

function centroDaFazenda(fazenda: FazendaNoMapa): { latitude: number; longitude: number } | null {
  const anel = fazenda.contorno ?? []
  if (anel.length >= 3) {
    const soma = anel.reduce(
      (total, ponto) => ({ latitude: total.latitude + ponto.latitude, longitude: total.longitude + ponto.longitude }),
      { latitude: 0, longitude: 0 },
    )
    return { latitude: soma.latitude / anel.length, longitude: soma.longitude / anel.length }
  }
  if (fazenda.latitude != null && fazenda.longitude != null) {
    return { latitude: fazenda.latitude, longitude: fazenda.longitude }
  }
  return null
}

function centroDaCamera(valor: { lng?: number; lat?: number; lon?: number } | [number, number] | null | undefined) {
  if (!valor) return null
  if (Array.isArray(valor)) {
    const lng = valor[0]
    const lat = valor[1]
    if (lng == null || lat == null) return null
    return { lng, lat }
  }
  const lng = valor.lng ?? valor.lon
  if (lng == null || valor.lat == null) return null
  return { lng, lat: valor.lat }
}

function centroDoLimite(bounds: LngLatBounds) {
  const centro = bounds.getCenter()
  return { lng: centro.lng, lat: centro.lat }
}

function enquadrarFazendas(
  map: Map,
  modo: ModoMapa,
  padLeft: number,
  reduzido: boolean,
  fazendas: FazendaNoMapa[],
  plots: PlotFeature[],
) {
  const camera = cameraDaVista(modo)
  const bounds = new LngLatBounds()
  for (const fazenda of fazendas) {
    fazenda.contorno?.forEach((ponto) => bounds.extend([ponto.longitude, ponto.latitude]))
    const centro = centroDaFazenda(fazenda)
    if (centro) bounds.extend([centro.longitude, centro.latitude])
  }
  const talhoes = boundsOf(plots)
  if (talhoes) bounds.extend(talhoes)
  const padding = { top: 72, right: 72, bottom: 72, left: padLeft }
  if (temExtensao(bounds)) {
    const destino = map.cameraForBounds(bounds, { padding, maxZoom: 16, ...camera })
    const zoomDestino = destino?.zoom ?? map.getZoom()
    const centroDestino = centroDaCamera(destino?.center) ?? centroDoLimite(bounds)
    const atual = map.getCenter()
    const graus = afastamento(atual.lng, atual.lat, centroDestino.lng, centroDestino.lat)
    if (jaEnquadrado(map, centroDestino.lng, centroDestino.lat, zoomDestino)) return true
    const duration = duracaoDoVoo(map.getZoom(), zoomDestino, reduzido, graus)
    ultimoEnquadramento = { lng: centroDestino.lng, lat: centroDestino.lat, zoom: zoomDestino }
    // linear: o voo não afasta de novo antes de chegar. A curva só alonga a travessia.
    map.fitBounds(bounds, {
      padding,
      maxZoom: 16,
      duration,
      linear: true,
      easing: duration === 0 ? undefined : deslizar,
      ...camera,
    })
    return true
  }
  const unico = fazendas.map(centroDaFazenda).find((ponto) => ponto != null)
  if (unico) {
    const atual = map.getCenter()
    const graus = afastamento(atual.lng, atual.lat, unico.longitude, unico.latitude)
    if (jaEnquadrado(map, unico.longitude, unico.latitude, 14)) return true
    const duration = duracaoDoVoo(map.getZoom(), 14, reduzido, graus)
    ultimoEnquadramento = { lng: unico.longitude, lat: unico.latitude, zoom: 14 }
    map.easeTo({
      center: [unico.longitude, unico.latitude],
      zoom: 14,
      duration,
      easing: duration === 0 ? undefined : deslizar,
      ...camera,
    })
    return true
  }
  return false
}

export function FieldMap({
  features,
  selectedId,
  modo,
  onModo,
  drawing,
  draft,
  onSelect,
  onAddVertex,
  center,
  fitKey,
  visivel,
  fazendas,
  fazendaId,
  talhoesVisiveis,
  onFazenda,
  onVoltar,
  padLeft = 48,
}: {
  features: PlotFeature[]
  selectedId: string | null
  modo: ModoMapa
  onModo: (modo: ModoMapa) => void
  drawing: boolean
  draft: Position[]
  onSelect: (id: string) => void
  onAddVertex: (longitude: number, latitude: number) => void
  center: { latitude: number; longitude: number } | null
  fitKey: string
  visivel: boolean
  fazendas: FazendaNoMapa[]
  fazendaId: string
  /** Ícones e polígonos dos talhões só depois de filtrar ou clicar numa fazenda. */
  talhoesVisiveis: boolean
  onFazenda: (id: string) => void
  onVoltar: () => void
  padLeft?: number
}) {
  const container = useRef<HTMLDivElement>(null)
  const painel = useRef<HTMLElement>(null)
  const mapRef = useRef<Map | null>(null)
  const logoRef = useRef<IControl | null>(null)
  const onSelectRef = useRef(onSelect)
  const onVertexRef = useRef(onAddVertex)
  const drawingRef = useRef(drawing)
  const featuresRef = useRef(features)
  const centerRef = useRef(center)
  const modoRef = useRef(modo)
  const fazendasRef = useRef(fazendas)
  const fazendaIdRef = useRef(fazendaId)
  const talhoesVisiveisRef = useRef(talhoesVisiveis)
  const onFazendaRef = useRef(onFazenda)
  const vistaAplicada = useRef(false)
  const [ready, setReady] = useState(false)
  const [medido, setMedido] = useState(false)
  const [aviso, setAviso] = useState('')
  const [maqueteKey, setMaqueteKey] = useState(0)
  const [telaCheia, setTelaCheia] = useState(false)

  const dataKey = features.map((feature) => `${feature.properties.talhaoId ?? ''}:${feature.properties.estado ?? ''}`).join('|')
  const fazendasKey = fazendas.map((fazenda) => `${fazenda.id}:${fazenda.cor}:${fazenda.contorno?.length ?? 0}`).join('|')
  const contornoSelecionado = fazendas.find((fazenda) => fazenda.id === fazendaId)?.contorno ?? null

  useEffect(() => {
    onSelectRef.current = onSelect
    onVertexRef.current = onAddVertex
    onFazendaRef.current = onFazenda
    drawingRef.current = drawing
    featuresRef.current = features
    centerRef.current = center
    modoRef.current = modo
    fazendasRef.current = fazendas
    fazendaIdRef.current = fazendaId
    talhoesVisiveisRef.current = talhoesVisiveis
  }, [center, drawing, fazendaId, fazendas, features, modo, onAddVertex, onFazenda, onSelect, talhoesVisiveis])

  useEffect(() => {
    const element = container.current
    if (!element) return
    const map = mountFieldMap(Map, element, mapaClaro, (id) => {
      if (drawingRef.current) return
      onSelectRef.current(id)
    }, () => setReady(true))
    map.on('click', (event) => {
      if (!drawingRef.current) return
      onVertexRef.current(event.lngLat.lng, event.lngLat.lat)
    })
    mapRef.current = map
    const encaixar = () => {
      element.style.width = '100%'
      element.style.height = '100%'
      map.resize()
    }
    const observer = new ResizeObserver(() => {
      encaixar()
      if (element.clientHeight > 0) setMedido(true)
    })
    observer.observe(element.parentElement ?? element)
    encaixar()
    return () => {
      observer.disconnect()
      map.remove()
      mapRef.current = null
      logoRef.current = null
      setReady(false)
    }
  }, [])

  useEffect(() => {
    if (visivel && modo !== 'maquete') mapRef.current?.resize()
  }, [modo, visivel])

  useEffect(() => {
    const aoMudar = () => {
      setTelaCheia(document.fullscreenElement === painel.current)
      mapRef.current?.resize()
    }
    document.addEventListener('fullscreenchange', aoMudar)
    return () => document.removeEventListener('fullscreenchange', aoMudar)
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    setFieldPlots(map, talhoesVisiveis || drawing ? featuresRef.current : [], selectedId)
  }, [dataKey, drawing, ready, selectedId, talhoesVisiveis])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !medido || drawing || !visivel) return
    let ativo = true
    const enquadrar = () => {
      if (!ativo) return
      const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const camera = cameraDaVista(modoRef.current)
      const fazendasAtuais = fazendasRef.current
      const aberta = talhoesVisiveisRef.current
      const alvo = aberta
        ? fazendasAtuais.filter((fazenda) => fazenda.id === fazendaIdRef.current)
        : fazendasAtuais
      const plots = aberta ? featuresRef.current : []
      if (alvo.length > 0 && enquadrarFazendas(map, modoRef.current, padLeft, reduzido, alvo, plots)) return
      const seat = centerRef.current
      if (seat) {
        const duration = duracaoDoVoo(map.getZoom(), 14, reduzido)
        map.easeTo({
          center: [seat.longitude, seat.latitude],
          zoom: 14,
          duration,
          easing: duration === 0 ? undefined : deslizar,
          ...camera,
        })
      }
    }
    enquadrar()
    return () => {
      ativo = false
    }
  }, [drawing, fitKey, medido, padLeft, ready, visivel])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !medido || !visivel || !selectedId || !talhoesVisiveis || drawingRef.current) return
    const feature = featuresRef.current.find((item) => item.properties.talhaoId === selectedId)
    if (!feature) return
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500
    focusPlot(map, feature, {
      duration,
      padding: { top: 80, right: 80, bottom: 80, left: padLeft },
      maxZoom: 17,
      ...cameraDaVista(modoRef.current),
    })
  }, [fitKey, medido, padLeft, ready, selectedId, talhoesVisiveis, visivel])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    if (!map.getSource('nexo-draft')) {
      map.addSource('nexo-draft', { type: 'geojson', data: draftCollection(draft) })
      // Prévia do talhão: área clara + linha clara sobre borda escura, legível no satélite.
      map.addLayer({
        id: 'nexo-draft-fill',
        type: 'fill',
        source: 'nexo-draft',
        filter: ['==', '$type', 'Polygon'],
        paint: { 'fill-color': '#F7C948', 'fill-opacity': 0.25 },
      })
      map.addLayer({
        id: 'nexo-draft-casing',
        type: 'line',
        source: 'nexo-draft',
        filter: ['==', '$type', 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#0F291E', 'line-width': 6, 'line-opacity': 0.7 },
      })
      map.addLayer({
        id: 'nexo-draft-line',
        type: 'line',
        source: 'nexo-draft',
        filter: ['==', '$type', 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#F7C948', 'line-width': 3 },
      })
      return
    }
    ;(map.getSource('nexo-draft') as GeoJSONSource).setData(draftCollection(draft))
  }, [draft, ready])

  useEffect(() => {
    const map = mapRef.current
    // Durante o desenho os ícones saem do caminho: um clique sobre eles não marcaria o canto.
    if (!map || !ready || drawing || !talhoesVisiveis) return
    const markers = featuresRef.current.flatMap((feature) => {
      const id = feature.properties.talhaoId
      const longitude = centroid(feature.geometry)[0]
      const latitude = centroid(feature.geometry)[1]
      if (!id || longitude == null || latitude == null) return []
      const estado = (feature.properties.estado ?? 'MONITORAMENTO') as EstadoTalhao
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'field-pin'
      button.setAttribute('aria-label', `${feature.properties.nome}, ${rotuloEstado[estado] ?? estado}`)
      button.setAttribute('aria-pressed', String(id === selectedId))
      // Ícone da cultura no centro do talhão, com anel na cor da situação.
      button.style.setProperty('--estado', corEstado[estado] ?? '#0F291E')
      button.innerHTML = svgDaCultura(feature.properties.tipoCultura)
      button.title = feature.properties.nome
      button.addEventListener('click', (event) => {
        event.stopPropagation()
        if (drawingRef.current) return
        onSelectRef.current(id)
      })
      return [new Marker({ element: button, anchor: 'center' }).setLngLat([longitude, latitude]).addTo(map)]
    })
    return () => markers.forEach((marker) => marker.remove())
  }, [dataKey, drawing, ready, selectedId, talhoesVisiveis])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    let active = true
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500

    async function aplicar() {
      if (modo === 'mapa' || modo === 'maquete') {
        setSatelliteOverlay(map!, undefined, false)
        setTerrainMode(map!, undefined, false)
        map!.easeTo({ pitch: 0, bearing: 0, duration: modo === 'maquete' ? 0 : duration })
        if (active) setAviso('')
        return
      }

      const sateliteUrl = createMapTilerTileJsonUrl(chaveMapa)
      if (modo === 'satelite') {
        setTerrainMode(map!, undefined, false)
        if (vistaAplicada.current && !drawingRef.current) map!.easeTo({ ...vistaDeFrente, duration })
        vistaAplicada.current = true
        if (!sateliteUrl) {
          if (active) setAviso('Imagem de satélite indisponível. Exibindo mapa-base.')
          return
        }
        try {
          const source = await loadMapTilerSatellite(sateliteUrl)
          if (!active) return
          setSatelliteOverlay(map!, source, true)
          mostrarLogo(map!)
          setAviso('')
        } catch {
          if (active) setAviso('Imagem de satélite indisponível. Exibindo mapa-base.')
        }
        return
      }
    }

    function mostrarLogo(alvo: Map) {
      if (logoRef.current) return
      const logo = createMapTilerLogo()
      logoRef.current = logo
      alvo.addControl(logo, 'bottom-right')
    }

    void aplicar()
    return () => {
      active = false
    }
  }, [modo, ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !medido || !drawing || !visivel || modo === 'maquete') return
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500
    enquadrarDeCima(map, featuresRef.current, contornoSelecionado, centerRef.current, padLeft, duration)
  }, [contornoSelecionado, drawing, medido, modo, padLeft, ready, visivel])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const desenhadas = talhoesVisiveis ? fazendas.filter((fazenda) => fazenda.id === fazendaId) : fazendas
    setFarmOutlines(
      map,
      desenhadas.map((fazenda) => ({
        id: fazenda.id,
        cor: fazenda.cor,
        selecionada: fazenda.id === fazendaId,
        contorno: fazenda.contorno ?? [],
      })),
    )
  }, [fazendaId, fazendas, fazendasKey, ready, talhoesVisiveis])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !map.getLayer('nexo-farm-fill')) return
    const aoClicar = (event: MapLayerMouseEvent) => {
      if (drawingRef.current) return
      const id = event.features?.[0]?.properties?.fazendaId
      if (typeof id === 'string' && id) onFazendaRef.current(id)
    }
    const entrar = () => {
      map.getCanvas().style.cursor = 'pointer'
    }
    const sair = () => {
      map.getCanvas().style.cursor = ''
    }
    map.on('click', 'nexo-farm-fill', aoClicar)
    map.on('mouseenter', 'nexo-farm-fill', entrar)
    map.on('mouseleave', 'nexo-farm-fill', sair)
    return () => {
      map.off('click', 'nexo-farm-fill', aoClicar)
      map.off('mouseenter', 'nexo-farm-fill', entrar)
      map.off('mouseleave', 'nexo-farm-fill', sair)
    }
  }, [ready])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || drawing || talhoesVisiveis) return
    const marcadores = fazendas.flatMap((fazenda) => {
      const centro = centroDaFazenda(fazenda)
      if (!centro) return []
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'farm-pin'
      button.setAttribute('aria-label', `Fazenda ${fazenda.nome}`)
      button.setAttribute('aria-pressed', String(fazenda.id === fazendaId))
      button.style.setProperty('--fazenda', fazenda.cor)
      button.innerHTML = iconeFazenda
      button.title = fazenda.nome
      button.addEventListener('click', (event) => {
        event.stopPropagation()
        if (drawingRef.current) return
        onFazendaRef.current(fazenda.id)
      })
      return [new Marker({ element: button, anchor: 'center' }).setLngLat([centro.longitude, centro.latitude]).addTo(map)]
    })
    return () => marcadores.forEach((marcador) => marcador.remove())
  }, [drawing, fazendaId, fazendas, fazendasKey, ready, talhoesVisiveis])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !drawing) return
    // Pino numerado em cada canto marcado, para ver exatamente onde o clique caiu.
    const pinos = draft.map((posicao, indice) => {
      const elemento = document.createElement('div')
      elemento.className = 'draft-pin'
      elemento.textContent = String(indice + 1)
      elemento.setAttribute('aria-hidden', 'true')
      return new Marker({ element: elemento, anchor: 'center' }).setLngLat([posicao[0]!, posicao[1]!]).addTo(map)
    })
    return () => pinos.forEach((pino) => pino.remove())
  }, [draft, drawing, ready])

  const emMaquete = modo === 'maquete' && !drawing

  function verFazenda() {
    if (emMaquete) {
      // Remonta o terreno, que volta para a câmera inicial.
      setMaqueteKey((valor) => valor + 1)
      return
    }
    const map = mapRef.current
    if (!map) return
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500
    const camera = cameraDaVista(modo)
    const alvo = talhoesVisiveis ? fazendas.filter((fazenda) => fazenda.id === fazendaId) : fazendas
    const plots = talhoesVisiveis ? features : []
    const reduzido = duration === 0
    if (alvo.length > 0 && enquadrarFazendas(map, modo, padLeft, reduzido, alvo, plots)) return
    if (center) {
      const voo = duracaoDoVoo(map.getZoom(), 14, reduzido)
      map.easeTo({
        center: [center.longitude, center.latitude],
        zoom: 14,
        duration: voo,
        easing: voo === 0 ? undefined : deslizar,
        ...camera,
      })
    }
  }

  function alternarTelaCheia() {
    const el = painel.current
    if (!el) return
    const pedido = document.fullscreenElement === el ? document.exitFullscreen() : el.requestFullscreen()
    void pedido.catch(() => {})
  }

  const podeVerFazenda = emMaquete || fazendas.length > 0 || features.length > 0 || center != null

  return (
    <section
      ref={painel}
      aria-label={emMaquete ? (talhoesVisiveis ? 'Terreno em 3D da fazenda' : 'Terreno em 3D das fazendas') : 'Mapa da fazenda'}
      className="relative h-full min-h-80 bg-claridade [&:fullscreen]:h-dvh [&:fullscreen]:w-screen"
    >
      {talhoesVisiveis && !drawing && fazendas.length > 1 && (
        <button
          type="button"
          className="t-filtro absolute top-20 left-4 z-20 flex min-h-12 items-center gap-2 rounded-full border border-linha bg-cerca px-4 text-base font-medium text-tinta"
          onClick={onVoltar}
        >
          <ArrowLeft aria-hidden="true" size={18} />
          Todas as fazendas
        </button>
      )}
      <div className="absolute top-4 right-4 z-20 flex gap-1 rounded-full bg-cerca p-1">
        {([
          ['maquete', 'Em 3D'],
          ['satelite', 'Satélite'],
          ['mapa', 'Mapa'],
        ] as const).map(([valor, rotulo]) => (
          <button
            key={valor}
            type="button"
            aria-pressed={modo === valor}
            className={`t-filtro min-h-12 rounded-full border px-4 text-base font-medium ${modo === valor ? 'border-transparent bg-chuva text-cerca' : 'border-transparent text-nevoa'}`}
            onClick={() => onModo(valor)}
          >
            {rotulo}
          </button>
        ))}
      </div>
      {!drawing && (
        <div className="absolute top-20 right-4 z-20 flex flex-col gap-1 rounded-controle border border-linha bg-cerca p-1 shadow-sm">
          <button
            type="button"
            className="flex size-11 items-center justify-center rounded-[8px] text-tinta hover:bg-claridade"
            title={telaCheia ? 'Sair da tela cheia' : 'Abrir o mapa em tela cheia'}
            aria-label={telaCheia ? 'Sair da tela cheia' : 'Abrir o mapa em tela cheia'}
            onClick={alternarTelaCheia}
          >
            {telaCheia ? <Minimize2 aria-hidden="true" size={20} /> : <Maximize2 aria-hidden="true" size={20} />}
          </button>
          <button
            type="button"
            className="flex size-11 items-center justify-center rounded-[8px] text-tinta hover:bg-claridade disabled:opacity-40"
            title="Ajustar à fazenda"
            aria-label="Ajustar à fazenda"
            disabled={!podeVerFazenda}
            onClick={verFazenda}
          >
            <LocateFixed aria-hidden="true" size={20} />
          </button>
        </div>
      )}
      <div ref={container} className={`h-full w-full ${emMaquete ? 'pointer-events-none invisible' : ''}`} />
      {emMaquete && (
        <FieldMaquette
          key={maqueteKey}
          features={talhoesVisiveis ? features : []}
          fazendas={talhoesVisiveis ? [] : fazendas}
          selectedId={selectedId}
          onSelect={onSelect}
          onFazenda={onFazenda}
          center={center}
          visivel={visivel}
        />
      )}
      {aviso && (
        <p role="status" className="absolute right-3 bottom-3 z-10 max-w-xs rounded-controle border border-linha bg-cerca px-3 py-2 text-base">
          {aviso}
        </p>
      )}
    </section>
  )
}

function draftCollection(draft: Position[]): FeatureCollection<LineString | Polygon> {
  const features: Feature<LineString | Polygon>[] = []
  if (draft.length >= 3) {
    features.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...draft, draft[0]!]] } })
    // Linha fechada para mostrar como o talhão vai ficar.
    features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [...draft, draft[0]!] } })
  } else if (draft.length === 2) {
    features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: draft } })
  }
  return { type: 'FeatureCollection', features }
}

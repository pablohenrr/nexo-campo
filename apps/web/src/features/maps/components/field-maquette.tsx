import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { balancarCopas, montarMaqueteDaFazenda, type Copa } from '@/features/maps/fazenda-maquete.ts'
import { carregarMaquete, type ModeloMaquete } from '@/features/maps/maquette.ts'
import type { PlotFeature } from '@/features/maps/mountPlotMap.ts'
import { avancarPlantio, semearTalhao, type PlantioAnimado } from '@/features/maps/plantio.ts'
import { corEstado, type EstadoTalhao } from '@/features/plots/status.ts'

export type FazendaNaMaquete = {
  id: string
  nome: string
  cor: string
  latitude: number | null
  longitude: number | null
  contorno: Array<{ latitude: number; longitude: number }> | null
}

export function FieldMaquette({
  features,
  selectedId,
  onSelect,
  center,
  visivel,
  fazendas = [],
  onFazenda,
}: {
  features: PlotFeature[]
  selectedId: string | null
  onSelect: (id: string) => void
  center: { latitude: number; longitude: number } | null
  visivel: boolean
  /** Na visão expandida, os volumes são as fazendas. Vazio quando o usuário já entrou numa. */
  fazendas?: FazendaNaMaquete[]
  onFazenda?: (id: string) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const cache = useRef<{ chave: string; modelo: ModeloMaquete | null } | null>(null)
  const featuresRef = useRef(features)
  const fazendasRef = useRef(fazendas)
  const centerRef = useRef(center)
  const onSelectRef = useRef(onSelect)
  const onFazendaRef = useRef(onFazenda)
  const [aviso, setAviso] = useState('Montando o terreno em 3D…')
  const [pronto, setPronto] = useState(false)
  const [credito, setCredito] = useState(false)
  const visaoFazendas = fazendas.length > 0

  const chaveTerreno = visaoFazendas
    ? [
        'fazendas',
        fazendas.map((fazenda) => {
          const anel = fazenda.contorno?.length ?? 0
          return `${fazenda.id}:${anel}:${fazenda.latitude ?? ''}:${fazenda.longitude ?? ''}`
        }).join('|'),
      ].join(';')
    : [
        center?.latitude ?? '',
        center?.longitude ?? '',
        features.map((feature) => {
          const anel = feature.geometry.coordinates[0]?.length ?? 0
          return `${feature.properties.talhaoId ?? ''}:${anel}:${feature.properties.estado ?? ''}`
        }).join('|'),
      ].join(';')
  const chaveCena = visaoFazendas
    ? `${chaveTerreno};${fazendas.map((fazenda) => `${fazenda.nome}:${fazenda.cor}`).join('|')}`
    : `${chaveTerreno};${features.map((feature) => feature.properties.tipoCultura).join('|')}`

  useEffect(() => {
    featuresRef.current = features
    fazendasRef.current = fazendas
    centerRef.current = center
    onSelectRef.current = onSelect
    onFazendaRef.current = onFazenda
  }, [center, fazendas, features, onFazenda, onSelect])

  useEffect(() => {
    const elemento = host.current
    if (!elemento || !visivel) return
    const palco = elemento

    const abortar = new AbortController()
    let cancelado = false
    let quadro = 0
    let renderer: THREE.WebGLRenderer | null = null
    let controles: OrbitControls | null = null
    let observar: ResizeObserver | null = null
    let cena: THREE.Scene | null = null
    let aoPressionar: ((evento: PointerEvent) => void) | null = null
    let aoSoltar: ((evento: PointerEvent) => void) | null = null

    async function montar() {
      setPronto(false)
      setCredito(false)
      setAviso('Montando o terreno em 3D…')

      const fazendasAtuais = fazendasRef.current
      const mostrandoFazendas = fazendasAtuais.length > 0
      let modelo = cache.current?.chave === chaveTerreno ? cache.current.modelo : undefined
      if (modelo === undefined) {
        const terreno = mostrandoFazendas ? featuresDasFazendas(fazendasAtuais) : featuresRef.current
        modelo = await carregarMaquete(terreno, centerRef.current, abortar.signal)
        if (cancelado) return
        cache.current = { chave: chaveTerreno, modelo }
      }
      if (cancelado) return
      if (!modelo) {
        setAviso(mostrandoFazendas
          ? 'Cadastre o contorno das fazendas para ver o terreno em 3D.'
          : 'Cadastre a localização da fazenda para ver o terreno em 3D.')
        return
      }

      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true })
      } catch {
        if (!cancelado) setAviso('Este navegador não abriu o terreno em 3D.')
        return
      }
      if (cancelado) {
        renderer.dispose()
        renderer.forceContextLoss()
        return
      }

      const tela = renderer
      tela.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      tela.outputColorSpace = THREE.SRGBColorSpace
      tela.toneMapping = THREE.ACESFilmicToneMapping
      tela.toneMappingExposure = 1.05
      tela.setClearColor(0xd5e4f2, 1)
      tela.domElement.className = 'h-full w-full touch-none'
      palco.append(tela.domElement)

      cena = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 100_000)
      const alcance = Math.max(modelo.largura, modelo.profundidade, 80)
      camera.far = alcance * 24
      cena.fog = new THREE.Fog(0xd5e4f2, alcance * 4.5, alcance * 9)

      cena.add(new THREE.HemisphereLight(0xd7e7f6, 0x6a5338, 1.15))
      const sol = new THREE.DirectionalLight(0xfff4e0, 1.85)
      sol.position.set(alcance * 0.55, alcance * 1.1, alcance * 0.25)
      cena.add(sol)
      if (mostrandoFazendas) {
        const cheio = new THREE.DirectionalLight(0xfff8ee, 0.45)
        cheio.position.set(-alcance * 0.35, alcance * 0.6, -alcance * 0.2)
        cena.add(cheio)
      }
      cena.add(base(modelo))
      cena.add(terreno(modelo, tela))
      const copas: Copa[] = []
      const { volumes, plantios } = mostrandoFazendas
        ? adicionarFazendas(cena, modelo, fazendasAtuais, copas)
        : adicionarTalhoes(cena, modelo, featuresRef.current, selectedId)

      controles = new OrbitControls(camera, tela.domElement)
      controles.target.set(0, alcance * 0.02, 0)
      controles.enableDamping = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      controles.dampingFactor = 0.12
      controles.rotateSpeed = 0.55
      controles.zoomSpeed = 0.7
      controles.maxPolarAngle = Math.PI / 2.04
      controles.minDistance = mostrandoFazendas ? Math.max(alcance * 0.012, 30) : alcance * 0.1
      controles.maxDistance = alcance * 3.4
      controles.update()

      const ponteiro = new THREE.Vector2()
      const raio = new THREE.Raycaster()
      let inicioX = 0
      let inicioY = 0
      aoPressionar = (evento: PointerEvent) => {
        inicioX = evento.clientX
        inicioY = evento.clientY
      }
      aoSoltar = (evento: PointerEvent) => {
        if (Math.hypot(evento.clientX - inicioX, evento.clientY - inicioY) > 6) return
        const retangulo = tela.domElement.getBoundingClientRect()
        if (retangulo.width === 0) return
        ponteiro.x = ((evento.clientX - retangulo.left) / retangulo.width) * 2 - 1
        ponteiro.y = -((evento.clientY - retangulo.top) / retangulo.height) * 2 + 1
        raio.setFromCamera(ponteiro, camera)
        const acerto = raio.intersectObjects(volumes, false)[0]
        const fazendaId = acerto?.object.userData.fazendaId
        if (typeof fazendaId === 'string') {
          onFazendaRef.current?.(fazendaId)
          return
        }
        const id = acerto?.object.userData.talhaoId
        if (typeof id === 'string') onSelectRef.current(id)
      }
      tela.domElement.addEventListener('pointerdown', aoPressionar)
      tela.domElement.addEventListener('pointerup', aoSoltar)

      let pousada = false
      const ajustar = () => {
        const largura = palco.clientWidth
        const altura = palco.clientHeight
        if (largura === 0 || altura === 0) return
        camera.aspect = largura / altura
        if (!pousada && controles) {
          pousarCamera(camera, controles, modelo, largura / altura)
          pousada = true
        } else {
          camera.updateProjectionMatrix()
        }
        tela.setSize(largura, altura, false)
      }
      observar = new ResizeObserver(ajustar)
      observar.observe(palco)
      ajustar()

      const reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const inicio = performance.now()
      avancarPlantio(plantios, 0, reduzirMovimento)
      const desenhar = () => {
        if (!reduzirMovimento) {
          avancarPlantio(plantios, performance.now() - inicio, false)
          balancarCopas(copas, performance.now() - inicio)
        }
        controles?.update()
        tela.render(cena!, camera)
        quadro = requestAnimationFrame(desenhar)
      }
      if (cancelado) return
      desenhar()
      setPronto(true)
      setCredito(modelo.terreno || modelo.satelite)
      setAviso(textoDaMaquete(modelo, mostrandoFazendas ? fazendasAtuais.length : featuresRef.current.length, mostrandoFazendas))
    }

    void montar()

    return () => {
      cancelado = true
      abortar.abort()
      cancelAnimationFrame(quadro)
      observar?.disconnect()
      if (renderer && aoPressionar && aoSoltar) {
        renderer.domElement.removeEventListener('pointerdown', aoPressionar)
        renderer.domElement.removeEventListener('pointerup', aoSoltar)
      }
      controles?.dispose()
      if (cena) descartar(cena)
      if (renderer) {
        renderer.dispose()
        renderer.forceContextLoss()
        renderer.domElement.remove()
      }
    }
  }, [chaveCena, chaveTerreno, selectedId, visivel])

  const instrucao = visaoFazendas
    ? 'Arraste para ver a maquete. Toque numa fazenda para entrar.'
    : features.length > 0
      ? 'Arraste para olhar a lavoura. Ela cresce e volta ao plantio.'
      : 'Arraste para olhar o terreno. Desenhe um talhão para plantar.'

  return (
    <div className="absolute inset-0 z-10 bg-claridade" role="region" aria-label={visaoFazendas ? 'Terreno em 3D das fazendas' : 'Terreno em 3D da propriedade'}>
      <div ref={host} className="h-full w-full" />
      {credito && (
        <a
          className="t-link absolute top-4 left-4 z-20 text-base text-chuva"
          href="https://www.maptiler.com/copyright/"
          target="_blank"
          rel="noreferrer"
        >
          © MapTiler
        </a>
      )}
      {pronto && !aviso && (
        <p className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex justify-center">
          <span className="rounded-controle border border-linha bg-cerca px-3 py-2 text-center text-base text-tinta">{instrucao}</span>
        </p>
      )}
      {aviso && (
        <p role="status" className="absolute bottom-12 left-3 z-20 max-w-xs rounded-controle border border-linha bg-cerca px-3 py-2 text-base text-tinta">
          {aviso}
        </p>
      )}
    </div>
  )
}

function textoDaMaquete(modelo: ModeloMaquete, quantidade: number, deFazendas = false): string {
  if (modelo.terreno && modelo.satelite) return ''
  if (!modelo.terreno && !modelo.satelite) {
    if (quantidade === 0) return 'Imagem e relevo indisponíveis.'
    return deFazendas
      ? 'Imagem e relevo indisponíveis. O terreno em 3D mostra as fazendas.'
      : 'Imagem e relevo indisponíveis. O terreno em 3D mostra os talhões.'
  }
  if (!modelo.terreno) return 'Relevo indisponível. O terreno em 3D segue com a imagem.'
  return 'Imagem de satélite indisponível. O terreno em 3D segue com o relevo.'
}

function pousarCamera(
  camera: THREE.PerspectiveCamera,
  controles: OrbitControls,
  modelo: ModeloMaquete,
  aspecto: number,
) {
  const alcance = Math.max(modelo.largura, modelo.profundidade, 80)
  const fov = 38
  camera.fov = fov
  const tanHorizontal = Math.tan((fov * Math.PI) / 360) * Math.max(aspecto, 0.9)
  const recuo = ((modelo.largura * 1.06) / 2 / tanHorizontal) * 1.05
  camera.position.set(0, recuo * 0.62, modelo.profundidade / 2 + recuo)
  camera.updateProjectionMatrix()
  controles.target.set(0, alcance * 0.02, 0)
  controles.maxDistance = Math.max(alcance * 3.4, recuo * 3)
  controles.update()
}

function base(modelo: ModeloMaquete): THREE.Mesh {
  const altura = Math.max(modelo.largura, modelo.profundidade) * 0.035
  const geometria = new THREE.BoxGeometry(modelo.largura * 1.04, altura, modelo.profundidade * 1.04)
  const material = new THREE.MeshStandardMaterial({ color: 0x0f291e, roughness: 0.85, metalness: 0 })
  const malha = new THREE.Mesh(geometria, material)
  malha.position.y = -altura / 2
  return malha
}

function terreno(modelo: ModeloMaquete, renderer: THREE.WebGLRenderer): THREE.Mesh {
  const posicoes: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const { colunas, linhas, oeste, leste, sul, norte } = modelo

  for (let linha = 0; linha < linhas; linha += 1) {
    const latitude = norte - (linha / (linhas - 1)) * (norte - sul)
    for (let coluna = 0; coluna < colunas; coluna += 1) {
      const u = coluna / (colunas - 1)
      const longitude = oeste + u * (leste - oeste)
      const ponto = modelo.projetar(longitude, latitude)
      posicoes.push(ponto.x, modelo.amostrar(longitude, latitude), -ponto.norte)
      uvs.push(u, 1 - linha / (linhas - 1))
    }
  }

  for (let linha = 0; linha < linhas - 1; linha += 1) {
    for (let coluna = 0; coluna < colunas - 1; coluna += 1) {
      const a = linha * colunas + coluna
      const b = a + 1
      const c = a + colunas
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }

  const geometria = new THREE.BufferGeometry()
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3))
  geometria.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometria.setIndex(indices)
  geometria.computeVertexNormals()

  const material = new THREE.MeshStandardMaterial({
    color: modelo.imagem ? 0xffffff : 0xc5d4c8,
    map: texturaDe(modelo.imagem, renderer),
    roughness: 0.92,
    metalness: 0,
    side: THREE.DoubleSide,
  })
  return new THREE.Mesh(geometria, material)
}

function adicionarTalhoes(
  cena: THREE.Scene,
  modelo: ModeloMaquete,
  features: PlotFeature[],
  selectedId: string | null,
): { volumes: THREE.Mesh[]; plantios: PlantioAnimado[] } {
  const volumes: THREE.Mesh[] = []
  const plantios: PlantioAnimado[] = []
  const alcance = Math.max(modelo.largura, modelo.profundidade, 80)
  const espessura = Math.max(alcance * 0.006, 1.6)
  let vagas = 2000

  for (const feature of features) {
    try {
    const id = feature.properties.talhaoId
    const aneis = feature.geometry.coordinates.flatMap((anel) => {
      const aberto = anelAberto(anel)
      return aberto.length >= 3 ? [aberto] : []
    })
    const externo = aneis[0]
    if (!externo) continue

    const forma = new THREE.Shape()
    externo.forEach(([longitude, latitude], indice) => {
      const ponto = modelo.projetar(longitude, latitude)
      if (indice === 0) forma.moveTo(ponto.x, ponto.norte)
      else forma.lineTo(ponto.x, ponto.norte)
    })
    for (const furo of aneis.slice(1)) {
      const caminho = new THREE.Path()
      furo.forEach(([longitude, latitude], indice) => {
        const ponto = modelo.projetar(longitude, latitude)
        if (indice === 0) caminho.moveTo(ponto.x, ponto.norte)
        else caminho.lineTo(ponto.x, ponto.norte)
      })
      forma.holes.push(caminho)
    }

    const estado = (feature.properties.estado ?? 'MONITORAMENTO') as EstadoTalhao
    const cor = new THREE.Color(corEstado[estado] ?? '#0F291E')
    const selecionado = id != null && id === selectedId
    const geometria = new THREE.ExtrudeGeometry(forma, { depth: espessura, bevelEnabled: false })
    const material = new THREE.MeshStandardMaterial({
      color: 0x6b4e36,
      roughness: 0.96,
      metalness: 0,
      emissive: selecionado ? 0x3a2a1c : 0x000000,
      emissiveIntensity: selecionado ? 0.28 : 0,
    })
    const malha = new THREE.Mesh(geometria, material)
    malha.rotation.x = -Math.PI / 2
    const piso = Math.max(...externo.map(([longitude, latitude]) => modelo.amostrar(longitude, latitude)))
    malha.position.y = piso + 1.5
    if (id) malha.userData.talhaoId = id
    cena.add(malha)
    volumes.push(malha)

    const pontos = externo.map(([longitude, latitude]) => {
      const ponto = modelo.projetar(longitude, latitude)
      return new THREE.Vector3(ponto.x, piso + espessura + 2, -ponto.norte)
    })
    const primeiro = pontos[0]
    if (primeiro) pontos.push(primeiro.clone())
    cena.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pontos), new THREE.LineBasicMaterial({ color: cor })))

    const externoPlano = externo.map(([longitude, latitude]) => modelo.projetar(longitude, latitude))
    const furos = aneis.slice(1).map((anel) => anel.map(([longitude, latitude]) => modelo.projetar(longitude, latitude)))
    if (vagas > 0) {
      const plantio = semearTalhao(
        cena,
        externoPlano,
        furos,
        feature.properties.tipoCultura,
        piso + espessura + 0.4,
        Math.min(560, vagas),
      )
      if (plantio) {
        vagas -= plantio.malha.count
        plantios.push(plantio)
      }
    }

    if (features.length <= 24 && feature.properties.nome) {
      const centro = centroDoAnel(externo)
      const ponto = modelo.projetar(centro[0], centro[1])
      const letreiro = rotulo(feature.properties.nome)
      letreiro.position.set(ponto.x, piso + espessura + alcance * 0.04, -ponto.norte)
      letreiro.scale.set(alcance * 0.07, alcance * 0.018, 1)
      cena.add(letreiro)
    }
    } catch (erro) {
      console.error('Talhão fora do terreno 3D', feature.properties.nome, erro)
    }
  }

  return { volumes, plantios }
}

function featuresDasFazendas(fazendas: FazendaNaMaquete[]): PlotFeature[] {
  return fazendas.flatMap((fazenda) => {
    const anel = anelDaFazenda(fazenda)
    const pontos = anel.length >= 3
      ? anel
      : fazenda.latitude != null && fazenda.longitude != null
        ? [[fazenda.longitude, fazenda.latitude] as [number, number]]
        : []
    const primeiro = pontos[0]
    if (!primeiro) return []
    const fechado = pontos.length >= 3 ? [...pontos, pontos[0]!] : [primeiro, primeiro, primeiro]
    const feature: PlotFeature = {
      type: 'Feature',
      properties: { nomeFazenda: fazenda.nome, nome: fazenda.nome, tipoCultura: '', areaHectares: 0 },
      geometry: { type: 'Polygon', coordinates: [fechado] },
    }
    return [feature]
  })
}

function anelDaFazenda(fazenda: FazendaNaMaquete): Array<[number, number]> {
  const bruto = (fazenda.contorno ?? []).flatMap((ponto) => {
    if (!Number.isFinite(ponto.longitude) || !Number.isFinite(ponto.latitude)) return []
    return [[ponto.longitude, ponto.latitude] as [number, number]]
  })
  return anelAberto(bruto)
}

function adicionarFazendas(
  cena: THREE.Scene,
  modelo: ModeloMaquete,
  fazendas: FazendaNaMaquete[],
  copas: Copa[],
): { volumes: THREE.Object3D[]; plantios: [] } {
  const volumes: THREE.Object3D[] = []
  for (const fazenda of fazendas) {
    try {
      const anel = anelDaFazenda(fazenda)
      const pino = fazenda.latitude != null && fazenda.longitude != null
        ? [fazenda.longitude, fazenda.latitude] as [number, number]
        : null
      const peca = montarMaqueteDaFazenda(cena, modelo, {
        id: fazenda.id,
        nome: fazenda.nome,
        cor: fazenda.cor,
        anel: anel.length >= 3 ? anel : null,
        pino,
      })
      volumes.push(...peca.volumes)
      copas.push(...peca.copas)
    } catch (erro) {
      console.error('Fazenda fora do terreno 3D', fazenda.nome, erro)
    }
  }
  return { volumes, plantios: [] }
}

function anelAberto(anel: PlotFeature['geometry']['coordinates'][number]): Array<[number, number]> {
  const pontos = anel.flatMap((posicao) => {
    const longitude = posicao[0]
    const latitude = posicao[1]
    if (longitude == null || latitude == null || !Number.isFinite(longitude) || !Number.isFinite(latitude)) return []
    return [[longitude, latitude] as [number, number]]
  })
  const primeiro = pontos[0]
  const ultimo = pontos[pontos.length - 1]
  if (primeiro && ultimo && primeiro[0] === ultimo[0] && primeiro[1] === ultimo[1]) pontos.pop()
  return pontos
}

function centroDoAnel(anel: Array<[number, number]>): [number, number] {
  const soma = anel.reduce((total, ponto) => [total[0] + ponto[0], total[1] + ponto[1]] as [number, number], [0, 0] as [number, number])
  return [soma[0] / anel.length, soma[1] / anel.length]
}

function rotulo(texto: string, cor = '#1a2216'): THREE.Sprite {
  const tela = document.createElement('canvas')
  tela.width = 512
  tela.height = 128
  const contexto = tela.getContext('2d')
  if (contexto) {
    contexto.fillStyle = '#f6f8f3'
    contexto.fillRect(8, 28, 496, 72)
    contexto.strokeStyle = cor
    contexto.lineWidth = 4
    contexto.strokeRect(8, 28, 496, 72)
    contexto.fillStyle = '#1a2216'
    contexto.font = '600 42px Inter, sans-serif'
    contexto.textAlign = 'center'
    contexto.textBaseline = 'middle'
    contexto.fillText(texto, 256, 64, 460)
  }
  const textura = new THREE.CanvasTexture(tela)
  textura.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura, transparent: true, depthTest: false }))
  return sprite
}

function texturaDe(imagem: HTMLCanvasElement | null, renderer: THREE.WebGLRenderer): THREE.Texture | null {
  if (!imagem) return null
  const textura = new THREE.Texture(imagem)
  textura.colorSpace = THREE.SRGBColorSpace
  textura.anisotropy = renderer.capabilities.getMaxAnisotropy()
  textura.needsUpdate = true
  return textura
}

function descartar(cena: THREE.Scene) {
  const materiais = new Set<THREE.Material>()
  cena.traverse((objeto) => {
    const malha = objeto as THREE.Mesh
    if (!objeto.userData.geometriaCompartilhada) malha.geometry?.dispose()
    const material = malha.material
    if (Array.isArray(material)) material.forEach((item) => materiais.add(item))
    else if (material) materiais.add(material)
  })
  materiais.forEach(descartarMaterial)
}

function descartarMaterial(material: THREE.Material) {
  if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose()
  material.dispose()
}

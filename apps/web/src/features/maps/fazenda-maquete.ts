import * as THREE from 'three'
import type { ModeloMaquete } from '@/features/maps/maquette.ts'

export type Copa = {
  malha: THREE.Object3D
  fase: number
}

type Anel = Array<[number, number]>

type Ponto = {
  x: number
  y: number
  z: number
}

/** Inclina só a copa, poucos graus, para a árvore não parecer um brinquedo parado. */
export function balancarCopas(copas: Copa[], decorridoMs: number) {
  for (const copa of copas) {
    copa.malha.rotation.z = Math.sin(decorridoMs * 0.0011 + copa.fase) * 0.035
  }
}

export function montarMaqueteDaFazenda(
  cena: THREE.Scene,
  modelo: ModeloMaquete,
  fazenda: { id: string; nome: string; cor: string; anel: Anel | null; pino: [number, number] | null },
): { volumes: THREE.Object3D[]; copas: Copa[] } {
  const anel = fazenda.anel && fazenda.anel.length >= 3 ? fazenda.anel : fazenda.pino ? anelEmVolta(fazenda.pino) : null
  if (!anel) return { volumes: [], copas: [] }

  const mundo = anel.map((ponto) => projetar(modelo, ponto))
  const sede = sedeDoAnel(anel)
  const lugar = projetar(modelo, sede)
  const caixa = extensao(mundo)
  const alcance = Math.max(modelo.largura, modelo.profundidade, 80)
  const tamanhoReal = Math.max(Math.min(caixa.largura, caixa.profundidade), 1)
  // No quadro com todas as fazendas, a sede precisa ocupar um pedaço claro. Se o contorno real já é grande, ela cabe dentro dele.
  const diametro = Math.max(tamanhoReal * 0.92, alcance * 0.16)
  const escala = diametro / 1.64
  const contornoLegivel = tamanhoReal >= diametro * 0.72
  const piso = pisoDaSede(modelo, sede, Math.max(escala * 0.35, 40))

  const grupo = new THREE.Group()
  grupo.position.set(lugar.x, piso, lugar.z)
  grupo.scale.setScalar(escala)
  cena.add(grupo)

  const cor = new THREE.Color(fazenda.cor)
  const copas: Copa[] = []
  construirSede(grupo, cor, copas)
  if (!contornoLegivel) curral(grupo, cor)
  const volumes: THREE.Object3D[] = []
  grupo.traverse((objeto) => {
    if (objeto instanceof THREE.Mesh) {
      objeto.userData.fazendaId = fazenda.id
      volumes.push(objeto)
    }
  })

  if (contornoLegivel) {
    for (const malha of cerca(mundo, escala, cor)) {
      malha.userData.fazendaId = fazenda.id
      cena.add(malha)
      volumes.push(malha)
    }
  }

  if (fazenda.nome) {
    const placa = letreiro(fazenda.nome, fazenda.cor)
    placa.position.set(lugar.x, piso + escala * 0.58, lugar.z)
    placa.scale.set(escala * 0.9, escala * 0.22, 1)
    placa.userData.fazendaId = fazenda.id
    cena.add(placa)
    volumes.push(placa)
  }

  return { volumes, copas }
}

function construirSede(grupo: THREE.Group, cor: THREE.Color, copas: Copa[]) {
  const parede = materia(0xf4efe6, 0.88)
  const madeira = materia(0x6b5344, 0.9)
  const telhaCasa = materia(cor, 0.7)
  const telhaGalpao = materia(0x9a3e28, 0.74)
  const terra = materia(0xb08968, 0.96)
  const pasto = materia(0x6d8a58, 0.94)
  const sequeiro = materia(0xc4a35a, 0.94)
  const metal = materia(0x8a9298, 0.42, 0.28)
  const folhaAlta = materia(0x2f6b45, 0.84)
  const folhaBaixa = materia(0x3e7d4e, 0.86)

  grupo.add(disco(0.74, pasto, 0.004))
  grupo.add(disco(0.46, terra, 0.008))
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.028, 8, 36), materia(cor, 0.62))
  aro.rotation.x = Math.PI / 2
  aro.position.y = 0.02
  grupo.add(aro)
  const sombra = new THREE.Mesh(
    new THREE.CircleGeometry(0.86, 28),
    new THREE.MeshBasicMaterial({ color: 0x0f291e, transparent: true, opacity: 0.16, depthWrite: false }),
  )
  sombra.rotation.x = -Math.PI / 2
  sombra.position.y = 0.002
  grupo.add(sombra)

  grupo.add(bloco(0.7, 0.03, 0.22, pasto, 0.02, 0, -0.5))
  grupo.add(bloco(0.62, 0.025, 0.16, sequeiro, 0.06, 0, -0.7))
  grupo.add(bloco(0.1, 0.018, 0.4, terra, -0.16, 0, 0.34))

  const casaX = -0.16
  const casaZ = 0.04
  grupo.add(bloco(0.36, 0.18, 0.26, parede, casaX, 0, casaZ))
  const telhadoCasa = telhado(0.42, 0.32, 0.12, telhaCasa)
  telhadoCasa.position.set(casaX, 0.18, casaZ)
  grupo.add(telhadoCasa)
  grupo.add(bloco(0.04, 0.08, 0.04, madeira, casaX + 0.1, 0.2, casaZ - 0.06))
  grupo.add(bloco(0.16, 0.012, 0.1, telhaCasa, casaX, 0.16, casaZ + 0.16))
  grupo.add(bloco(0.012, 0.1, 0.012, madeira, casaX - 0.06, 0, casaZ + 0.16))
  grupo.add(bloco(0.012, 0.1, 0.012, madeira, casaX + 0.06, 0, casaZ + 0.16))
  grupo.add(janela(casaX - 0.08, 0.1, casaZ + 0.142))
  grupo.add(janela(casaX + 0.08, 0.1, casaZ + 0.142))
  grupo.add(bloco(0.06, 0.1, 0.02, materia(0x5c3a2a, 0.8), casaX, 0, casaZ + 0.142))

  const galpaoX = 0.26
  const galpaoZ = 0.12
  grupo.add(bloco(0.44, 0.15, 0.28, madeira, galpaoX, 0, galpaoZ))
  const telhadoGalpao = telhado(0.5, 0.34, 0.1, telhaGalpao)
  telhadoGalpao.position.set(galpaoX, 0.15, galpaoZ)
  grupo.add(telhadoGalpao)
  grupo.add(bloco(0.16, 0.11, 0.02, materia(0x4a3428, 0.82), galpaoX, 0, galpaoZ + 0.155))

  const siloX = 0.32
  const siloZ = -0.24
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.078, 0.3, 16), materia(0xe4ddd2, 0.5, 0.12))
  silo.position.set(siloX, 0.15, siloZ)
  grupo.add(silo)
  const tampa = new THREE.Mesh(new THREE.ConeGeometry(0.084, 0.07, 14), materia(0xc8c2b8, 0.48, 0.14))
  tampa.position.set(siloX, 0.335, siloZ)
  grupo.add(tampa)
  const faixa = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.028, 16), materia(cor, 0.62))
  faixa.position.set(siloX, 0.2, siloZ)
  grupo.add(faixa)

  const caixaX = -0.38
  const caixaZ = -0.18
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    grupo.add(bloco(0.014, 0.16, 0.014, metal, caixaX + sx * 0.05, 0, caixaZ + sz * 0.04))
  }
  grupo.add(bloco(0.14, 0.07, 0.1, materia(0xd5dde0, 0.38, 0.22), caixaX, 0.16, caixaZ))
  grupo.add(bloco(0.15, 0.02, 0.11, materia(cor, 0.6), caixaX, 0.23, caixaZ))

  for (const [sx, sz] of [[-0.08, 0.7], [0.08, 0.7]] as const) {
    grupo.add(bloco(0.02, 0.1, 0.02, madeira, sx, 0, sz))
  }
  grupo.add(bloco(0.18, 0.016, 0.02, madeira, 0, 0.072, 0.7))

  const arvores: Array<[number, number, boolean, number]> = [
    [-0.55, 0.2, true, 0.4],
    [-0.42, -0.48, false, 1.7],
    [0.08, -0.62, true, 2.4],
    [0.58, -0.2, false, 3.1],
    [0.52, 0.42, true, 4.2],
    [-0.2, 0.55, false, 5.1],
  ]
  for (const [x, z, alta, fase] of arvores) {
    const tronco = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.02, 0.1, 6),
      materia(0x5c4636, 0.92),
    )
    tronco.position.set(x, 0.05, z)
    grupo.add(tronco)
    const pivo = new THREE.Group()
    pivo.position.set(x, 0.1, z)
    const copa = alta
      ? new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 7), folhaAlta)
      : new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), folhaBaixa)
    copa.position.y = alta ? 0.07 : 0.045
    pivo.add(copa)
    grupo.add(pivo)
    copas.push({ malha: pivo, fase })
  }
}

/** Cerca em volta da sede quando o contorno real ficaria pequeno demais no quadro. */
function curral(grupo: THREE.Group, cor: THREE.Color) {
  const madeira = materia(0x6b5344, 0.9)
  const claro = materia(0xefe8dc, 0.84)
  const topo = materia(cor, 0.7)
  const quantidade = 16
  const raio = 0.9
  for (let indice = 0; indice < quantidade; indice += 1) {
    const angulo = (indice / quantidade) * Math.PI * 2
    const x = Math.cos(angulo) * raio
    const z = Math.sin(angulo) * raio
    grupo.add(bloco(0.028, 0.16, 0.028, madeira, x, 0, z))
    const seguinte = ((indice + 1) / quantidade) * Math.PI * 2
    const x2 = Math.cos(seguinte) * raio
    const z2 = Math.sin(seguinte) * raio
    grupo.add(trilho(x, z, x2, z2, 0.07, 0.012, claro))
    grupo.add(trilho(x, z, x2, z2, 0.13, 0.016, topo))
  }
}

function trilho(
  x: number,
  z: number,
  x2: number,
  z2: number,
  altura: number,
  espessura: number,
  material: THREE.Material,
): THREE.Mesh {
  const comprimento = Math.max(Math.hypot(x2 - x, z2 - z), 0.01)
  const malha = new THREE.Mesh(new THREE.BoxGeometry(comprimento, espessura, espessura * 0.7), material)
  malha.position.set((x + x2) / 2, altura, (z + z2) / 2)
  malha.rotation.y = -Math.atan2(z2 - z, x2 - x)
  return malha
}

function cerca(pontos: Ponto[], escala: number, cor: THREE.Color): THREE.InstancedMesh[] {
  const amostras = reduzir(pontos, 48)
  const quantidade = amostras.length
  if (quantidade < 3) return []
  const altura = escala * 0.14
  const grossura = Math.max(escala * 0.012, 0.8)
  const postes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), materia(0x6b5344, 0.9), quantidade)
  const trilhos = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), materia(0xefe8dc, 0.84), quantidade)
  const cume = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), materia(cor, 0.7), quantidade)
  const dummy = new THREE.Object3D()

  for (let indice = 0; indice < quantidade; indice += 1) {
    const ponto = amostras[indice]!
    dummy.position.set(ponto.x, ponto.y + altura / 2, ponto.z)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(grossura, altura, grossura)
    dummy.updateMatrix()
    postes.setMatrixAt(indice, dummy.matrix)

    const proximo = amostras[(indice + 1) % quantidade]!
    const dx = proximo.x - ponto.x
    const dz = proximo.z - ponto.z
    const comp = Math.max(Math.hypot(dx, dz), 0.01)
    const angulo = -Math.atan2(dz, dx)
    const meioX = (ponto.x + proximo.x) / 2
    const meioZ = (ponto.z + proximo.z) / 2
    const meioY = (ponto.y + proximo.y) / 2
    apoiar(dummy, trilhos, indice, meioX, meioY + altura * 0.42, meioZ, angulo, comp, grossura * 0.4, grossura * 0.65)
    apoiar(dummy, cume, indice, meioX, meioY + altura * 0.86, meioZ, angulo, comp, grossura * 0.5, grossura * 0.8)
  }

  postes.instanceMatrix.needsUpdate = true
  trilhos.instanceMatrix.needsUpdate = true
  cume.instanceMatrix.needsUpdate = true
  return [postes, trilhos, cume]
}

function apoiar(
  dummy: THREE.Object3D,
  malha: THREE.InstancedMesh,
  indice: number,
  x: number,
  y: number,
  z: number,
  angulo: number,
  comprimento: number,
  altura: number,
  profundidade: number,
) {
  dummy.position.set(x, y, z)
  dummy.rotation.set(0, angulo, 0)
  dummy.scale.set(comprimento, altura, profundidade)
  dummy.updateMatrix()
  malha.setMatrixAt(indice, dummy.matrix)
}

function bloco(
  largura: number,
  altura: number,
  profundidade: number,
  material: THREE.Material,
  x: number,
  base: number,
  z: number,
): THREE.Mesh {
  const malha = new THREE.Mesh(new THREE.BoxGeometry(largura, altura, profundidade), material)
  malha.position.set(x, base + altura / 2, z)
  return malha
}

function disco(raio: number, material: THREE.Material, y: number): THREE.Mesh {
  const malha = new THREE.Mesh(new THREE.CircleGeometry(raio, 28), material)
  malha.rotation.x = -Math.PI / 2
  malha.position.y = y
  return malha
}

function telhado(largura: number, profundidade: number, altura: number, material: THREE.Material): THREE.Mesh {
  const perfil = new THREE.Shape()
  perfil.moveTo(-largura / 2, 0)
  perfil.lineTo(0, altura)
  perfil.lineTo(largura / 2, 0)
  perfil.closePath()
  const geometria = new THREE.ExtrudeGeometry(perfil, { depth: profundidade, bevelEnabled: false })
  geometria.translate(0, 0, -profundidade / 2)
  return new THREE.Mesh(geometria, material)
}

function janela(x: number, y: number, z: number): THREE.Mesh {
  const malha = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.045, 0.012),
    materia(0xffe0b8, 0.35, 0, 0xffb35a, 0.4),
  )
  malha.position.set(x, y, z)
  return malha
}

function materia(
  cor: THREE.ColorRepresentation,
  rugosidade: number,
  metal = 0,
  emissivo?: THREE.ColorRepresentation,
  intensidade = 0,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: cor,
    roughness: rugosidade,
    metalness: metal,
    emissive: emissivo ?? 0x000000,
    emissiveIntensity: intensidade,
  })
}

function letreiro(texto: string, cor: string): THREE.Sprite {
  const tela = document.createElement('canvas')
  tela.width = 512
  tela.height = 128
  const contexto = tela.getContext('2d')
  if (contexto) {
    contexto.fillStyle = '#f6f8f3'
    contexto.fillRect(8, 36, 496, 78)
    contexto.fillStyle = cor
    contexto.fillRect(8, 36, 496, 10)
    contexto.fillStyle = '#1a2216'
    contexto.font = '600 42px Inter, sans-serif'
    contexto.textAlign = 'center'
    contexto.textBaseline = 'middle'
    contexto.fillText(texto, 256, 82, 460)
  }
  const textura = new THREE.CanvasTexture(tela)
  textura.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura, transparent: true, depthTest: false }))
  sprite.center.set(0.5, 0)
  return sprite
}

function projetar(modelo: ModeloMaquete, ponto: [number, number]): Ponto {
  const plano = modelo.projetar(ponto[0], ponto[1])
  return { x: plano.x, y: modelo.amostrar(ponto[0], ponto[1]), z: -plano.norte }
}

function extensao(pontos: Ponto[]) {
  let oeste = Number.POSITIVE_INFINITY
  let leste = Number.NEGATIVE_INFINITY
  let sul = Number.POSITIVE_INFINITY
  let norte = Number.NEGATIVE_INFINITY
  for (const ponto of pontos) {
    oeste = Math.min(oeste, ponto.x)
    leste = Math.max(leste, ponto.x)
    sul = Math.min(sul, ponto.z)
    norte = Math.max(norte, ponto.z)
  }
  return { largura: Math.max(leste - oeste, 1), profundidade: Math.max(norte - sul, 1) }
}

function pisoDaSede(modelo: ModeloMaquete, sede: [number, number], raioMetros: number) {
  const latitude = sede[1]
  const longitude = sede[0]
  const dLat = raioMetros / 110_540
  const cos = Math.cos((latitude * Math.PI) / 180)
  const dLng = raioMetros / (111_320 * (Math.abs(cos) < 0.2 ? 0.2 : cos))
  const amostras: Array<[number, number]> = [
    [longitude, latitude],
    [longitude + dLng, latitude],
    [longitude - dLng, latitude],
    [longitude, latitude + dLat],
    [longitude, latitude - dLat],
  ]
  return Math.max(...amostras.map((ponto) => modelo.amostrar(ponto[0], ponto[1])))
}

function sedeDoAnel(anel: Anel): [number, number] {
  const centro = anel.reduce(
    (total, ponto) => [total[0] + ponto[0], total[1] + ponto[1]] as [number, number],
    [0, 0] as [number, number],
  )
  const sede: [number, number] = [centro[0] / anel.length, centro[1] / anel.length]
  if (contem(anel, sede)) return sede
  return anel.reduce((melhor, ponto) => {
    const distancia = (ponto[0] - sede[0]) ** 2 + (ponto[1] - sede[1]) ** 2
    return distancia < melhor.distancia ? { ponto, distancia } : melhor
  }, { ponto: anel[0]!, distancia: Number.POSITIVE_INFINITY }).ponto
}

function contem(anel: Anel, ponto: [number, number]) {
  let interno = false
  for (let indice = 0, anterior = anel.length - 1; indice < anel.length; anterior = indice, indice += 1) {
    const atual = anel[indice]!
    const previo = anel[anterior]!
    const cruza = (atual[1] > ponto[1]) !== (previo[1] > ponto[1])
      && ponto[0] < ((previo[0] - atual[0]) * (ponto[1] - atual[1])) / (previo[1] - atual[1]) + atual[0]
    if (cruza) interno = !interno
  }
  return interno
}

function reduzir(pontos: Ponto[], alvo: number) {
  if (pontos.length <= alvo) return pontos
  const saida: Ponto[] = []
  const passo = pontos.length / alvo
  for (let indice = 0; indice < alvo; indice += 1) saida.push(pontos[Math.floor(indice * passo)]!)
  return saida
}

/** Anel curto só para a fazenda que tem ponto e ainda não tem contorno desenhado. */
function anelEmVolta(pino: [number, number]): Anel {
  const raio = 0.0012
  return Array.from({ length: 10 }, (_, indice) => {
    const angulo = (indice / 10) * Math.PI * 2
    return [pino[0] + Math.cos(angulo) * raio, pino[1] + Math.sin(angulo) * raio * 1.15] as [number, number]
  })
}

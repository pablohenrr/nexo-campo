import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Culturas que viram lavoura no terreno. Pasto entra como capim; criação animal fica de fora. */
export type TipoPlantio =
  | 'soja'
  | 'milho'
  | 'trigo'
  | 'cana'
  | 'cafe'
  | 'citros'
  | 'uva'
  | 'pomar'
  | 'horta'
  | 'algodao'
  | 'pasto'
  | 'floresta'
  | 'muda'

export type PontoPlano = { x: number; norte: number }

export type Fileira = {
  pontos: PontoPlano[]
  rumo: number
}

export type PlantioAnimado = {
  malha: THREE.InstancedMesh
  base: Float32Array
  tipo: TipoPlantio
}

export type Estagio = {
  altura: number
  corpo: number
  seca: number
}

const CICLO_MS = 16000
const PLANTA_NOVA = 0.22

const espacamento: Record<TipoPlantio, { lado: number; longo: number; porte: number }> = {
  soja: { lado: 1.45, longo: 0.62, porte: 1.05 },
  milho: { lado: 1.55, longo: 0.58, porte: 1.7 },
  trigo: { lado: 1.2, longo: 0.5, porte: 1.35 },
  cana: { lado: 1.4, longo: 0.52, porte: 1.6 },
  cafe: { lado: 2.2, longo: 1.8, porte: 1.2 },
  citros: { lado: 2.3, longo: 2, porte: 1.25 },
  uva: { lado: 1.6, longo: 0.8, porte: 1.1 },
  pomar: { lado: 2.4, longo: 2.1, porte: 1.3 },
  horta: { lado: 1.3, longo: 1.05, porte: 0.7 },
  algodao: { lado: 1.5, longo: 1.1, porte: 1 },
  pasto: { lado: 1.05, longo: 1.05, porte: 0.55 },
  floresta: { lado: 2.1, longo: 1.9, porte: 1.8 },
  muda: { lado: 1.35, longo: 1.1, porte: 0.9 },
}

const fileiraAlinhada = new Set<TipoPlantio>(['milho', 'soja', 'trigo', 'cana', 'uva'])

const modelos = new Map<TipoPlantio, THREE.BufferGeometry>()
const dummy = new THREE.Object3D()
const tinta = new THREE.Color()
const matrizPeca = new THREE.Matrix4()
const posicaoPeca = new THREE.Vector3()
const quatPeca = new THREE.Quaternion()
const escalaPeca = new THREE.Vector3()

const regras: Array<[RegExp, TipoPlantio | null]> = [
  [/\b(trigo|arroz|sorgo|aveia|cevada)/, 'trigo'],
  [/\b(gado|boi|bois|vaca|bovin|pecu[aá]ria|nelore|corte|leite|leiteir|frango|galinha|aves?|ovos?|granja|peixe|til[aá]pia|piscicult|tanque)/, null],
  [/\b(pasto|pastagem)/, 'pasto'],
  [/\bcana/, 'cana'],
  [/\b(soja|feij[aã]o|amendoim|gr[aã]o)/, 'soja'],
  [/\bmil+ho/, 'milho'],
  [/\bcaf[eé]/, 'cafe'],
  [/\b(laranja|lim[aã]o|citr|tangerina)/, 'citros'],
  [/\b(uva|vinh)/, 'uva'],
  [/\b(ma[cç][aã]|fruta|pomar|manga|banana|goiaba)/, 'pomar'],
  [/\b(cenoura|horta|hortali|mandioca|batata|legume)/, 'horta'],
  [/\balgod[aã]o/, 'algodao'],
  [/\b(eucalipto|pinus|madeira|floresta|mata|reflorest)/, 'floresta'],
]

export function tipoDePlantio(cultura: string | null | undefined): TipoPlantio | null {
  const texto = (cultura ?? '').trim().toLocaleLowerCase('pt-BR')
  if (!texto || texto === 'sem cultura') return null
  const regra = regras.find(([padrao]) => padrao.test(texto))
  if (!regra) return 'muda'
  return regra[1]
}

/** Plantio, crescimento, maturação seca e volta ao pé novo. A altura nunca parte do zero. */
export function estagio(fase: number): Estagio {
  const t = ((fase % 1) + 1) % 1
  if (t < 0.58) {
    const suave = 1 - (1 - t / 0.58) ** 3
    return { altura: PLANTA_NOVA + (1 - PLANTA_NOVA) * suave, corpo: 0.55 + 0.45 * suave, seca: 0 }
  }
  if (t < 0.74) return { altura: 1, corpo: 1, seca: 0 }
  if (t < 0.86) {
    const u = (t - 0.74) / 0.12
    return { altura: 1, corpo: 1, seca: u * u }
  }
  const u = (t - 0.86) / 0.14
  const suave = u < 0.5 ? 2 * u * u : 1 - ((-2 * u + 2) ** 2) / 2
  return {
    altura: 1 + (PLANTA_NOVA - 1) * suave,
    corpo: 1 + (0.55 - 1) * suave,
    seca: 1 - suave,
  }
}

export function fatorCrescimento(fase: number): number {
  return estagio(fase).altura
}

export function fileiras(
  externo: PontoPlano[],
  furos: PontoPlano[][],
  tipo: TipoPlantio,
  limite: number,
): Fileira & { porte: number } {
  const vazio = { pontos: [], rumo: 0, porte: 1 }
  if (externo.length < 3 || limite <= 0) return vazio
  const eixo = maiorAresta(externo)
  const { largura, profundidade } = medidas(externo)
  const alvo = Math.max(Math.min(limite, 640), 1)
  const celula = Math.sqrt(Math.max(largura * profundidade, 1) / alvo)
  const espaco = espacamento[tipo]
  const pontosCheios = grade(externo, furos, eixo, Math.max(celula * espaco.lado, 0.35), Math.max(celula * espaco.longo, 0.28))
  const pontos = pontosCheios.length > limite
    ? Array.from({ length: limite }, (_, indice) => pontosCheios[Math.floor(indice * (pontosCheios.length / limite))]!)
    : pontosCheios
  const passoLongo = Math.max(celula * espaco.longo, 0.28)
  return {
    pontos,
    rumo: Math.atan2(eixo.aoLongo.x, eixo.aoLongo.norte),
    porte: passoLongo * espaco.porte,
  }
}

export function semearTalhao(
  cena: THREE.Scene,
  externo: PontoPlano[],
  furos: PontoPlano[][],
  cultura: string | null | undefined,
  y: number,
  limite: number,
): PlantioAnimado | null {
  const tipo = tipoDePlantio(cultura)
  if (!tipo) return null
  const { pontos, rumo, porte } = fileiras(externo, furos, tipo, limite)
  if (pontos.length === 0) return null

  const alinhado = fileiraAlinhada.has(tipo)
  const base = new Float32Array(pontos.length * 5)
  pontos.forEach((ponto, indice) => {
    const variacao = 0.94 + ruido(indice) * 0.12
    const giro = alinhado ? (ruido(indice + 3) - 0.5) * 0.1 : ruido(indice + 3) * Math.PI * 2
    const o = indice * 5
    base[o] = ponto.x
    base[o + 1] = y
    base[o + 2] = -ponto.norte
    base[o + 3] = rumo + giro
    base[o + 4] = porte * variacao
  })

  const malha = new THREE.InstancedMesh(geometriaDe(tipo), materialDoPlantio(), pontos.length)
  malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  malha.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(pontos.length * 3).fill(1), 3)
  malha.frustumCulled = false
  malha.userData.geometriaCompartilhada = true
  cena.add(malha)
  const plantio = { malha, base, tipo }
  aplicar(plantio, 0, false)
  return plantio
}

export function avancarPlantio(plantios: PlantioAnimado[], decorridoMs: number, reduzir: boolean) {
  for (const plantio of plantios) aplicar(plantio, decorridoMs, reduzir)
}

function aplicar(plantio: PlantioAnimado, decorridoMs: number, reduzir: boolean) {
  const { malha, base, tipo } = plantio
  const quantidade = malha.count
  const pesoSeca = tipo === 'milho' || tipo === 'trigo' || tipo === 'cana' ? 1 : tipo === 'soja' ? 0.4 : 0.12
  for (let indice = 0; indice < quantidade; indice += 1) {
    const o = indice * 5
    const fase = reduzir ? 0.66 : (decorridoMs / CICLO_MS + (indice % 17) * 0.012) % 1
    const momento = reduzir ? { altura: 1, corpo: 1, seca: 0 } : estagio(fase)
    const porte = base[o + 4] ?? 1
    const x = base[o] ?? 0
    const brisa = reduzir ? 0 : Math.sin(decorridoMs * 0.00115 + x * 0.07) * 0.04 * momento.altura
    dummy.position.set(x, base[o + 1] ?? 0, base[o + 2] ?? 0)
    dummy.rotation.set(brisa, base[o + 3] ?? 0, brisa * 0.35)
    dummy.scale.set(porte * momento.corpo, porte * momento.altura, porte * momento.corpo)
    dummy.updateMatrix()
    malha.setMatrixAt(indice, dummy.matrix)
    const seca = momento.seca * pesoSeca
    tinta.setRGB(1, 1 - seca * 0.32, 1 - seca * 0.68)
    malha.setColorAt(indice, tinta)
  }
  malha.instanceMatrix.needsUpdate = true
  if (malha.instanceColor) malha.instanceColor.needsUpdate = true
}

function geometriaDe(tipo: TipoPlantio): THREE.BufferGeometry {
  const pronta = modelos.get(tipo)
  if (pronta) return pronta
  const montada = montar(tipo)
  montada.computeBoundingSphere()
  modelos.set(tipo, montada)
  return montada
}

function materialDoPlantio(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 })
}

function montar(tipo: TipoPlantio): THREE.BufferGeometry {
  const partes: THREE.BufferGeometry[] = []
  if (tipo === 'milho') {
    partes.push(peca(cilindro(), [0, 0.42, 0], [0, 0, 0], [0.045, 0.84, 0.045], '#3e6b32'))
    partes.push(peca(cone(), [0, 0.96, 0], [0, 0, 0], [0.07, 0.22, 0.07], '#e6c56a'))
    partes.push(peca(cilindro(), [0.1, 0.46, 0.02], [0.2, 0, 1.15], [0.04, 0.18, 0.04], '#d4b15c'))
    folhas(partes, 0.34, 0.72, '#4c8f3c', 5)
  } else if (tipo === 'soja') {
    partes.push(peca(ico(), [0, 0.28, 0], [0, 0.2, 0], [0.34, 0.22, 0.3], '#2f7a45'))
    partes.push(peca(ico(), [0.18, 0.32, 0.08], [0.2, 0.6, 0.1], [0.22, 0.16, 0.2], '#3f9a4e'))
    partes.push(peca(ico(), [-0.16, 0.26, -0.06], [0.1, 0.3, -0.2], [0.2, 0.15, 0.18], '#256b3a'))
    partes.push(peca(ico(), [0.05, 0.42, -0.1], [0, 0.8, 0], [0.16, 0.12, 0.15], '#5aaa55'))
    partes.push(peca(ico(), [0.12, 0.16, 0.12], [0, 0, 0.4], [0.06, 0.04, 0.04], '#c6b25a'))
    partes.push(peca(ico(), [-0.1, 0.15, -0.02], [0.3, 0, -0.4], [0.05, 0.035, 0.035], '#b7a24e'))
  } else if (tipo === 'trigo') {
    for (let haste = 0; haste < 4; haste += 1) {
      const x = (haste - 1.5) * 0.06
      partes.push(peca(cilindro(), [x, 0.34, 0], [0, 0, 0.08 * (haste - 1.5)], [0.012, 0.68, 0.012], '#c6a15a'))
      partes.push(peca(cone(), [x, 0.74, 0], [0, haste, 0], [0.035, 0.14, 0.035], '#e2c36a'))
    }
  } else if (tipo === 'cana') {
    partes.push(peca(cilindro(), [0, 0.48, 0], [0, 0, 0.08], [0.035, 0.96, 0.035], '#8aaa42'))
    partes.push(peca(cilindro(), [0, 0.32, 0], [0, 0, 0.08], [0.05, 0.03, 0.05], '#c9b56a'))
    partes.push(peca(cilindro(), [0, 0.62, 0], [0, 0, 0.08], [0.048, 0.03, 0.048], '#c9b56a'))
    folhas(partes, 0.7, 0.95, '#6e9a38', 4)
  } else if (tipo === 'cafe') {
    arvore(partes, 0.46, 0.22, '#1f5c38', '#a33b32')
  } else if (tipo === 'citros') {
    arvore(partes, 0.5, 0.26, '#3d8a45', '#e07a2f')
  } else if (tipo === 'pomar') {
    arvore(partes, 0.62, 0.3, '#2f7a40', '#c44848')
  } else if (tipo === 'uva') {
    partes.push(peca(cilindro(), [0, 0.16, 0], [0, 0, 0], [0.02, 0.32, 0.02], '#6b5344'))
    partes.push(peca(caixa(), [0, 0.34, 0], [0, 0, 0], [0.42, 0.03, 0.08], '#3d7a48'))
    partes.push(peca(ico(), [-0.12, 0.26, 0.04], [0, 0, 0], [0.06, 0.07, 0.06], '#6b3a78'))
    partes.push(peca(ico(), [0.08, 0.25, -0.02], [0, 0.4, 0], [0.055, 0.065, 0.055], '#7a4486'))
  } else if (tipo === 'horta') {
    partes.push(peca(ico(), [0, 0.1, 0], [0, 0.2, 0], [0.18, 0.07, 0.16], '#3f9a4a'))
    partes.push(peca(ico(), [0.1, 0.12, 0.06], [0.4, 0.6, 0.2], [0.1, 0.05, 0.09], '#67b85a'))
    partes.push(peca(ico(), [-0.08, 0.08, -0.04], [0.2, 0, -0.3], [0.08, 0.04, 0.07], '#2f7a3c'))
  } else if (tipo === 'algodao') {
    partes.push(peca(ico(), [0, 0.24, 0], [0, 0.3, 0], [0.16, 0.12, 0.15], '#3d8a48'))
    partes.push(peca(ico(), [0.1, 0.3, 0.04], [0, 0, 0], [0.06, 0.05, 0.06], '#f4f1ea'))
    partes.push(peca(ico(), [-0.08, 0.22, -0.04], [0.2, 0.5, 0], [0.05, 0.045, 0.05], '#f7f4ee'))
  } else if (tipo === 'pasto') {
    for (let folha = 0; folha < 5; folha += 1) {
      const angulo = folha * 1.2
      partes.push(peca(caixa(), [Math.sin(angulo) * 0.05, 0.12, Math.cos(angulo) * 0.05], [0.15, angulo, 0.4], [0.02, 0.24, 0.045], folha % 2 === 0 ? '#6a9a48' : '#87b15a'))
    }
  } else if (tipo === 'floresta') {
    partes.push(peca(cilindro(), [0, 0.42, 0], [0, 0, 0], [0.04, 0.84, 0.04], '#6b5344'))
    partes.push(peca(cone(), [0, 0.95, 0], [0, 0, 0], [0.16, 0.28, 0.16], '#2a5c40'))
    partes.push(peca(cone(), [0, 0.78, 0], [0, 0.6, 0], [0.2, 0.22, 0.2], '#34724c'))
  } else {
    partes.push(peca(cilindro(), [0, 0.1, 0], [0, 0, 0], [0.02, 0.2, 0.02], '#3e6b32'))
    partes.push(peca(ico(), [0, 0.28, 0], [0, 0.3, 0], [0.22, 0.16, 0.2], '#3d8a48'))
    partes.push(peca(ico(), [0.12, 0.3, 0.04], [0.2, 0.5, 0.1], [0.14, 0.1, 0.12], '#5aaa55'))
  }
  const unida = mergeGeometries(partes)
  partes.forEach((parte) => parte.dispose())
  if (!unida) throw new Error('Não foi possível montar a planta.')
  return unida
}

function arvore(partes: THREE.BufferGeometry[], altura: number, copa: number, verde: string, fruto: string) {
  partes.push(peca(cilindro(), [0, altura * 0.28, 0], [0, 0, 0], [0.035, altura * 0.56, 0.035], '#5c4030'))
  partes.push(peca(ico(), [0, altura * 0.62, 0], [0, 0.4, 0], [copa, copa * 0.85, copa], verde))
  partes.push(peca(ico(), [copa * 0.45, altura * 0.58, copa * 0.2], [0, 0, 0], [0.05, 0.05, 0.05], fruto))
  partes.push(peca(ico(), [-copa * 0.35, altura * 0.7, -copa * 0.15], [0, 0.8, 0], [0.045, 0.045, 0.045], fruto))
}

function folhas(partes: THREE.BufferGeometry[], y0: number, y1: number, cor: string, quantidade: number) {
  for (let indice = 0; indice < quantidade; indice += 1) {
    const lado = indice % 2 === 0 ? 1 : -1
    const y = y0 + ((y1 - y0) * indice) / quantidade
    partes.push(peca(caixa(), [lado * 0.28, y, 0], [0.35, indice * 0.4, lado * 0.7], [0.52, 0.018, 0.1], cor))
  }
}

function peca(
  origem: THREE.BufferGeometry,
  pos: [number, number, number],
  rot: [number, number, number],
  esc: [number, number, number],
  cor: string,
): THREE.BufferGeometry {
  const geo = origem.index ? origem.toNonIndexed() : origem
  if (geo !== origem) origem.dispose()
  posicaoPeca.set(pos[0], pos[1], pos[2])
  quatPeca.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]))
  escalaPeca.set(esc[0], esc[1], esc[2])
  matrizPeca.compose(posicaoPeca, quatPeca, escalaPeca)
  geo.applyMatrix4(matrizPeca)
  pintar(geo, cor)
  return geo
}

function pintar(geo: THREE.BufferGeometry, cor: string) {
  const quantidade = geo.getAttribute('position').count
  const cores = new Float32Array(quantidade * 3)
  const tinta = new THREE.Color(cor)
  for (let indice = 0; indice < quantidade; indice += 1) {
    cores[indice * 3] = tinta.r
    cores[indice * 3 + 1] = tinta.g
    cores[indice * 3 + 2] = tinta.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cores, 3))
}

function cilindro(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(1, 1, 1, 6)
}

function cone(): THREE.BufferGeometry {
  return new THREE.ConeGeometry(1, 1, 6)
}

function caixa(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(1, 1, 1)
}

function ico(): THREE.BufferGeometry {
  return new THREE.IcosahedronGeometry(1, 0)
}

function medidas(externo: PontoPlano[]): { largura: number; profundidade: number } {
  let minX = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let minN = Number.POSITIVE_INFINITY
  let maxN = Number.NEGATIVE_INFINITY
  for (const ponto of externo) {
    minX = Math.min(minX, ponto.x)
    maxX = Math.max(maxX, ponto.x)
    minN = Math.min(minN, ponto.norte)
    maxN = Math.max(maxN, ponto.norte)
  }
  return { largura: Math.max(maxX - minX, 1), profundidade: Math.max(maxN - minN, 1) }
}

type Eixo = { aoLongo: PontoPlano; deLado: PontoPlano; origem: PontoPlano }

function maiorAresta(anel: PontoPlano[]): Eixo {
  let melhor = 0
  let aoLongo = { x: 1, norte: 0 }
  for (let indice = 0; indice < anel.length; indice += 1) {
    const a = anel[indice]!
    const b = anel[(indice + 1) % anel.length]!
    const dx = b.x - a.x
    const dn = b.norte - a.norte
    const comprimento = Math.hypot(dx, dn)
    if (comprimento > melhor) {
      melhor = comprimento
      aoLongo = { x: dx / comprimento, norte: dn / comprimento }
    }
  }
  const origem = anel[0]!
  return {
    origem,
    aoLongo,
    deLado: { x: -aoLongo.norte, norte: aoLongo.x },
  }
}

function grade(
  externo: PontoPlano[],
  furos: PontoPlano[][],
  eixo: Eixo,
  passoLado: number,
  passoLongo: number,
): PontoPlano[] {
  let minU = Number.POSITIVE_INFINITY
  let maxU = Number.NEGATIVE_INFINITY
  let minV = Number.POSITIVE_INFINITY
  let maxV = Number.NEGATIVE_INFINITY
  for (const ponto of externo) {
    const { u, v } = projetar(ponto, eixo)
    minU = Math.min(minU, u)
    maxU = Math.max(maxU, u)
    minV = Math.min(minV, v)
    maxV = Math.max(maxV, v)
  }
  const pontos: PontoPlano[] = []
  let linhas = 0
  for (let v = minV + passoLado * 0.5; v < maxV; v += passoLado) {
    let coluna = 0
    linhas += 1
    if (linhas > 80) break
    for (let u = minU + passoLongo * 0.5; u < maxU; u += passoLongo) {
      const folga = (ruido(pontos.length + 1) - 0.5) * passoLongo * 0.12
      const ponto = soltar(eixo, u + folga, v)
      if (contem(ponto.x, ponto.norte, externo) && furos.every((furo) => !contem(ponto.x, ponto.norte, furo))) {
        pontos.push(ponto)
      }
      coluna += 1
      if (coluna > 400) break
    }
  }
  return pontos
}

function projetar(ponto: PontoPlano, eixo: Eixo): { u: number; v: number } {
  const dx = ponto.x - eixo.origem.x
  const dn = ponto.norte - eixo.origem.norte
  return {
    u: dx * eixo.aoLongo.x + dn * eixo.aoLongo.norte,
    v: dx * eixo.deLado.x + dn * eixo.deLado.norte,
  }
}

function soltar(eixo: Eixo, u: number, v: number): PontoPlano {
  return {
    x: eixo.origem.x + eixo.aoLongo.x * u + eixo.deLado.x * v,
    norte: eixo.origem.norte + eixo.aoLongo.norte * u + eixo.deLado.norte * v,
  }
}

function contem(x: number, norte: number, anel: PontoPlano[]): boolean {
  let dentro = false
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i, i += 1) {
    const a = anel[i]!
    const b = anel[j]!
    const cruza = (a.norte > norte) !== (b.norte > norte)
      && x < ((b.x - a.x) * (norte - a.norte)) / (b.norte - a.norte + 0) + a.x
    if (cruza) dentro = !dentro
  }
  return dentro
}

function ruido(indice: number): number {
  const valor = Math.sin(indice * 127.1) * 43758.5453
  return valor - Math.floor(valor)
}

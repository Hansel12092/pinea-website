import * as THREE from 'three'
import { normalFromHeight, pebble, roughFromHeight } from '../demo/texture'

/**
 * A procedural model of Uppdoo's Origami Clutch, built from the published
 * dimensions (22.5 x 15 x 4 cm) and product photos: a soft leather pouch whose
 * front is a lattice of stitched leather triangles, a plain back with a zipped
 * pocket, brass hardware and a removable strap. Units are metres; the bag
 * stands on y = 0, front facing +z.
 */
export const W = 0.225
export const H = 0.15
export const D = 0.04
const R = 0.016 // edge rounding
const PUFF = 0.006 // how much the panels bulge

// Proportions of the front, measured off the product photos (0 = top, 1 = bottom).
const BAND = 0.14 // top band, under the zip
const MID = 0.54 // seam between the two rows of triangles
const FOOT = 0.94 // bottom seam
const TOPS = [-0.01, 0.31, 0.63, 0.95] // triangle corners on the top and bottom seams
const MIDS = [0.15, 0.47, 0.79] // triangle corners on the middle seam

type Pt = [number, number]

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  return { c, ctx }
}

/** Mottled, hand-dyed leather: soft blotches plus a fine grain. */
function paintLeather(ctx: CanvasRenderingContext2D, w: number, h: number, base: number, rand: () => number, grain: number) {
  ctx.fillStyle = `rgb(${base},${base},${base})`
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < (w * h) / 1800; i++) {
    const x = rand() * w
    const y = rand() * h
    const r = 15 + rand() * 90
    const light = rand() > 0.5
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, light ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.035)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * grain
    d[i] += n
    d[i + 1] += n
    d[i + 2] += n
  }
  ctx.putImageData(img, 0, 0)
}

/** Shrink a convex polygon by d pixels on every side. */
function inset(poly: Pt[], d: number): Pt[] {
  const n = poly.length
  const cx = poly.reduce((s, p) => s + p[0], 0) / n
  const cy = poly.reduce((s, p) => s + p[1], 0) / n
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % n]
    let nx = -(b[1] - a[1])
    let ny = b[0] - a[0]
    const len = Math.hypot(nx, ny) || 1
    nx /= len
    ny /= len
    // Point the normal inward.
    if ((cx - a[0]) * nx + (cy - a[1]) * ny < 0) {
      nx = -nx
      ny = -ny
    }
    return { p: [a[0] + nx * d, a[1] + ny * d] as Pt, dir: [b[0] - a[0], b[1] - a[1]] as Pt }
  })
  return lines.map((l2, i) => {
    const l1 = lines[(i - 1 + n) % n]
    const den = l1.dir[0] * l2.dir[1] - l1.dir[1] * l2.dir[0]
    if (Math.abs(den) < 1e-9) return l2.p
    const t = ((l2.p[0] - l1.p[0]) * l2.dir[1] - (l2.p[1] - l1.p[1]) * l2.dir[0]) / den
    return [l1.p[0] + l1.dir[0] * t, l1.p[1] + l1.dir[1] * t] as Pt
  })
}

function path(ctx: CanvasRenderingContext2D, poly: Pt[]) {
  ctx.beginPath()
  poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
}

/** The leather pieces of the front, as polygons in 0..1 face coordinates. */
function frontPieces(): Pt[][] {
  const rows: [number, number][] = [
    [BAND, MID],
    [FOOT, MID],
  ]
  const pieces: Pt[][] = []
  for (const [edge, mid] of rows) {
    const zig: Pt[] = []
    TOPS.forEach((x, i) => {
      zig.push([x, edge])
      if (i < MIDS.length) zig.push([MIDS[i], mid])
    })
    pieces.push([[0, edge], zig[0], zig[1], [0, mid]])
    for (let i = 0; i + 2 < zig.length; i++) pieces.push([zig[i], zig[i + 1], zig[i + 2]])
    pieces.push([zig[zig.length - 1], [1, edge], [1, mid], zig[zig.length - 2]])
  }
  pieces.push([
    [0, 0],
    [1, 0],
    [1, BAND],
    [0, BAND],
  ])
  pieces.push([
    [0, FOOT],
    [1, FOOT],
    [1, 1],
    [0, 1],
  ])
  return pieces
}

function stitches(ctx: CanvasRenderingContext2D, poly: Pt[], d: number, style: string, width: number) {
  ctx.save()
  ctx.setLineDash([8, 6])
  ctx.strokeStyle = style
  ctx.lineWidth = width
  path(ctx, inset(poly, d))
  ctx.stroke()
  ctx.restore()
}

export type BagTextures = {
  front: THREE.CanvasTexture
  frontNormal: THREE.CanvasTexture
  frontRough: THREE.CanvasTexture
  back: THREE.CanvasTexture
  backNormal: THREE.CanvasTexture
  backRough: THREE.CanvasTexture
  plain: THREE.CanvasTexture
  plainNormal: THREE.CanvasTexture
  plainRough: THREE.CanvasTexture
  top: THREE.CanvasTexture
}

function repeat(t: THREE.CanvasTexture) {
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  return t
}

function tex(c: HTMLCanvasElement, color: boolean) {
  const t = new THREE.CanvasTexture(c)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const FW = 1024
const FH = Math.round((FW * H) / W)

export function makeTextures(): BagTextures {
  const rand = rng(7)
  const px = (p: Pt): Pt => [p[0] * FW, p[1] * FH]
  const pieces = frontPieces().map((p) => p.map(px))
  const seamsBack: Pt[][] = [
    [
      [0, 0],
      [1, 0],
      [1, BAND],
      [0, BAND],
    ],
    [
      [0, BAND],
      [1, BAND],
      [1, FOOT],
      [0, FOOT],
    ],
    [
      [0, FOOT],
      [1, FOOT],
      [1, 1],
      [0, 1],
    ],
  ].map((p) => (p as Pt[]).map(px))

  // Front colour: each triangle is a separate scrap, so each gets its own tone.
  const front = canvas(FW, FH)
  paintLeather(front.ctx, FW, FH, 200, rand, 12)
  for (const p of pieces) {
    const shade = (rand() - 0.5) * 0.14
    front.ctx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade})` : `rgba(0,0,0,${-shade})`
    path(front.ctx, p)
    front.ctx.fill()
  }
  for (const p of pieces) {
    front.ctx.strokeStyle = 'rgb(105,105,105)'
    front.ctx.lineWidth = 2.5
    path(front.ctx, p)
    front.ctx.stroke()
    stitches(front.ctx, p, 9, 'rgb(255,255,255)', 2.8)
  }

  const frontBump = canvas(FW, FH)
  pebble(frontBump.ctx, FW, FH, rng(11), 5)
  frontBump.ctx.filter = 'blur(1.5px)'
  for (const p of pieces) {
    frontBump.ctx.strokeStyle = 'rgb(20,20,20)'
    frontBump.ctx.lineWidth = 6
    path(frontBump.ctx, p)
    frontBump.ctx.stroke()
  }
  frontBump.ctx.filter = 'none'
  for (const p of pieces) stitches(frontBump.ctx, p, 9, 'rgb(70,70,70)', 2.6)

  // Back: plain leather, a zipped pocket under the top band.
  const back = canvas(FW, FH)
  paintLeather(back.ctx, FW, FH, 200, rng(3), 12)
  const backBump = canvas(FW, FH)
  pebble(backBump.ctx, FW, FH, rng(5), 5)
  for (const p of seamsBack) {
    back.ctx.strokeStyle = 'rgb(105,105,105)'
    back.ctx.lineWidth = 2.5
    path(back.ctx, p)
    back.ctx.stroke()
    stitches(back.ctx, p, 9, 'rgb(255,255,255)', 2.8)
    backBump.ctx.strokeStyle = 'rgb(20,20,20)'
    backBump.ctx.lineWidth = 6
    path(backBump.ctx, p)
    backBump.ctx.stroke()
    stitches(backBump.ctx, p, 9, 'rgb(70,70,70)', 2.6)
  }
  const pocket: Pt[] = (
    [
      [0.08, 0.235],
      [0.92, 0.235],
      [0.92, 0.305],
      [0.08, 0.305],
    ] as Pt[]
  ).map(px)
  for (const [ctx, seam, stitch] of [
    [back.ctx, 'rgb(40,40,40)', 'rgb(250,250,250)'],
    [backBump.ctx, 'rgb(10,10,10)', 'rgb(70,70,70)'],
  ] as const) {
    ctx.fillStyle = seam
    path(ctx, pocket)
    ctx.fill()
    stitches(ctx, inset(pocket, -14), 0, stitch, 2.2)
  }

  // Sides and bottom: plain. Top: a dark zip tape down the middle.
  const plain = canvas(512, 512)
  paintLeather(plain.ctx, 512, 512, 200, rng(9), 12)
  const plainBump = canvas(512, 512)
  pebble(plainBump.ctx, 512, 512, rng(13), 4)
  const top = canvas(512, 512)
  paintLeather(top.ctx, 512, 512, 200, rng(17), 12)
  top.ctx.fillStyle = 'rgb(35,35,35)'
  top.ctx.fillRect(0, 512 * 0.36, 512, 512 * 0.28)

  return {
    front: tex(front.c, true),
    frontNormal: tex(normalFromHeight(frontBump.c, 5), false),
    frontRough: tex(roughFromHeight(frontBump.c, 0.36, 0.62), false),
    back: tex(back.c, true),
    backNormal: tex(normalFromHeight(backBump.c, 5), false),
    backRough: tex(roughFromHeight(backBump.c, 0.36, 0.62), false),
    plain: repeat(tex(plain.c, true)),
    plainNormal: repeat(tex(normalFromHeight(plainBump.c, 5), false)),
    plainRough: repeat(tex(roughFromHeight(plainBump.c, 0.36, 0.62), false)),
    top: tex(top.c, true),
  }
}

function squeeze(ny: number) {
  // The bag pinches in towards the zip at the top.
  return 1 - 0.45 * Math.pow(Math.max(0, ny), 6)
}

function puff(nx: number, ny: number) {
  return PUFF * (1 - nx * nx) * (1 - ny * ny)
}

/** Where the front (+1) or back (-1) panel surface sits at (x, y). */
export function surfaceZ(x: number, y: number, side: 1 | -1) {
  const nx = x / (W / 2)
  const ny = (y - H / 2) / (H / 2)
  return side * ((D / 2) * squeeze(ny) + puff(nx, ny))
}

/**
 * A subdivided box, rounded and puffed into a soft pouch. BoxGeometry keeps
 * one material group and one 0..1 UV square per face, so each face gets its
 * own texture: [right, left, top, bottom, front, back].
 */
export function makeBagGeometry() {
  const g = new THREE.BoxGeometry(W, H, D, 72, 48, 12)
  const pos = g.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  const inner = new THREE.Vector3()
  const hx = W / 2
  const hy = H / 2
  const hz = D / 2
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    inner.set(
      THREE.MathUtils.clamp(v.x, -hx + R, hx - R),
      THREE.MathUtils.clamp(v.y, -hy + R, hy - R),
      THREE.MathUtils.clamp(v.z, -hz + R, hz - R),
    )
    v.sub(inner)
    if (v.lengthSq() > 0) v.setLength(R)
    v.add(inner)
    const nx = v.x / hx
    const ny = v.y / hy
    v.z = v.z * squeeze(ny) + (v.z / hz) * puff(nx, ny)
    pos.setXYZ(i, v.x, v.y + hy, v.z)
  }
  g.computeVertexNormals()

  // Faces meet at duplicated vertices: average their normals so no seams show.
  const normals = g.attributes.normal as THREE.BufferAttribute
  const sums = new Map<string, THREE.Vector3>()
  const key = (i: number) =>
    `${Math.round(pos.getX(i) * 1e5)},${Math.round(pos.getY(i) * 1e5)},${Math.round(pos.getZ(i) * 1e5)}`
  for (let i = 0; i < pos.count; i++) {
    const k = key(i)
    const n = sums.get(k) ?? new THREE.Vector3()
    n.x += normals.getX(i)
    n.y += normals.getY(i)
    n.z += normals.getZ(i)
    sums.set(k, n)
  }
  for (let i = 0; i < pos.count; i++) {
    const n = sums.get(key(i))
    if (!n) continue
    v.copy(n).normalize()
    normals.setXYZ(i, v.x, v.y, v.z)
  }
  return g
}

/** A flat leather strap (rectangular section) that follows a curve. */
export function makeStrapGeometry(curve: THREE.Curve<THREE.Vector3>, width = 0.016, thick = 0.0025, segments = 220) {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const p = new THREE.Vector3()
  const t = new THREE.Vector3()
  const side = new THREE.Vector3()
  const up = new THREE.Vector3()
  const Y = new THREE.Vector3(0, 1, 0)
  const length = curve.getLength()
  for (let i = 0; i <= segments; i++) {
    const u = i / segments
    curve.getPointAt(u, p)
    curve.getTangentAt(u, t)
    side.crossVectors(t, Y)
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0)
    side.normalize()
    up.crossVectors(side, t).normalize()
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]
    for (const [a, b] of corners) {
      positions.push(
        p.x + side.x * a * (width / 2) + up.x * b * (thick / 2),
        p.y + side.y * a * (width / 2) + up.y * b * (thick / 2),
        p.z + side.z * a * (width / 2) + up.z * b * (thick / 2),
      )
      uvs.push((u * length) / 0.1, (a + 1) / 2)
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let c = 0; c < 4; c++) {
      const a = i * 4 + c
      const b = i * 4 + ((c + 1) % 4)
      const a2 = a + 4
      const b2 = b + 4
      indices.push(a, a2, b, b, a2, b2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

/** The strap lies on the table in front of the bag, clipped to both side rings. */
export const RING_X = W / 2 + 0.008
export const RING_Y = H - 0.026
export function makeStrapCurve() {
  const floor = 0.0016
  return new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-RING_X, RING_Y - 0.008, 0),
      new THREE.Vector3(-0.14, 0.06, 0.008),
      new THREE.Vector3(-0.152, floor, 0.055),
      new THREE.Vector3(-0.1, floor, 0.118),
      new THREE.Vector3(0.02, floor, 0.138),
      new THREE.Vector3(0.122, floor, 0.104),
      new THREE.Vector3(0.152, floor, 0.045),
      new THREE.Vector3(0.138, 0.06, 0.006),
      new THREE.Vector3(RING_X, RING_Y - 0.008, 0),
    ],
    false,
    'centripetal',
  )
}

/**
 * The seven leathers Uppdoo sells the clutch in. `swatch` is sampled from
 * their product photos; `albedo` is the material colour that renders close to
 * it under the studio lights. `handle` is the product page on uppdoo.com.
 */
export const LEATHERS = [
  { id: 'tan', name: 'Tan', swatch: '#d8732f', albedo: '#f0802f', handle: 'origami-clutch-crossbody-bag-bordeaux' },
  { id: 'hunter', name: 'Hunter Green', swatch: '#2f4434', albedo: '#33503b', handle: 'origami-clutch-crossbody-bag-hunter-green' },
  { id: 'espresso', name: 'Espresso', swatch: '#3e2c29', albedo: '#4a342e', handle: 'origami-clutch-crossbody-bag-cobalt' },
  { id: 'black', name: 'Black', swatch: '#2b292a', albedo: '#2e2c2d', handle: 'origami-clutch-crossbody-bag-black' },
  { id: 'midnight', name: 'Midnight', swatch: '#232838', albedo: '#27324d', handle: 'origami-clutch-crossbody-bag-cobalt-1' },
  { id: 'bordeaux', name: 'Bordeaux', swatch: '#5e1620', albedo: '#7a1b29', handle: 'origami-clutch-crossbody-bag-ruby' },
  { id: 'oxblood', name: 'Oxblood', swatch: '#4c1b1c', albedo: '#5e2122', handle: 'origami-clutch-crossbody-bag-chestnut' },
] as const

export type LeatherId = (typeof LEATHERS)[number]['id']
export type Carry = 'clutch' | 'crossbody'

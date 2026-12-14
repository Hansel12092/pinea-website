import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { canvas, grain, mottle, normalFromHeight, pebble, rng, roughFromHeight, toTexture } from '../texture'

const RELIEF = new THREE.Vector2(0.7, 0.7)
import { sweep } from '../geometry'
import { col } from '../types'
import type { Look, ShapeProps } from '../types'
import { BOOT, BOOT_OFFSET } from '../info'

/**
 * A square-toe cowboy boot, toe pointing +x: a 12" shaft with a scalloped top,
 * card-suit cut-outs round the collar and embroidery down both sides, on a
 * foot lofted from cross-sections, a stacked heel and a leather sole.
 */
const {
  heel: HEEL,
  xHeel: X_HEEL,
  xToe: X_TOE,
  shaftX: SHAFT_X,
  shaftBottom: SHAFT_BOTTOM,
  shaftTop: SHAFT_TOP,
} = BOOT
const OFFSET = BOOT_OFFSET

const smooth = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1)
const lerp = THREE.MathUtils.lerp

function soleTop(s: number) {
  if (s < 0.3) return HEEL
  if (s < 0.62) return lerp(HEEL, 0.014, smooth((s - 0.3) / 0.32))
  return 0.014
}

function footHeight(s: number) {
  // The vamp rises from the toe straight into the front of the shaft.
  if (s < 0.26) return 0.13
  if (s < 0.6) return lerp(0.13, 0.072, smooth((s - 0.26) / 0.34))
  return lerp(0.072, 0.042, smooth((s - 0.6) / 0.4))
}

function footWidth(s: number) {
  if (s < 0.15) return 0.033
  if (s < 0.55) return lerp(0.033, 0.046, smooth((s - 0.15) / 0.4))
  if (s < 0.85) return lerp(0.046, 0.041, smooth((s - 0.55) / 0.3))
  return 0.04
}

function cap(s: number) {
  if (s > 0.965) return Math.sqrt(Math.max(0, 1 - ((s - 0.965) / 0.035) ** 2))
  if (s < 0.04) return Math.sqrt(Math.max(0, 1 - ((0.04 - s) / 0.04) ** 2))
  return 1
}

const spow = (v: number, p: number) => Math.sign(v) * Math.pow(Math.abs(v), p)

function footPoint(u: number, s: number, out: THREE.Vector3) {
  const a = u * Math.PI * 2
  const n = 2.2 + 1.4 * s ** 3
  const c = cap(s)
  const bottom = soleTop(s)
  const sn = Math.sin(a)
  const z = footWidth(s) * c * spow(Math.cos(a), 2 / n)
  const y = sn > 0 ? bottom + footHeight(s) * c * Math.pow(sn, 2 / n) : bottom + 0.003 * sn
  out.set(lerp(X_HEEL, X_TOE, s), y, z)
}

function shaftTop(a: number) {
  return SHAFT_TOP - 0.045 * Math.abs(Math.cos(a)) ** 3
}

function shaftRadii(y: number): [number, number] {
  const t = THREE.MathUtils.clamp((y - SHAFT_BOTTOM) / 0.11, 0, 1)
  const flare = THREE.MathUtils.clamp((y - 0.2) / (SHAFT_TOP - 0.2), 0, 1)
  return [lerp(0.054, 0.058, smooth(t)) + 0.005 * flare, lerp(0.036, 0.047, smooth(t)) + 0.006 * flare]
}

function shaftPoint(u: number, v: number, out: THREE.Vector3) {
  const a = u * Math.PI * 2
  const y = lerp(SHAFT_BOTTOM, shaftTop(a), v)
  const [rx, rz] = shaftRadii(y)
  out.set(SHAFT_X + rx * Math.cos(a), y, rz * Math.sin(a))
}

/** Symmetric scrolls of stitching either side of a centre line. */
function embroidery(ctx: CanvasRenderingContext2D, cx: number, top: number, bottom: number, stitch: string, seed: number) {
  const rand = rng(seed)
  ctx.save()
  ctx.lineCap = 'round'
  for (let k = 0; k < 7; k++) {
    const y0 = bottom - rand() * 40
    const y1 = top + rand() * (bottom - top) * 0.5
    const spread = 30 + rand() * 90
    const curl = 20 + rand() * 50
    ctx.strokeStyle = stitch
    ctx.globalAlpha = 0.65 + rand() * 0.35
    ctx.lineWidth = 2.2 + rand() * 1.6
    for (const side of [1, -1]) {
      ctx.beginPath()
      ctx.moveTo(cx + side * 6, y0)
      ctx.bezierCurveTo(
        cx + side * spread,
        y0 - (y0 - y1) * 0.3,
        cx + side * (spread * 0.3),
        y1 + curl,
        cx + side * (spread * 0.6 + curl),
        y1,
      )
      ctx.stroke()
    }
  }
  ctx.restore()
}

function shaftTexture(look: Look) {
  const S = 1024
  const shaft = col(look, 'shaft', '#3b2a22')
  const collar = col(look, 'collar', '#9a6636')
  const stitch = col(look, 'stitch', '#d9b88a')
  const { c, ctx } = canvas(S, S)
  ctx.fillStyle = shaft
  ctx.fillRect(0, 0, S, S)
  mottle(ctx, S, S, rng(61), 0.05)

  // Collar band with a scalloped lower edge (canvas y = 0 is the top of the shaft).
  const edge = (x: number) => S * 0.27 + 26 * Math.cos((x / S) * Math.PI * 8)
  ctx.fillStyle = collar
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(S, 0)
  for (let x = S; x >= 0; x -= 8) ctx.lineTo(x, edge(x))
  ctx.closePath()
  ctx.fill()
  ctx.save()
  ctx.setLineDash([8, 6])
  ctx.strokeStyle = stitch
  ctx.lineWidth = 2.5
  ctx.beginPath()
  for (let x = 0; x <= S; x += 8) ctx.lineTo(x, edge(x) - 8)
  ctx.stroke()
  ctx.restore()

  // Card suits cut out round the collar.
  const suits = ['♠', '♥', '♦', '♣']
  ctx.fillStyle = '#100c0a'
  ctx.font = 'bold 46px serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let i = 0; i < 16; i++) {
    const x = ((i + 0.5) / 16) * S
    ctx.fillText(suits[i % 4], x, S * 0.13 + (i % 2) * 34)
  }

  // Embroidery on both side panels, centred on the side seams (u = 0.25 and 0.75).
  for (const [u, seed] of [
    [0.25, 63],
    [0.75, 63],
  ] as const) {
    embroidery(ctx, u * S, S * 0.32, S * 0.86, stitch, seed)
    ctx.fillStyle = 'rgba(0,0,0,0.45)'
    ctx.fillRect(u * S - 5, 0, 10, S)
  }
  grain(ctx, S, S, 10, rng(64))
  return toTexture(c, true)
}

function footTexture(look: Look) {
  const W = 1024
  const H = 512
  const { c, ctx } = canvas(W, H)
  ctx.fillStyle = col(look, 'foot', '#3b2a22')
  ctx.fillRect(0, 0, W, H)
  mottle(ctx, W, H, rng(65), 0.05)
  // A stitched toe medallion on top (u = 0.25), towards the toe (v = 0.8).
  const stitch = col(look, 'stitch', '#d9b88a')
  const cx = 0.25 * W
  const cy = 0.2 * H
  ctx.strokeStyle = stitch
  ctx.lineWidth = 2.5
  ctx.globalAlpha = 0.85
  for (const side of [1, -1]) {
    ctx.beginPath()
    ctx.moveTo(cx, cy + 40)
    ctx.bezierCurveTo(cx + side * 60, cy + 30, cx + side * 50, cy - 30, cx + side * 15, cy - 40)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx, cy + 10)
    ctx.quadraticCurveTo(cx + side * 30, cy - 10, cx + side * 8, cy - 25)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  grain(ctx, W, H, 10, rng(66))
  return toTexture(c, true)
}

/**
 * Relief for the shaft: fine grain, raised embroidery thread, sunken card-suit
 * cut-outs and stitch lines. Same layout as shaftTexture.
 */
function shaftRelief() {
  const S = 1024
  const { c, ctx } = canvas(S, S)
  pebble(ctx, S, S, rng(67), 3)
  const edge = (x: number) => S * 0.27 + 26 * Math.cos((x / S) * Math.PI * 8)
  ctx.save()
  ctx.setLineDash([8, 6])
  ctx.strokeStyle = 'rgb(20,20,20)'
  ctx.lineWidth = 3
  ctx.beginPath()
  for (let x = 0; x <= S; x += 8) ctx.lineTo(x, edge(x) - 8)
  ctx.stroke()
  // The collar overlay's edge: a small step down onto the shaft.
  ctx.setLineDash([])
  ctx.strokeStyle = 'rgb(30,30,30)'
  ctx.lineWidth = 4
  ctx.beginPath()
  for (let x = 0; x <= S; x += 8) ctx.lineTo(x, edge(x))
  ctx.stroke()
  ctx.restore()
  const suits = ['\u2660', '\u2665', '\u2666', '\u2663']
  ctx.fillStyle = 'rgb(0,0,0)'
  ctx.font = 'bold 46px serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let i = 0; i < 16; i++) ctx.fillText(suits[i % 4], ((i + 0.5) / 16) * S, S * 0.13 + (i % 2) * 34)
  for (const u of [0.25, 0.75]) {
    embroidery(ctx, u * S, S * 0.32, S * 0.86, 'rgb(250,250,250)', 63)
    ctx.fillStyle = 'rgb(20,20,20)'
    ctx.fillRect(u * S - 2, 0, 4, S)
  }
  return c
}

function footRelief() {
  const W = 1024
  const H = 512
  const { c, ctx } = canvas(W, H)
  pebble(ctx, W, H, rng(68), 3)
  const cx = 0.25 * W
  const cy = 0.2 * H
  ctx.strokeStyle = 'rgb(250,250,250)'
  ctx.lineWidth = 3
  for (const side of [1, -1]) {
    ctx.beginPath()
    ctx.moveTo(cx, cy + 40)
    ctx.bezierCurveTo(cx + side * 60, cy + 30, cx + side * 50, cy - 30, cx + side * 15, cy - 40)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx, cy + 10)
    ctx.quadraticCurveTo(cx + side * 30, cy - 10, cx + side * 8, cy - 25)
    ctx.stroke()
  }
  return c
}

function heelGeometry() {
  const s = new THREE.Shape()
  s.moveTo(X_HEEL, HEEL)
  s.lineTo(X_HEEL + 0.07, HEEL)
  s.lineTo(X_HEEL + 0.052, 0)
  s.lineTo(X_HEEL + 0.008, 0)
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.062, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2 })
  g.translate(0, 0, -0.031)
  return g
}

function soleGeometry() {
  const s = new THREE.Shape()
  const n = 40
  for (let i = 0; i <= n; i++) {
    const t = 0.45 + (0.55 * i) / n
    const x = lerp(X_HEEL, X_TOE, t) + (i === n ? 0.004 : 0)
    const w = footWidth(t) * Math.max(cap(t), 0.55) + 0.004
    if (i === 0) s.moveTo(x, w)
    else s.lineTo(x, w)
  }
  for (let i = n; i >= 0; i--) {
    const t = 0.45 + (0.55 * i) / n
    s.lineTo(lerp(X_HEEL, X_TOE, t) + (i === n ? 0.004 : 0), -(footWidth(t) * Math.max(cap(t), 0.55) + 0.004))
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false, curveSegments: 4 })
  g.rotateX(Math.PI / 2)
  g.translate(0, 0.014, 0)
  return g
}

export function Boot({ look }: ShapeProps) {
  const geometry = useMemo(
    () => ({
      foot: sweep(64, 120, footPoint),
      shaft: sweep(72, 40, shaftPoint),
      heel: heelGeometry(),
      sole: soleGeometry(),
    }),
    [],
  )
  useEffect(() => () => Object.values(geometry).forEach((g) => g.dispose()), [geometry])

  const shaftColour = col(look, 'shaft', '#3b2a22')
  const collarColour = col(look, 'collar', '#9a6636')
  const stitchColour = col(look, 'stitch', '#d9b88a')
  const footColour = col(look, 'foot', '#3b2a22')
  const textures = useMemo(
    () => ({
      shaft: shaftTexture({ shaft: shaftColour, collar: collarColour, stitch: stitchColour }),
      foot: footTexture({ foot: footColour, stitch: stitchColour }),
    }),
    [shaftColour, collarColour, stitchColour, footColour],
  )
  useEffect(() => () => Object.values(textures).forEach((t) => t.dispose()), [textures])
  const relief = useMemo(() => {
    const shaft = shaftRelief()
    const foot = footRelief()
    return {
      shaft: toTexture(normalFromHeight(shaft, 4), false),
      shaftRough: toTexture(roughFromHeight(shaft, 0.3, 0.55), false),
      foot: toTexture(normalFromHeight(foot, 4), false),
      footRough: toTexture(roughFromHeight(foot, 0.3, 0.55), false),
    }
  }, [])
  useEffect(() => () => Object.values(relief).forEach((t) => t.dispose()), [relief])

  const LEATHER = { roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35 } as const
  const sole = col(look, 'sole', '#c4935f')
  const lining = col(look, 'lining', '#a9784a')
  const topY = SHAFT_TOP + 0.012

  return (
    <group position={[OFFSET, 0, 0]}>
      <mesh geometry={geometry.shaft}>
        <meshPhysicalMaterial
          map={textures.shaft}
          normalMap={relief.shaft}
          normalScale={RELIEF}
          {...LEATHER}
          roughnessMap={relief.shaftRough}
          roughness={1}
        />
      </mesh>
      <mesh geometry={geometry.shaft}>
        <meshStandardMaterial color={lining} roughness={0.8} side={THREE.BackSide} />
      </mesh>
      <mesh geometry={geometry.foot}>
        <meshPhysicalMaterial
          map={textures.foot}
          normalMap={relief.foot}
          normalScale={RELIEF}
          {...LEATHER}
          roughnessMap={relief.footRough}
          roughness={1}
        />
      </mesh>
      <mesh geometry={geometry.heel}>
        <meshStandardMaterial color={sole} roughness={0.65} />
      </mesh>
      <mesh geometry={geometry.sole}>
        <meshStandardMaterial color={sole} roughness={0.65} />
      </mesh>
      {/* Pull tabs at the top of both side seams. */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[SHAFT_X, topY - 0.014, s * (shaftRadii(SHAFT_TOP)[1] + 0.0015)]}>
          <boxGeometry args={[0.014, 0.034, 0.003]} />
          <meshPhysicalMaterial color={shaftColour} {...LEATHER} />
        </mesh>
      ))}
    </group>
  )
}

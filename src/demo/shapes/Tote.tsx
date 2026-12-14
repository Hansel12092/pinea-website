import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { canvas, grain, leatherTextures, mottle, normalFromHeight, pebble, rng, roughFromHeight, toTexture } from '../texture'

const GRAIN = new THREE.Vector2(0.7, 0.7)
const SMOOTH = new THREE.Vector2(0.25, 0.25)
import { ribbon, softBox } from '../geometry'
import { col } from '../types'
import type { Look, ShapeProps } from '../types'
import { TOTE } from '../info'

/**
 * A leather tote: wider at the top than the bottom, a zipped top, a front
 * pocket outlined in natural veg-tan trim, and two long handles knotted at
 * the top corners. Measurements from the brand's listing: 15" wide at the top,
 * 12" at the bottom, 10" high, 4" deep.
 */
const { wTop: W_TOP, wBot: W_BOT, h: H, d: D, apex: APEX } = TOTE

function pinch(t: number) {
  return 1 - 0.38 * Math.pow(t, 4)
}

function frontTextures(look: Look) {
  const Wd = 1024
  const Ht = Math.round((Wd * H) / W_TOP)
  const body = col(look, 'body', '#1b1a1a')
  const trim = col(look, 'trim', '#e6c7a1')
  const map = canvas(Wd, Ht)
  const bump = canvas(Wd, Ht)
  map.ctx.fillStyle = body
  map.ctx.fillRect(0, 0, Wd, Ht)
  mottle(map.ctx, Wd, Ht, rng(41), 0.05)
  grain(map.ctx, Wd, Ht, 8, rng(42))
  pebble(bump.ctx, Wd, Ht, rng(43), 4)

  // The pocket: a band of natural leather around three sides and across the top.
  const x0 = Wd * 0.13
  const x1 = Wd * 0.87
  const y0 = Ht * 0.2
  const y1 = Ht * 0.97
  const band = 18
  map.ctx.fillStyle = trim
  // Veg-tan trim is smooth and sits proud of the pebbled body.
  bump.ctx.fillStyle = 'rgb(205,205,205)'
  for (const ctx of [map.ctx, bump.ctx]) {
    ctx.fillRect(x0, y0, x1 - x0, band)
    ctx.fillRect(x0, y0, band, y1 - y0)
    ctx.fillRect(x1 - band, y0, band, y1 - y0)
  }
  grain(map.ctx, Wd, Ht, 6, rng(44))
  for (const [ctx, style] of [
    [map.ctx, 'rgba(120,80,40,0.8)'],
    [bump.ctx, 'rgb(40,40,40)'],
  ] as const) {
    ctx.save()
    ctx.setLineDash([7, 6])
    ctx.strokeStyle = style
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x0 + band / 2, y1)
    ctx.lineTo(x0 + band / 2, y0 + band / 2)
    ctx.lineTo(x1 - band / 2, y0 + band / 2)
    ctx.lineTo(x1 - band / 2, y1)
    ctx.stroke()
    ctx.restore()
  }
  return {
    map: toTexture(map.c, true),
    normal: toTexture(normalFromHeight(bump.c, 5), false),
    rough: toTexture(roughFromHeight(bump.c, 0.38, 0.65), false),
  }
}

function topTexture(look: Look) {
  const S = 512
  const { c, ctx } = canvas(S, S)
  ctx.fillStyle = col(look, 'body', '#1b1a1a')
  ctx.fillRect(0, 0, S, S)
  grain(ctx, S, S, 8, rng(45))
  ctx.fillStyle = '#0c0c0c'
  ctx.fillRect(0, S * 0.42, S, S * 0.16)
  ctx.fillStyle = '#8a8a86'
  for (let x = 0; x < S; x += 6) ctx.fillRect(x, S * 0.485, 3, S * 0.03)
  return toTexture(c, true)
}

function handleCurve(side: 1 | -1) {
  const z = side * D * 0.5 * pinch(1)
  const x = W_TOP / 2 - 0.02
  return new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-x, H - 0.004, z),
      new THREE.Vector3(-x + 0.03, H + 0.09, z * 0.9),
      new THREE.Vector3(-0.08, H + APEX - 0.03, z * 0.35),
      new THREE.Vector3(0, H + APEX, z * 0.2),
      new THREE.Vector3(0.08, H + APEX - 0.03, z * 0.35),
      new THREE.Vector3(x - 0.03, H + 0.09, z * 0.9),
      new THREE.Vector3(x, H - 0.004, z),
    ],
    false,
    'centripetal',
  )
}

function tailCurve(sx: 1 | -1, sz: 1 | -1) {
  const z = sz * D * 0.5 * pinch(1)
  const x = sx * (W_TOP / 2 - 0.02)
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(x, H + 0.004, z),
    new THREE.Vector3(x + sx * 0.012, H - 0.03, z * 1.15),
    new THREE.Vector3(x + sx * 0.02, H - 0.07, z * 1.2),
  ])
}

export function Tote({ look }: ShapeProps) {
  const body = useMemo(
    () =>
      softBox(W_TOP, H, D, 0.014, [48, 32, 12], (v) => {
        const t = (v.y + H / 2) / H
        v.x *= THREE.MathUtils.lerp(W_BOT / W_TOP, 1, t)
        const nx = (2 * v.x) / W_TOP
        const ny = 2 * t - 1
        v.z = v.z * pinch(t) + Math.sign(v.z) * 0.006 * (1 - nx * nx) * (1 - ny * ny)
        v.y += H / 2
      }),
    [],
  )
  const leather = useMemo(() => leatherTextures(47), [])
  const trimLeather = useMemo(() => leatherTextures(49, 512, 1, 4), [])
  const bodyColour = col(look, 'body', '#1b1a1a')
  const trimColour = col(look, 'trim', '#e6c7a1')
  const front = useMemo(() => frontTextures({ body: bodyColour, trim: trimColour }), [bodyColour, trimColour])
  const top = useMemo(() => topTexture({ body: bodyColour }), [bodyColour])
  const straps = useMemo(() => {
    const face = new THREE.Vector3(0, 0, 1)
    return [
      ribbon(handleCurve(1), face, 0.02, 0.0035),
      ribbon(handleCurve(-1), face, 0.02, 0.0035),
      ...([1, -1] as const).flatMap((sx) => ([1, -1] as const).map((sz) => ribbon(tailCurve(sx, sz), face, 0.018, 0.0035, 24))),
    ]
  }, [])

  useEffect(() => () => body.dispose(), [body])
  useEffect(() => () => straps.forEach((s) => s.dispose()), [straps])
  useEffect(() => () => [...Object.values(leather), ...Object.values(trimLeather)].forEach((t) => t.dispose()), [leather, trimLeather])
  useEffect(() => () => Object.values(front).forEach((t) => t.dispose()), [front])
  useEffect(() => () => top.dispose(), [top])

  const LEATHER = { roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5 } as const
  const trimMaterial = (
    <meshPhysicalMaterial
      color={trimColour}
      map={trimLeather.map}
      normalMap={trimLeather.normal}
      normalScale={SMOOTH}
      roughnessMap={trimLeather.rough}
      roughness={1}
    />
  )

  return (
    <group>
      <mesh geometry={body}>
        {[0, 1, 3].map((i) => (
          <meshPhysicalMaterial
            key={i}
            attach={`material-${i}`}
            color={bodyColour}
            map={leather.map}
            normalMap={leather.normal}
            normalScale={GRAIN}
            {...LEATHER}
            roughnessMap={leather.rough}
            roughness={1}
          />
        ))}
        <meshPhysicalMaterial attach="material-2" map={top} normalMap={leather.normal} normalScale={GRAIN} {...LEATHER} />
        {[4, 5].map((i) => (
          <meshPhysicalMaterial
            key={i}
            attach={`material-${i}`}
            map={front.map}
            normalMap={front.normal}
            normalScale={GRAIN}
            {...LEATHER}
            roughnessMap={front.rough}
            roughness={1}
          />
        ))}
      </mesh>
      {straps.map((g, i) => (
        <mesh key={i} geometry={g}>
          {trimMaterial}
        </mesh>
      ))}
      {/* Knots where the handles tie off at the top corners. */}
      {([1, -1] as const).flatMap((sx) =>
        ([1, -1] as const).map((sz) => (
          <mesh
            key={`${sx}${sz}`}
            position={[sx * (W_TOP / 2 - 0.02), H + 0.002, sz * D * 0.5 * pinch(1)]}
            scale={[1, 0.8, 0.75]}
          >
            <icosahedronGeometry args={[0.014, 2]} />
            {trimMaterial}
          </mesh>
        )),
      )}
    </group>
  )
}

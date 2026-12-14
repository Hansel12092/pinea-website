import * as THREE from 'three'

/** Small seeded random generator, so textures look the same on every visit. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  return { c, ctx }
}

export function toTexture(c: HTMLCanvasElement, color: boolean, repeat = false) {
  const t = new THREE.CanvasTexture(c)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping
    t.wrapT = THREE.RepeatWrapping
  }
  return t
}

/** Per-pixel noise, for grain. */
export function grain(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number, rand: () => number) {
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amount
    d[i] += n
    d[i + 1] += n
    d[i + 2] += n
  }
  ctx.putImageData(img, 0, 0)
}

/** Soft light and dark blotches, like hand-dyed leather or oiled wood. */
export function mottle(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, strength = 0.06) {
  for (let i = 0; i < (w * h) / 1800; i++) {
    const x = rand() * w
    const y = rand() * h
    const r = 15 + rand() * 90
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, rand() > 0.5 ? `rgba(255,255,255,${strength})` : `rgba(0,0,0,${strength * 0.7})`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
}

/** Plain leather, near white so material.color sets the hue. */
export function leatherTextures(seed: number, size = 512) {
  const map = canvas(size, size)
  map.ctx.fillStyle = 'rgb(205,205,205)'
  map.ctx.fillRect(0, 0, size, size)
  mottle(map.ctx, size, size, rng(seed))
  grain(map.ctx, size, size, 12, rng(seed + 1))
  const bump = canvas(size, size)
  bump.ctx.fillStyle = 'rgb(150,150,150)'
  bump.ctx.fillRect(0, 0, size, size)
  grain(bump.ctx, size, size, 30, rng(seed + 2))
  return { map: toTexture(map.c, true, true), bump: toTexture(bump.c, false, true) }
}

/**
 * Wood grain running along the texture's v axis (or u when `across`), near
 * white so material.color sets the species and finish.
 */
export function woodTextures(seed: number, across = false) {
  const W = 512
  const H = 1024
  const rand = rng(seed)
  const map = canvas(W, H)
  const bump = canvas(W, H)
  map.ctx.fillStyle = 'rgb(214,214,214)'
  map.ctx.fillRect(0, 0, W, H)
  bump.ctx.fillStyle = 'rgb(150,150,150)'
  bump.ctx.fillRect(0, 0, W, H)
  for (let i = 0; i < 150; i++) {
    const x0 = rand() * W
    const dark = 0.05 + rand() * 0.16
    const width = 0.6 + rand() * 2.6
    const wave = 4 + rand() * 18
    const freq = 0.002 + rand() * 0.006
    const phase = rand() * 10
    for (const [ctx, style] of [
      [map.ctx, `rgba(40,30,20,${dark})`],
      [bump.ctx, `rgba(40,40,40,${dark * 1.6})`],
    ] as const) {
      ctx.strokeStyle = style
      ctx.lineWidth = width
      ctx.beginPath()
      for (let y = 0; y <= H; y += 8) {
        const x = x0 + Math.sin(y * freq + phase) * wave
        if (y === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
  }
  // Ray flecks, as in quarter-sawn oak.
  for (let i = 0; i < 220; i++) {
    map.ctx.fillStyle = `rgba(255,255,255,${0.04 + rand() * 0.06})`
    map.ctx.fillRect(rand() * W, rand() * H, 1 + rand() * 3, 6 + rand() * 20)
  }
  grain(map.ctx, W, H, 8, rng(seed + 3))
  const m = toTexture(map.c, true, true)
  const b = toTexture(bump.c, false, true)
  if (across) {
    for (const t of [m, b]) {
      t.center.set(0.5, 0.5)
      t.rotation = Math.PI / 2
    }
  }
  return { map: m, bump: b }
}

/** Marbled or tortoiseshell acetate in the given colours, in full colour. */
export function acetateTexture(palette: readonly string[], seed: number) {
  const S = 512
  const rand = rng(seed)
  const { c, ctx } = canvas(S, S)
  ctx.fillStyle = palette[0]
  ctx.fillRect(0, 0, S, S)
  ctx.filter = 'blur(9px)'
  for (let i = 0; i < 220; i++) {
    const colour = palette[1 + Math.floor(rand() * (palette.length - 1))] ?? palette[0]
    ctx.globalAlpha = 0.25 + rand() * 0.4
    ctx.fillStyle = colour
    ctx.beginPath()
    // Long streaks, as acetate is laminated from swirled sheets.
    ctx.ellipse(rand() * S, rand() * S, 8 + rand() * 50, 3 + rand() * 14, rand() * 0.6 - 0.3, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.filter = 'none'
  ctx.globalAlpha = 1
  grain(ctx, S, S, 6, rng(seed + 1))
  const t = toTexture(c, true, true)
  t.repeat.set(6, 6)
  return t
}

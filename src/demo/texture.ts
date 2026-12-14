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

/**
 * Pebbled leather grain as a height field: soft raised pebbles with creases
 * between them, wrapped at the edges so it tiles.
 */
export function pebble(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, r = 6) {
  ctx.save()
  ctx.fillStyle = 'rgb(70,70,70)'
  ctx.fillRect(0, 0, w, h)
  const n = Math.round((w * h) / (r * r * 1.6))
  for (let i = 0; i < n; i++) {
    const x = rand() * w
    const y = rand() * h
    const rr = r * (0.6 + rand() * 0.8)
    const top = 150 + rand() * 80
    for (const dx of [0, -w, w]) {
      for (const dy of [0, -h, h]) {
        const cx = x + dx
        const cy = y + dy
        if (cx < -rr || cx > w + rr || cy < -rr || cy > h + rr) continue
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr)
        g.addColorStop(0, `rgba(${top},${top},${top},0.9)`)
        g.addColorStop(0.7, `rgba(${top * 0.8},${top * 0.8},${top * 0.8},0.5)`)
        g.addColorStop(1, 'rgba(70,70,70,0)')
        ctx.fillStyle = g
        ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2)
      }
    }
  }
  ctx.restore()
}

/**
 * Turns a greyscale height canvas (light = raised) into a tangent-space
 * normal map, wrapping at the edges. `strength` scales the slopes.
 */
export function normalFromHeight(src: HTMLCanvasElement, strength: number) {
  const w = src.width
  const h = src.height
  const sctx = src.getContext('2d')
  if (!sctx) throw new Error('2D canvas unavailable')
  const height = sctx.getImageData(0, 0, w, h).data
  const out = canvas(w, h)
  const img = out.ctx.createImageData(w, h)
  const d = img.data
  const at = (x: number, y: number) => height[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Canvas y runs down while texture v runs up, hence the sign on ny.
      const nx = -(at(x + 1, y) - at(x - 1, y)) * strength
      const ny = (at(x, y + 1) - at(x, y - 1)) * strength
      const len = Math.hypot(nx, ny, 1)
      const i = (y * w + x) * 4
      d[i] = (nx / len) * 127.5 + 127.5
      d[i + 1] = (ny / len) * 127.5 + 127.5
      d[i + 2] = (1 / len) * 127.5 + 127.5
      d[i + 3] = 255
    }
  }
  out.ctx.putImageData(img, 0, 0)
  return out.c
}

/** Roughness from height: raised areas polish smoother, creases stay rough. */
export function roughFromHeight(src: HTMLCanvasElement, low: number, high: number) {
  const { c, ctx } = canvas(src.width, src.height)
  ctx.drawImage(src, 0, 0)
  const img = ctx.getImageData(0, 0, c.width, c.height)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const v = (high + (low - high) * (d[i] / 255)) * 255
    d[i] = v
    d[i + 1] = v
    d[i + 2] = v
  }
  ctx.putImageData(img, 0, 0)
  return c
}

export type Surface = { map: THREE.CanvasTexture; normal: THREE.CanvasTexture; rough: THREE.CanvasTexture }

function surface(map: HTMLCanvasElement, height: HTMLCanvasElement, strength: number, low: number, high: number, repeat: number): Surface {
  const s = {
    map: toTexture(map, true, true),
    normal: toTexture(normalFromHeight(height, strength), false, true),
    rough: toTexture(roughFromHeight(height, low, high), false, true),
  }
  for (const t of Object.values(s)) t.repeat.set(repeat, repeat)
  return s
}

/**
 * Plain leather: mottled colour near white (material.color sets the hue),
 * pebble grain in the normal map, shinier pebble tops in the roughness map.
 */
export function leatherTextures(seed: number, size = 1024, repeat = 2, pebbleSize = 6) {
  const map = canvas(size, size)
  map.ctx.fillStyle = 'rgb(205,205,205)'
  map.ctx.fillRect(0, 0, size, size)
  mottle(map.ctx, size, size, rng(seed))
  grain(map.ctx, size, size, 10, rng(seed + 1))
  const height = canvas(size, size)
  pebble(height.ctx, size, size, rng(seed + 2), pebbleSize)
  // Pebble creases show faintly darker in the colour too.
  map.ctx.globalAlpha = 0.18
  map.ctx.globalCompositeOperation = 'multiply'
  map.ctx.drawImage(height.c, 0, 0)
  map.ctx.globalAlpha = 1
  map.ctx.globalCompositeOperation = 'source-over'
  return surface(map.c, height.c, 5, 0.38, 0.62, repeat)
}

/**
 * Wood: flowing grain lines with open pores along them, running along the
 * texture's v axis (or u when `across`). Colour is near white so
 * material.color sets the species and finish.
 */
export function woodTextures(seed: number, across = false, repeat = 1) {
  const W = 512
  const H = 1024
  const rand = rng(seed)
  const map = canvas(W, H)
  const height = canvas(W, H)
  map.ctx.fillStyle = 'rgb(214,214,214)'
  map.ctx.fillRect(0, 0, W, H)
  height.ctx.fillStyle = 'rgb(170,170,170)'
  height.ctx.fillRect(0, 0, W, H)
  for (let i = 0; i < 170; i++) {
    const x0 = rand() * W
    const dark = 0.06 + rand() * 0.2
    const width = 0.6 + rand() * 3
    const wave = 4 + rand() * 18
    const freq = 0.002 + rand() * 0.006
    const phase = rand() * 10
    const path = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath()
      for (let y = 0; y <= H; y += 8) {
        const x = x0 + Math.sin(y * freq + phase) * wave
        if (y === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    map.ctx.strokeStyle = `rgba(40,30,20,${dark})`
    map.ctx.lineWidth = width
    path(map.ctx)
    // Latewood lines sit slightly proud of the softer earlywood.
    height.ctx.strokeStyle = `rgba(230,230,230,${dark * 1.8})`
    height.ctx.lineWidth = width
    path(height.ctx)
    // Pores: short dark dashes along the line.
    for (let y = rand() * 30; y < H; y += 8 + rand() * 30) {
      const x = x0 + Math.sin(y * freq + phase) * wave + (rand() - 0.5) * 6
      const len = 3 + rand() * 9
      map.ctx.fillStyle = `rgba(30,20,12,${0.12 + rand() * 0.2})`
      map.ctx.fillRect(x, y, 1.2, len)
      height.ctx.fillStyle = 'rgba(40,40,40,0.9)'
      height.ctx.fillRect(x, y, 1.4, len)
    }
  }
  // Ray flecks, as in quarter-sawn oak.
  for (let i = 0; i < 220; i++) {
    map.ctx.fillStyle = `rgba(255,255,255,${0.04 + rand() * 0.07})`
    map.ctx.fillRect(rand() * W, rand() * H, 1 + rand() * 3, 6 + rand() * 20)
  }
  grain(map.ctx, W, H, 8, rng(seed + 3))
  grain(height.ctx, W, H, 14, rng(seed + 4))
  const s = surface(map.c, height.c, 3, 0.45, 0.75, repeat)
  if (across) {
    for (const t of Object.values(s)) {
      t.center.set(0.5, 0.5)
      t.rotation = Math.PI / 2
    }
  }
  return s
}

/**
 * Brushed or lathe-turned metal: fine streaks along the texture's u axis,
 * as a normal map and a streaky roughness map.
 */
export function brushedTextures(seed: number) {
  const W = 1024
  const H = 256
  const rand = rng(seed)
  const height = canvas(W, H)
  height.ctx.fillStyle = 'rgb(128,128,128)'
  height.ctx.fillRect(0, 0, W, H)
  for (let i = 0; i < 2200; i++) {
    const y = rand() * H
    const v = 90 + rand() * 80
    height.ctx.fillStyle = `rgba(${v},${v},${v},${0.25 + rand() * 0.4})`
    height.ctx.fillRect(rand() * W - 100, y, 80 + rand() * 600, 0.6 + rand() * 1.2)
  }
  const normal = toTexture(normalFromHeight(height.c, 2), false, true)
  const rough = toTexture(roughFromHeight(height.c, 0.18, 0.42), false, true)
  return { normal, rough }
}

/** Fine random relief, for sandblasted glass. */
export function frostTexture(seed: number) {
  const S = 512
  const height = canvas(S, S)
  height.ctx.fillStyle = 'rgb(128,128,128)'
  height.ctx.fillRect(0, 0, S, S)
  grain(height.ctx, S, S, 120, rng(seed))
  const t = toTexture(normalFromHeight(height.c, 1.2), false, true)
  t.repeat.set(3, 3)
  return t
}

/** Marbled or tortoiseshell acetate in the given colours, in full colour. */
export function acetateTexture(palette: readonly string[], seed: number) {
  const S = 512
  const rand = rng(seed)
  const { c, ctx } = canvas(S, S)
  ctx.fillStyle = palette[0]
  ctx.fillRect(0, 0, S, S)
  // Broad clouds first, then finer streaks on top, as laminated acetate shows depth.
  ctx.filter = 'blur(18px)'
  for (let i = 0; i < 60; i++) {
    ctx.globalAlpha = 0.3 + rand() * 0.4
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)] ?? palette[0]
    ctx.beginPath()
    ctx.ellipse(rand() * S, rand() * S, 40 + rand() * 90, 14 + rand() * 40, rand() * 0.8 - 0.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.filter = 'blur(4px)'
  for (let i = 0; i < 260; i++) {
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

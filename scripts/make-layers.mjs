// Build the "clean plate" layer that sits behind the photo room.
//
// The photo room is one continuous surface, so where a near object (a stool,
// a lantern) overlaps something far away, moving the camera stretches the
// surface into streaks. Scene.tsx tears the surface at those depth jumps;
// this script makes what shows through the tears: a second surface with the
// near objects pushed back to the depth of whatever is behind them, and a
// copy of the photo with those objects painted out.
//
// Not part of the site build. Run it with sharp available, e.g. from the
// folder set up for make-depth.mjs:
//   cp <project>/scripts/make-layers.mjs . && node make-layers.mjs \
//     <project>/public/images/interior.webp \
//     <project>/public/images/interior-depth.bin \
//     <project>/public/images/interior-plate.webp \
//     <project>/public/images/interior-plate-depth.bin \
//     [mask-preview.png] [--fill <filled.png>]
//
// By default hidden areas are filled by smooth diffusion from their
// surroundings, which looks blurry. The site's plate uses --fill with the
// output of scripts/lama-fill.cjs (LaMa inpainting, painted using the mask
// preview) instead.

import { readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const args = process.argv.slice(2)
const fillIdx = args.indexOf('--fill')
const fillPath = fillIdx >= 0 ? args.splice(fillIdx, 2)[1] : null
const [photoPath, depthPath, platePath, plateDepthPath, maskPath] = args
if (!photoPath || !depthPath || !platePath || !plateDepthPath) {
  console.error('usage: node make-layers.mjs <photo> <depth.bin> <plate.webp> <plate-depth.bin> [mask.png] [--fill img]')
  process.exit(1)
}

/** Disparity ratio across two cells that counts as a depth jump. */
const JUMP = 1.18
/** How far behind an edge the plate is rebuilt, in grid cells (4 px each). */
const REACH = 22
/** A cell is in front of the background behind an edge if nearer by this ratio. */
const IN_FRONT = 1.1

/* ---------------- depth grid ---------------- */

const raw = new Float32Array(readFileSync(depthPath).buffer.slice(0))
const cols = raw[0]
const rows = raw[1]
const n = cols * rows
const disp = new Float32Array(n)
for (let k = 0; k < n; k++) disp[k] = 1 / raw[2 + k]

// Seed: near side of every depth jump, remembering the far side's disparity.
const ref = new Float32Array(n).fill(Infinity) // background disparity behind the cell
const dist = new Int32Array(n).fill(-1)
let queue = []
const STEP = 2 // compare cells two apart; model edges are soft over a few pixels
for (let y = 0; y < rows; y++) {
  for (let x = 0; x < cols; x++) {
    const k = y * cols + x
    for (const [dx, dy] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
      const xx = x + dx
      const yy = y + dy
      if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) continue
      const o = yy * cols + xx
      if (disp[k] > disp[o] * JUMP && disp[o] < ref[k]) {
        ref[k] = disp[o]
        if (dist[k] < 0) {
          dist[k] = 0
          queue.push(k)
        }
      }
    }
  }
}

// Grow into the near object, as long as it stays in front of that background.
while (queue.length) {
  const next = []
  for (const k of queue) {
    if (dist[k] >= REACH) continue
    const x = k % cols
    const y = (k - x) / cols
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx
      const yy = y + dy
      if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) continue
      const o = yy * cols + xx
      if (disp[o] < ref[k] * IN_FRONT) continue
      if (ref[k] < ref[o]) {
        const fresh = dist[o] < 0
        ref[o] = ref[k]
        dist[o] = dist[k] + 1
        if (fresh) next.push(o)
      }
    }
  }
  queue = next
}

const hidden = new Uint8Array(n)
let hiddenCount = 0
for (let k = 0; k < n; k++) {
  if (dist[k] >= 0) {
    hidden[k] = 1
    hiddenCount++
  }
}
console.log(`grid ${cols}x${rows}, ${((100 * hiddenCount) / n).toFixed(1)}% of cells rebuilt behind near objects`)

// Plate disparity: the background behind hidden cells, the photo elsewhere,
// then a light blur so the rebuilt parts have no hard steps.
const plate = new Float32Array(n)
for (let k = 0; k < n; k++) plate[k] = hidden[k] ? ref[k] : disp[k]
const tmp = new Float32Array(n)
for (let pass = 0; pass < 3; pass++) {
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const k = y * cols + x
      if (!hidden[k]) {
        tmp[k] = plate[k]
        continue
      }
      let s = 0
      let c = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx
          const yy = y + dy
          if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) continue
          const o = yy * cols + xx
          // Never pull a rebuilt cell forward towards the object it replaces.
          s += Math.min(plate[o], ref[k])
          c++
        }
      }
      tmp[k] = s / c
    }
  }
  plate.set(tmp)
}

const out = new Float32Array(2 + n)
out[0] = cols
out[1] = rows
for (let k = 0; k < n; k++) out[2 + k] = 1 / plate[k]
writeFileSync(plateDepthPath, Buffer.from(out.buffer))

/* ---------------- colour ---------------- */

const { data: rgb, info } = await sharp(photoPath).removeAlpha().raw().toBuffer({ resolveWithObject: true })
const W = info.width
const H = info.height

// Hidden mask at photo resolution, widened a little to take in the
// mixed-colour pixels along each object's outline.
const mask = new Uint8Array(W * H)
for (let v = 0; v < H; v++) {
  const gy = Math.round((v / (H - 1)) * (rows - 1))
  for (let u = 0; u < W; u++) {
    const gx = Math.round((u / (W - 1)) * (cols - 1))
    mask[v * W + u] = hidden[gy * cols + gx]
  }
}
const GROW = 4
const grown = new Uint8Array(W * H)
for (let v = 0; v < H; v++) {
  for (let u = 0; u < W; u++) {
    if (!mask[v * W + u]) continue
    for (let dy = -GROW; dy <= GROW; dy++) {
      const vv = v + dy
      if (vv < 0 || vv >= H) continue
      for (let dx = -GROW; dx <= GROW; dx++) {
        const uu = u + dx
        if (uu >= 0 && uu < W) grown[vv * W + uu] = 1
      }
    }
  }
}

if (maskPath) {
  const m = Buffer.alloc(W * H)
  for (let i = 0; i < W * H; i++) m[i] = grown[i] ? 255 : 0
  await sharp(m, { raw: { width: W, height: H, channels: 1 } }).png().toFile(maskPath)
}

let result
if (fillPath) {
  const { data: fill } = await sharp(fillPath).removeAlpha().resize(W, H).raw().toBuffer({ resolveWithObject: true })
  result = Buffer.from(rgb)
  for (let i = 0; i < W * H; i++) {
    if (grown[i]) for (let c = 0; c < 3; c++) result[i * 3 + c] = fill[i * 3 + c]
  }
} else {
  result = pushPull(rgb, grown, W, H)
}

await sharp(result, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 86 }).toFile(platePath)
console.log(`wrote ${platePath} and ${plateDepthPath}`)

/**
 * Fill masked pixels from their surroundings with a push-pull pyramid:
 * average known pixels down to coarse levels, then paint each level's holes
 * from the level below. Smooth, with no visible seams, though not detailed.
 */
function pushPull(src, holes, w, h) {
  const levels = []
  let cw = w
  let ch = h
  let col = new Float32Array(w * h * 3)
  let wt = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    if (holes[i]) continue
    wt[i] = 1
    for (let c = 0; c < 3; c++) col[i * 3 + c] = src[i * 3 + c]
  }
  levels.push({ col, wt, w: cw, h: ch })
  while (cw > 1 || ch > 1) {
    const nw = Math.max(1, Math.ceil(cw / 2))
    const nh = Math.max(1, Math.ceil(ch / 2))
    const ncol = new Float32Array(nw * nh * 3)
    const nwt = new Float32Array(nw * nh)
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const i = y * cw + x
        const j = (y >> 1) * nw + (x >> 1)
        nwt[j] += wt[i]
        for (let c = 0; c < 3; c++) ncol[j * 3 + c] += col[i * 3 + c]
      }
    }
    // Keep colours as weighted sums; normalise when reading.
    for (let j = 0; j < nw * nh; j++) {
      if (nwt[j] > 0) {
        for (let c = 0; c < 3; c++) ncol[j * 3 + c] /= nwt[j]
        nwt[j] = Math.min(1, nwt[j])
        for (let c = 0; c < 3; c++) ncol[j * 3 + c] *= nwt[j]
      }
    }
    col = ncol
    wt = nwt
    cw = nw
    ch = nh
    levels.push({ col, wt, w: cw, h: ch })
  }
  // Pull: from coarse to fine, blend in the coarser level where weight is short.
  for (let l = levels.length - 2; l >= 0; l--) {
    const fine = levels[l]
    const coarse = levels[l + 1]
    for (let y = 0; y < fine.h; y++) {
      for (let x = 0; x < fine.w; x++) {
        const i = y * fine.w + x
        const a = fine.wt[i]
        if (a >= 1) continue
        // Bilinear sample of the coarse level (normalised colour).
        const fx = Math.min(coarse.w - 1, Math.max(0, (x + 0.5) / 2 - 0.5))
        const fy = Math.min(coarse.h - 1, Math.max(0, (y + 0.5) / 2 - 0.5))
        const x0 = Math.floor(fx)
        const y0 = Math.floor(fy)
        const x1 = Math.min(coarse.w - 1, x0 + 1)
        const y1 = Math.min(coarse.h - 1, y0 + 1)
        const tx = fx - x0
        const ty = fy - y0
        for (let c = 0; c < 3; c++) {
          const s = (xx, yy) => {
            const k = yy * coarse.w + xx
            return coarse.wt[k] > 0 ? coarse.col[k * 3 + c] / coarse.wt[k] : 0
          }
          const top = s(x0, y0) * (1 - tx) + s(x1, y0) * tx
          const bot = s(x0, y1) * (1 - tx) + s(x1, y1) * tx
          const cc = top * (1 - ty) + bot * ty
          fine.col[i * 3 + c] = fine.col[i * 3 + c] + (1 - a) * cc
        }
        fine.wt[i] = 1
      }
    }
  }
  const top = levels[0]
  const outBuf = Buffer.alloc(w * h * 3)
  for (let i = 0; i < w * h * 3; i++) outBuf[i] = Math.max(0, Math.min(255, Math.round(top.col[i])))
  return outBuf
}

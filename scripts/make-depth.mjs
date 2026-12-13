// Estimate depth for the interior photo with Depth Anything V2 (small),
// calibrate it to metres using the walkway floor, and write a grid of
// depths that Scene.tsx turns into a mesh.
//
// Not part of the site build. To regenerate after changing the photo:
//   mkdir /tmp/depth-tool && cd /tmp/depth-tool && npm init -y
//   npm install @huggingface/transformers@4.3.2
//   cp <project>/scripts/make-depth.mjs . && node make-depth.mjs \
//     <project>/public/images/interior.webp \
//     <project>/public/images/interior-depth.bin preview.png
// The first run downloads onnx-community/depth-anything-v2-small (99 MB).
// If the photo's size or framing changes, update the constants below and
// IMG_W / IMG_H / F in src/components/Scene.tsx to match.

import { writeFileSync } from 'node:fs'
import { pipeline } from '@huggingface/transformers'
import sharp from 'sharp'

const [, , imagePath, outPath, previewPath] = process.argv
if (!imagePath || !outPath || !previewPath) {
  console.error('usage: node make-depth.mjs <image> <out.bin> <preview.png>')
  process.exit(1)
}

// Must match Scene.tsx
const IMG_W = 1920
const IMG_H = 1152
const V0 = IMG_H / 2
const F = 1294
const EYE_HEIGHT = Number(process.env.EYE ?? 1.5)
const COLS = 481 // grid vertices across (480 segments)
const ROWS = 289 // grid vertices down (288 segments)
const MIN_Z = 1.2
const MAX_Z = 45

const estimator = await pipeline('depth-estimation', 'onnx-community/depth-anything-v2-small', {
  dtype: 'fp32',
})
const { predicted_depth: pd } = await estimator(imagePath)
const [dh, dw] = pd.dims
const d = pd.data
console.log(`model output ${dw}x${dh}`)

// Bilinear sample of the model output at photo pixel (u, v).
function sample(u, v) {
  const x = Math.min(dw - 1, Math.max(0, (u / IMG_W) * dw - 0.5))
  const y = Math.min(dh - 1, Math.max(0, (v / IMG_H) * dh - 0.5))
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const x1 = Math.min(dw - 1, x0 + 1)
  const y1 = Math.min(dh - 1, y0 + 1)
  const fx = x - x0
  const fy = y - y0
  const top = d[y0 * dw + x0] * (1 - fx) + d[y0 * dw + x1] * fx
  const bot = d[y1 * dw + x0] * (1 - fx) + d[y1 * dw + x1] * fx
  return top * (1 - fy) + bot * fy
}

// Calibration samples: a stretch of open floor, where the true distance
// follows from the eye height. The default box is the restaurant's stone
// walkway; for another photo pass CAL="u0,u1,v0,v1" (photo pixels) and
// optionally EYE=<metres>.
const [CU0, CU1, CV0, CV1] = (process.env.CAL ?? '830,1030,705,1148').split(',').map(Number)
let samples = []
for (let v = CV0; v <= CV1; v += 3) {
  for (let u = CU0; u <= CU1; u += 5) {
    samples.push({ x: sample(u, v), t: (v - V0) / (EYE_HEIGHT * F) }) // t = 1 / Z
  }
}

// Fit t = a * x + b, dropping outliers (anything standing on the floor).
let a = 0
let b = 0
for (let round = 0; round < 3; round++) {
  const n = samples.length
  let sx = 0, st = 0, sxx = 0, sxt = 0
  for (const s of samples) {
    sx += s.x
    st += s.t
    sxx += s.x * s.x
    sxt += s.x * s.t
  }
  a = (n * sxt - sx * st) / (n * sxx - sx * sx)
  b = (st - a * sx) / n
  const res = samples.map((s) => s.t - (a * s.x + b))
  const sd = Math.sqrt(res.reduce((acc, r) => acc + r * r, 0) / n)
  const meanT = st / n
  const ssTot = samples.reduce((acc, s) => acc + (s.t - meanT) ** 2, 0)
  const ssRes = res.reduce((acc, r) => acc + r * r, 0)
  console.log(`round ${round}: n=${n} a=${a.toExponential(4)} b=${b.toExponential(4)} R2=${(1 - ssRes / ssTot).toFixed(4)}`)
  samples = samples.filter((_, i) => Math.abs(res[i]) < 2.5 * sd)
}

// Depth grid in metres.
const out = new Float32Array(2 + COLS * ROWS)
out[0] = COLS
out[1] = ROWS
let zmin = Infinity
let zmax = 0
for (let j = 0; j < ROWS; j++) {
  const v = (j / (ROWS - 1)) * IMG_H
  for (let i = 0; i < COLS; i++) {
    const u = (i / (COLS - 1)) * IMG_W
    const t = a * sample(u, v) + b
    const z = Math.min(MAX_Z, Math.max(MIN_Z, t > 0 ? 1 / t : MAX_Z))
    out[2 + j * COLS + i] = z
    zmin = Math.min(zmin, z)
    zmax = Math.max(zmax, z)
  }
}
writeFileSync(outPath, Buffer.from(out.buffer))
console.log(`wrote ${outPath}: ${COLS}x${ROWS}, depth ${zmin.toFixed(2)} to ${zmax.toFixed(2)} m`)

// Preview: near = bright.
let lo = Infinity
let hi = -Infinity
for (let k = 0; k < d.length; k++) {
  lo = Math.min(lo, d[k])
  hi = Math.max(hi, d[k])
}
const px = new Uint8Array(d.length)
for (let k = 0; k < d.length; k++) px[k] = Math.round(((d[k] - lo) / (hi - lo)) * 255)
await sharp(px, { raw: { width: dw, height: dh, channels: 1 } }).png().toFile(previewPath)
console.log(`wrote ${previewPath}`)

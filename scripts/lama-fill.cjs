// Paint out the near objects for the clean plate with LaMa (Apache-2.0),
// in overlapping 768 px tiles so detail stays sharp. Not part of the build.
//
// 1. Download lama_fp32.onnx (208 MB) from huggingface.co/Carve/LaMa-ONNX.
// 2. node make-layers.mjs ... mask.png        (writes the mask)
// 3. node lama-fill.cjs <folder with node_modules holding onnxruntime-node and
//      sharp> lama_fp32.onnx <photo> mask.png filled.png
// 4. node make-layers.mjs ... --fill filled.png
//
// This export wants hole pixels blanked in the image, mask 1 = hole, image
// 0..1, and returns 0..255.
const [, , mods, modelPath, photoPath, maskPath, outPath] = process.argv
const ort = require(mods + '/onnxruntime-node')
const sharp = require(mods + '/sharp')
const N = 512
const T = 768
;(async () => {
  const { data: rgb, info } = await sharp(photoPath).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const { data: m } = await sharp(maskPath).extractChannel(0).raw().toBuffer({ resolveWithObject: true })
  const session = await ort.InferenceSession.create(modelPath)
  const acc = new Float32Array(W * H * 3)
  const wsum = new Float32Array(W * H)
  const xs = [], ys = []
  for (let x = 0; ; x += T * 0.75) { const xx = Math.min(x, W - T); xs.push(xx); if (xx >= W - T) break }
  for (let y = 0; ; y += T * 0.75) { const yy = Math.min(y, H - T); ys.push(yy); if (yy >= H - T) break }
  let range = null
  for (const ty of ys) for (const tx of xs) {
    let any = 0
    for (let y = ty; y < ty + T && !any; y++) for (let x = tx; x < tx + T; x++) if (m[y * W + x] > 127) { any = 1; break }
    if (!any) continue
    const crop = await sharp(rgb, { raw: { width: W, height: H, channels: 3 } }).extract({ left: tx, top: ty, width: T, height: T }).resize(N, N, { kernel: 'lanczos3' }).raw().toBuffer()
    const mcrop = await sharp(m, { raw: { width: W, height: H, channels: 1 } }).extract({ left: tx, top: ty, width: T, height: T }).resize(N, N, { kernel: 'nearest' }).extractChannel(0).raw().toBuffer()
    const img = new Float32Array(3 * N * N), msk = new Float32Array(N * N)
    for (let i = 0; i < N * N; i++) {
      const hole = mcrop[i] > 127 ? 1 : 0
      msk[i] = hole
      for (let c = 0; c < 3; c++) img[c * N * N + i] = hole ? 0 : crop[i * 3 + c] / 255
    }
    const out = await session.run({ image: new ort.Tensor('float32', img, [1, 3, N, N]), mask: new ort.Tensor('float32', msk, [1, 1, N, N]) })
    const o = out.output.data
    if (!range) { let lo = Infinity, hi = -Infinity; for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v } range = [lo, hi]; console.log('output range', lo.toFixed(3), hi.toFixed(3)) }
    const scale = range[1] > 2 ? 1 : 255
    const buf = Buffer.alloc(N * N * 3)
    for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) buf[i * 3 + c] = Math.max(0, Math.min(255, Math.round(o[c * N * N + i] * scale)))
    const up = await sharp(buf, { raw: { width: N, height: N, channels: 3 } }).resize(T, T, { kernel: 'lanczos3' }).raw().toBuffer()
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      // Tent weight so overlapping tiles blend without seams.
      const w = Math.max(1e-3, Math.min(x + 1, T - x, y + 1, T - y) / (T / 2))
      const k = (ty + y) * W + tx + x
      wsum[k] += w
      for (let c = 0; c < 3; c++) acc[k * 3 + c] += up[(y * T + x) * 3 + c] * w
    }
    console.log('tile', tx, ty)
  }
  const res = Buffer.from(rgb)
  for (let k = 0; k < W * H; k++) if (m[k] > 127 && wsum[k] > 0) for (let c = 0; c < 3; c++) res[k * 3 + c] = Math.round(acc[k * 3 + c] / wsum[k])
  await sharp(res, { raw: { width: W, height: H, channels: 3 } }).png().toFile(outPath)
  console.log('wrote', outPath)
})()

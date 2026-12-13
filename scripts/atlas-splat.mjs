// Turns one interior photo into a walkable Gaussian splat with World Labs Atlas.
//
//   1. images2PosedRGBD  estimates the photo's camera and depth
//   2. atlasGenerate     invents extra views of the room around that camera
//   3. posedImages2Splats reconstructs a splat (SPZ) from all the views
//
// Docs: https://docs.atlas.worldlabs.ai  (API base below, auth header WLT-Api-Key)
//
// Setup: put your key in .env.local at the project root (gitignored, and not
// exposed to the site because it has no VITE_ prefix):
//     ATLAS_API_KEY=wlt_...
// The key needs the scopes tasks.create, operations.read, assets.create, assets.read.
//
// Usage:
//   node scripts/atlas-splat.mjs <image.jpg> <work-dir> plan     # no API calls: print the steps
//   node scripts/atlas-splat.mjs <image.jpg> <work-dir> pose     # step 1
//   node scripts/atlas-splat.mjs <image.jpg> <work-dir> views    # step 2
//   node scripts/atlas-splat.mjs <image.jpg> <work-dir> draft    # step 3, quick preview (500 credits)
//   node scripts/atlas-splat.mjs <image.jpg> <work-dir> refined  # step 3, full quality (5,000 credits)
//
// Each step saves its result in <work-dir>/state.json and is skipped if already
// done, so re-running never pays twice. Splats are saved in <work-dir>.

import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, resolve, dirname, basename } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const API = 'https://api.atlas.worldlabs.ai/api/v2'
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const [imagePath, workDir, step] = process.argv.slice(2)
if (!imagePath || !workDir || !step) {
  console.error('usage: node scripts/atlas-splat.mjs <image.jpg> <work-dir> <plan|pose|views|draft|refined>')
  process.exit(1)
}
mkdirSync(workDir, { recursive: true })

/* ---------------------------------------------------------------- */
/* Settings                                                         */
/* ---------------------------------------------------------------- */

const RESOLUTION = [1280, 720]
const PROMPT =
  'A sunlit Mediterranean restaurant interior: a stone walkway, a marble bar with bottle shelves on the left, ' +
  'linen sofas and leather poufs, walnut dining tables on the right, rattan lanterns under a timber ceiling grid, ' +
  'opening onto a terrace with stone pines, a large textured sphere sculpture and the sea.'

/**
 * New views, relative to the photo's camera, in units of the scene's median
 * depth D (measured from step 1): forward along the view, right, and a turn
 * (degrees, positive = left). Atlas's guidance for one image: turn up to
 * about half the field of view, move up to about a third of the depth.
 */
const VIEWS = [
  { fwd: 0.0, right: 0.0, turn: 30 },
  { fwd: 0.0, right: 0.0, turn: -30 },
  { fwd: 0.12, right: -0.06, turn: 20 },
  { fwd: 0.12, right: 0.06, turn: -20 },
  { fwd: 0.18, right: 0.0, turn: 0 },
  { fwd: 0.25, right: 0.0, turn: 30 },
  { fwd: 0.25, right: 0.0, turn: -30 },
  { fwd: 0.33, right: -0.05, turn: 10 },
  { fwd: 0.33, right: 0.05, turn: -10 },
  { fwd: 0.4, right: 0.0, turn: 0 },
]

/* ---------------------------------------------------------------- */
/* Plumbing                                                         */
/* ---------------------------------------------------------------- */

function apiKey() {
  if (process.env.ATLAS_API_KEY) return process.env.ATLAS_API_KEY.trim()
  const envFile = join(ROOT, '.env.local')
  if (existsSync(envFile)) {
    const m = readFileSync(envFile, 'utf8').match(/^\s*ATLAS_API_KEY\s*=\s*['"]?([^'"\r\n]+)/m)
    if (m) return m[1].trim()
  }
  throw new Error('No ATLAS_API_KEY in the environment or .env.local')
}

const statePath = join(workDir, 'state.json')
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : {}
const save = () => writeFileSync(statePath, JSON.stringify(state, null, 2))

async function call(method, path, body, extraHeaders = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'WLT-Api-Key': apiKey(), 'Content-Type': 'application/json', ...extraHeaders },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    json = { raw: text }
  }
  if (!res.ok) throw new Error(`${method} ${path} -> HTTP ${res.status}: ${JSON.stringify(json).slice(0, 2000)}`)
  return json
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Submit a task once (idempotent), then wait until its operation is done. */
async function runTask(name, body, stateKey) {
  if (state[stateKey]?.done) return state[stateKey]
  let op = state[stateKey]
  if (!op) {
    const idem = createHash('sha256').update(name + JSON.stringify(body)).digest('hex').slice(0, 40)
    op = await call('POST', `/tasks:${name}`, body, { 'Idempotency-Key': idem })
    state[stateKey] = op
    save()
    console.log(`${name}: submitted ${op.id}`)
  }
  let delay = 2000
  const started = Date.now()
  while (!op.done) {
    try {
      op = await call('POST', `/operations/${op.id}:wait`, { timeoutSecs: 30 })
    } catch (e) {
      console.warn(`wait failed (${e.message.slice(0, 120)}), polling`)
      await sleep(delay + Math.random() * 500)
      delay = Math.min(delay * 2, 30000)
      op = await call('GET', `/operations/${op.id}`)
    }
    state[stateKey] = op
    save()
    if (!op.done) console.log(`${name}: running, ${Math.round((Date.now() - started) / 1000)} s`)
  }
  if (op.error) throw new Error(`${name} failed: ${JSON.stringify(op.error)}`)
  console.log(`${name}: done in ${Math.round((Date.now() - started) / 1000)} s`)
  return op
}

async function download(url, out) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`download ${res.status} ${url.split('?')[0]}`)
  writeFileSync(out, Buffer.from(await res.arrayBuffer()))
  return out
}

/** A fresh read URL for an asset (task URLs last 24 h). */
async function readUrl(assetId) {
  const r = await call('POST', `/assets/${assetId}:createReadUrl`, {})
  return r.readUrl
}

const assetRef = (a) => ({ assetId: a.assetId })
const posedFrame = (f) => ({
  imageAsset: assetRef(f.imageAsset),
  depth: { depthAsset: assetRef(f.depth.depthAsset) },
  camera: f.camera,
})

/* ---------------------------------------------------------------- */
/* Camera maths (quaternions are x, y, z, w; poses are camera-to-world) */
/* ---------------------------------------------------------------- */

const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
]
function qrotate(q, v) {
  const p = qmul(qmul(q, [v[0], v[1], v[2], 0]), [-q[0], -q[1], -q[2], q[3]])
  return [p[0], p[1], p[2]]
}
const yawQuat = (deg) => {
  const h = (deg * Math.PI) / 360
  return [0, Math.sin(h), 0, Math.cos(h)] // about world +Y (Atlas's world is Y-up)
}

function makeViews(camera, depthScale) {
  const { position, quaternion, coordinateSystem } = camera.extrinsics
  // Camera's forward axis in its own frame: rub looks along -Z, rdf along +Z.
  const localFwd = coordinateSystem === 'rdf' ? [0, 0, 1] : [0, 0, -1]
  const f = qrotate(quaternion, localFwd)
  const flat = Math.hypot(f[0], f[2])
  const fwd = [f[0] / flat, 0, f[2] / flat] // forward along the floor
  const right = [-fwd[2], 0, fwd[0]] // Y-up: right = forward x up
  return VIEWS.map((v) => ({
    extrinsics: {
      position: [
        position[0] + (fwd[0] * v.fwd + right[0] * v.right) * depthScale,
        position[1],
        position[2] + (fwd[2] * v.fwd + right[2] * v.right) * depthScale,
      ],
      quaternion: qmul(yawQuat(v.turn), quaternion),
      coordinateSystem,
    },
    intrinsics: camera.intrinsics,
  }))
}

/** Median of the step-1 depth map (linear EXR), in Atlas's units. */
async function medianDepth(frame) {
  const exrPath = join(workDir, 'depth0.exr')
  if (!existsSync(exrPath)) {
    const url = frame.depth.depthAsset.url ?? (await readUrl(frame.depth.depthAsset.assetId))
    await download(url, exrPath)
  }
  const THREE = await import(pathToFileURL(join(ROOT, 'node_modules/three/build/three.module.js')).href)
  const { EXRLoader } = await import(
    pathToFileURL(join(ROOT, 'node_modules/three/examples/jsm/loaders/EXRLoader.js')).href
  )
  const loader = new EXRLoader().setDataType(THREE.FloatType)
  const buf = readFileSync(exrPath)
  const exr = loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
  const stride = exr.data.length / (exr.width * exr.height)
  const values = []
  for (let i = 0; i < exr.data.length; i += stride * 7) {
    const d = exr.data[i]
    if (Number.isFinite(d) && d > 0) values.push(d)
  }
  values.sort((a, b) => a - b)
  return values[Math.floor(values.length / 2)]
}

/* ---------------------------------------------------------------- */
/* Steps                                                            */
/* ---------------------------------------------------------------- */

async function stepPose() {
  if (!state.asset) {
    const bytes = readFileSync(imagePath)
    if (bytes.length > 10 * 1024 * 1024) throw new Error('image must be under 10 MiB for inline upload')
    const r = await call('POST', '/assets', {
      asset: { displayName: basename(imagePath), base64: bytes.toString('base64') },
    })
    state.asset = { id: r.id ?? r.asset?.id, response: r }
    save()
    console.log(`uploaded ${basename(imagePath)} as ${state.asset.id}`)
  }
  const op = await runTask(
    'images2PosedRGBD',
    { frames: [{ imageAsset: { assetId: state.asset.id } }], targetResolution: RESOLUTION, canonicalizeToFirstFrame: false },
    'pose',
  )
  const frame = op.response.frames[0]
  console.log('photo camera:', JSON.stringify(frame.camera))
  return frame
}

async function stepViews() {
  const frame = (await stepPose())
  if (state.depthScale === undefined) {
    state.depthScale = await medianDepth(frame)
    save()
  }
  console.log(`median depth: ${state.depthScale.toFixed(3)} (Atlas units)`)
  const targetCameras = makeViews(frame.camera, state.depthScale)
  const op = await runTask(
    'atlasGenerate',
    { contextFrames: [posedFrame(frame)], targetCameras, returnDepth: true, prompt: PROMPT },
    'views',
  )
  const frames = op.response.frames
  // Save the views so they can be checked by eye before paying for a splat.
  for (let i = 0; i < frames.length; i++) {
    const out = join(workDir, `view-${String(i + 1).padStart(2, '0')}.png`)
    if (!existsSync(out)) await download(frames[i].imageAsset.url ?? (await readUrl(frames[i].imageAsset.assetId)), out)
  }
  console.log(`${frames.length} views saved in ${workDir}`)
  return [frame, ...frames]
}

async function stepSplat(refine) {
  const frames = await stepViews()
  const key = refine ? 'refined' : 'draft'
  const op = await runTask(
    'posedImages2Splats',
    { posedFrames: frames.map(posedFrame), refine, prompt: PROMPT },
    key,
  )
  const r = op.response
  const splat = refine
    ? r.refinedSplats[Object.keys(r.refinedSplats).sort((a, b) => Number(b) - Number(a))[0]]
    : r.draftSplat
  const out = join(workDir, `interior-${key}.spz`)
  await download(splat.url ?? (await readUrl(splat.assetId)), out)
  console.log(`saved ${out}`)
}

if (step === 'plan') {
  console.log(`image: ${imagePath}\nsteps: upload, images2PosedRGBD, atlasGenerate (${VIEWS.length} views), posedImages2Splats`)
  console.log('views (fwd, right in median depths; turn in degrees):')
  for (const v of VIEWS) console.log(`  ${v.fwd}, ${v.right}, ${v.turn}`)
} else if (step === 'pose') await stepPose()
else if (step === 'views') await stepViews()
else if (step === 'draft') await stepSplat(false)
else if (step === 'refined') await stepSplat(true)
else throw new Error(`unknown step ${step}`)

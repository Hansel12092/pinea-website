import { useEffect, useState } from 'react'

/**
 * What the walk-in can show, in order of preference. Drop one of these into
 * public/models/ and the "Walk inside" button appears; with none, it stays hidden.
 *
 *  - interior.spz / interior.ply: a photoreal Gaussian splat (World Labs Atlas,
 *    a phone or Matterport-style capture, or any tool that exports splats).
 *    interior-collider.glb, if present, gives it walls and floors.
 *  - interior.glb: the designer's 3D model.
 */
export const WALK_FILES = {
  splats: [`${import.meta.env.BASE_URL}models/interior.spz`, `${import.meta.env.BASE_URL}models/interior.ply`],
  collider: `${import.meta.env.BASE_URL}models/interior-collider.glb`,
  model: `${import.meta.env.BASE_URL}models/interior.glb`,
} as const

export type WalkSource =
  | { kind: 'splat'; url: string; collider: string | null }
  | { kind: 'model'; url: string }

/** True if the file exists. The dev server answers missing files with index.html, so check the type too. */
async function exists(url: string): Promise<boolean> {
  try {
    const r = await fetch(url, { method: 'HEAD' })
    return r.ok && !(r.headers.get('content-type') ?? '').includes('text/html')
  } catch {
    return false
  }
}

export async function detectWalkSource(): Promise<WalkSource | null> {
  for (const url of WALK_FILES.splats) {
    if (await exists(url)) {
      return { kind: 'splat', url, collider: (await exists(WALK_FILES.collider)) ? WALK_FILES.collider : null }
    }
  }
  if (await exists(WALK_FILES.model)) return { kind: 'model', url: WALK_FILES.model }
  return null
}

/** undefined while checking, null when there is nothing to walk through. */
export function useWalkSource() {
  const [source, setSource] = useState<WalkSource | null | undefined>(undefined)
  useEffect(() => {
    let alive = true
    detectWalkSource().then((s) => {
      if (alive) setSource(s)
    })
    return () => {
      alive = false
    }
  }, [])
  return source
}

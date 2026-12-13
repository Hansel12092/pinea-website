import { useEffect, useState } from 'react'

/**
 * What the walk-in can show, in order of preference, for a page whose files
 * are named <name> (see WalkConfig.name). Drop one of these into
 * public/models/ and the "Walk inside" button appears; with none, it stays hidden.
 *
 *  - <name>.spz / <name>.ply: a photoreal Gaussian splat (World Labs Atlas,
 *    a phone or Matterport-style capture, or any tool that exports splats).
 *    <name>-collider.glb, if present, gives it walls and floors.
 *  - <name>.glb: the designer's 3D model.
 */
export function walkFiles(name: string) {
  const dir = `${import.meta.env.BASE_URL}models/`
  return {
    splats: [`${dir}${name}.spz`, `${dir}${name}.ply`],
    collider: `${dir}${name}-collider.glb`,
    model: `${dir}${name}.glb`,
  }
}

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

export async function detectWalkSource(name: string): Promise<WalkSource | null> {
  const files = walkFiles(name)
  for (const url of files.splats) {
    if (await exists(url)) {
      return { kind: 'splat', url, collider: (await exists(files.collider)) ? files.collider : null }
    }
  }
  if (await exists(files.model)) return { kind: 'model', url: files.model }
  return null
}

/** undefined while checking, null when there is nothing to walk through. */
export function useWalkSource(name: string) {
  const [source, setSource] = useState<WalkSource | null | undefined>(undefined)
  useEffect(() => {
    let alive = true
    detectWalkSource(name).then((s) => {
      if (alive) setSource(s)
    })
    return () => {
      alive = false
    }
  }, [name])
  return source
}

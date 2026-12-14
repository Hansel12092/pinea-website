/** What a colourway or finish sets on a shape: named colours and numbers. */
export type Look = Record<string, string | number | readonly string[]>

export type ShapeKind = 'lamp' | 'table' | 'tote' | 'boot' | 'eyewear'

/** How the camera frames a shape. Metres; the shape stands on y = 0, front facing +z. */
export type ShapeInfo = {
  size: readonly [number, number, number]
  focus: readonly [number, number, number]
  focusAz: number
  ground: boolean
  /** Pulls the camera back for wide shapes; 1 by default. */
  zoom?: number
}

export type ShapeProps = { look: Look; model: string }

export function col(look: Look, key: string, fallback: string): string {
  const v = look[key]
  return typeof v === 'string' ? v : fallback
}

export function num(look: Look, key: string, fallback: number): number {
  const v = look[key]
  return typeof v === 'number' ? v : fallback
}

export function list(look: Look, key: string, fallback: readonly string[]): readonly string[] {
  const v = look[key]
  return Array.isArray(v) ? (v as readonly string[]) : fallback
}

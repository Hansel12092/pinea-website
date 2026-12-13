/**
 * A photo room: one image, its depth grid and clean plate (made with
 * scripts/make-depth.mjs and scripts/make-layers.mjs), plus the camera path
 * that the page's chapters scroll through. Images are 1920x1152 with the
 * horizon at the centre; see the geometry constants in Scene.tsx.
 */

export type Keyframe = {
  pos: readonly [number, number, number]
  target: readonly [number, number, number]
  /**
   * Narrows the field of view to push in further than the camera can move.
   * Zooming never shows anything the photo lacks, so it doesn't streak like
   * moving does; past about 1.8 the photo just gets soft.
   */
  zoom: number
  /** Look-at x on narrow screens, when the default framing doesn't suit this chapter. */
  mobileTargetX?: number
}

export type Room = {
  photo: string
  /** Float32: [cols, rows, ...depth in metres], rows top to bottom. */
  depth: string
  /** Near objects painted out and pushed back; shows through tears in the photo surface. */
  plate: string
  plateDepth: string
  /** One per overlay chapter, in order. */
  keyframes: readonly Keyframe[]
  /** On narrow screens, how far right of centre to look (metres at the target plane). */
  mobileLookX: number
  /** Share of the floating dust specks to show, 0 to 1. */
  dust: number
}

const img = (name: string) => `${import.meta.env.BASE_URL}images/${name}`

/** Pinea, the restaurant render. */
export const PINEA_ROOM: Room = {
  photo: img('interior.webp'),
  depth: img('interior-depth.bin'),
  plate: img('interior-plate.webp'),
  plateDepth: img('interior-plate-depth.bin'),
  keyframes: [
    // Hero: exactly the photographer's viewpoint
    { pos: [0, 0, 0], target: [0, 0, -20], zoom: 1 },
    // Bar: step in and swing left, so the stools slide past the counter
    { pos: [-0.8, -0.15, -1.6], target: [-2.2, -0.4, -20], zoom: 1 },
    // Menu: cross the walkway to the dining tables on the right
    { pos: [0.55, -0.12, -1.9], target: [2.4, -0.7, -20], zoom: 1 },
    // Terrace: walk down the middle towards the opening and the sculpture.
    // Aimed right of the sphere so it sits in the left half, clear of the text panel.
    { pos: [0.1, 0.05, -3.6], target: [2.6, 0.45, -20], zoom: 1.1, mobileTargetX: 2.4 },
    // Reserve: arrive at the terrace, the sphere and the sea
    { pos: [0.15, 0.05, -3.2], target: [0.8, 0.4, -20], zoom: 1.45 },
  ],
  // The sphere sculpture sits right of centre.
  mobileLookX: 2.2,
  dust: 1,
}

/**
 * The concept listing: a living room photo by Shixart1985 (CC BY 2.0, via
 * Wikimedia Commons). The room is only about 7 m deep, so moves are small.
 */
export const HOME_ROOM: Room = {
  photo: img('living.webp'),
  depth: img('living-depth.bin'),
  plate: img('living-plate.webp'),
  plateDepth: img('living-plate-depth.bin'),
  keyframes: [
    // Hero: the photographer's view down the room to the balcony
    { pos: [0, 0, 0], target: [0, 0, -20], zoom: 1 },
    // Living room: lean left towards the sofa (text panel on the right)
    { pos: [-0.25, -0.1, -0.8], target: [-2.6, -0.8, -20], zoom: 1.05 },
    // Details: swing right to the media wall (text panel on the left)
    { pos: [0.3, -0.05, -1.0], target: [2.8, -0.3, -20], zoom: 1.05 },
    // Viewing: walk towards the balcony doors, aimed left so the doors sit
    // in the right half, clear of the text panel
    { pos: [0, 0.05, -1.4], target: [-2.4, 0.4, -20], zoom: 1.3, mobileTargetX: 0 },
  ],
  mobileLookX: 0,
  // A small room: a few specks in the window light, not a snowfall.
  dust: 0.25,
}

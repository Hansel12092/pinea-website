/**
 * Walk-in settings, one per page. Kept apart from WalkIn.tsx so pages can
 * read them without pulling in the (lazy-loaded) splat renderer.
 */

export type Vec3 = readonly [number, number, number]
export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number }

/** Eye height above the floor, in metres. */
export const EYE = 1.5

export type Hotspot = {
  id: string
  label: string
  title: string
  body: string
  /** Where the marker floats. */
  marker: Vec3
  /** Where the visitor is walked to (x, z; y is ignored). */
  stand: Vec3
  /** What they turn to face on arrival. */
  look: Vec3
}

export type SplatPlacement = {
  /**
   * OpenCV-style files (y down, z forward; Marble used this) need a 180° turn
   * about X. Y-up files (World Labs Atlas, most capture apps) do not.
   */
  flipYZ: boolean
  /** Same for the collider .glb, in case it uses a different convention. */
  colliderFlipYZ: boolean
  /** Moves the splat so its floor sits at y = 0 and the start view faces -Z. */
  position: [number, number, number]
  rotationY: number
  scale: number
  /**
   * Where visitors may walk (metres). Without a collider nothing else stops
   * people walking into furniture or out of the generated part of the room.
   */
  walkBounds: Bounds | null
}

export type WalkConfig = {
  /** Files are looked up as public/models/<name>.spz, .ply, <name>-collider.glb, <name>.glb. */
  name: string
  /** Shown in the walk-in's top bar. */
  brand: string
  /** The dialog's accessible name. */
  label: string
  /** The call-to-action button in the bar and on each stop's card. */
  cta: string
  /** Where the visitor starts, at eye height. */
  start: Vec3
  hotspots: readonly Hotspot[]
  splat: SplatPlacement
}

/* Positions measured from the photo: its camera at (0, 1.5, 0) facing -Z, floor at y = 0. */
export const PINEA_WALK: WalkConfig = {
  name: 'interior',
  brand: 'Pinea',
  label: 'Walk through Pinea',
  cta: 'Reserve a table',
  start: [0, EYE, 0],
  hotspots: [
    {
      id: 'lounge',
      label: 'Lounge',
      title: 'The lounge',
      body: 'Deep sofas and leather poufs under rattan lanterns. Walk-ins welcome for aperitivo from 5 pm.',
      marker: [-1.7, 1.25, -4.4],
      stand: [-0.15, EYE, -2.3],
      look: [-1.8, 0.6, -4.4],
    },
    {
      id: 'bar',
      label: 'Bar',
      title: 'The bar',
      body: 'Twelve stools at the marble counter, fourteen house cocktails and 120 wines. Aperitivo hour starts at 6 pm.',
      marker: [-2.1, 2.0, -7.3],
      stand: [-0.35, EYE, -6.2],
      look: [-2.3, 1.3, -7.3],
    },
    {
      id: 'dining',
      label: 'Dining room',
      title: 'The dining room',
      body: 'Walnut tables for up to ninety. Plates are made for sharing, starting with the whole sea bream for two.',
      marker: [2.3, 1.55, -9.3],
      stand: [0.25, EYE, -8.0],
      look: [2.3, 0.9, -9.4],
    },
    {
      id: 'terrace',
      label: 'Terrace',
      title: 'The terrace',
      body: 'Stone pines, the sculpture and the sea. Book the sunset sitting for the best tables.',
      marker: [1.0, 5.0, -19.6],
      stand: [0.3, EYE, -15.2],
      look: [1.0, 2.4, -19.6],
    },
  ],
  splat: {
    flipYZ: true,
    colliderFlipYZ: true,
    // Splats generated from one photo put that photo's camera at the origin: lift it to eye height.
    position: [0, EYE, 0],
    rotationY: 0,
    scale: 1,
    walkBounds: { minX: -0.8, maxX: 1.0, minZ: -15.5, maxZ: 0.6 },
  },
}

/**
 * The concept listing's living room, generated with World Labs Atlas from the
 * listing photo plus eleven generated views. Placement tuned by eye.
 */
export const HOME_WALK: WalkConfig = {
  name: 'living',
  brand: 'Concept listing',
  label: 'Walk through the living room',
  cta: 'Book a viewing',
  start: [0, EYE, 0],
  /* Positions in the rotated room: start at the photo's viewpoint facing -Z, floor at y = 0. */
  hotspots: [
    {
      id: 'dining',
      label: 'Dining',
      title: 'Dining for six',
      body: 'A table for six between built-in cabinets, with daylight from the window behind.',
      marker: [0, 1.2, -4.2],
      stand: [0, EYE, -2.6],
      look: [0, 0.8, -4.4],
    },
    {
      id: 'windows',
      label: 'Windows',
      title: 'Light on two sides',
      body: 'Full-height windows with linen sheers and lined curtains, and a glazed door to the balcony.',
      marker: [1.8, 1.6, -2.0],
      stand: [-0.9, EYE, -2.4],
      look: [2.2, 1.1, -1.6],
    },
    {
      id: 'sofa',
      label: 'Sofa',
      title: 'Room to gather',
      body: 'A deep corner sofa and a low coffee table, facing back down the room.',
      marker: [-1.4, 1.0, 0.8],
      stand: [0.4, EYE, -3.4],
      look: [-1.2, 0.6, 0.6],
    },
  ],
  splat: {
    flipYZ: false,
    colliderFlipYZ: false,
    // Atlas puts the floor at y = 0 and the photo's camera near the origin.
    // The turn lines the photo's view up with -Z.
    position: [0, 0, 0],
    rotationY: -0.6,
    scale: 1,
    // After the turn the floor spans about x -3.2..1.9, z -5.2..0.1; stay clear of the walls.
    walkBounds: { minX: -2.4, maxX: 1.4, minZ: -4.7, maxZ: 0.2 },
  },
}

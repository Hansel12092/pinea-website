/**
 * Shared, mutable scroll state written by the GSAP ScrollTriggers in App.tsx
 * and read every frame by the camera rig in Scene.tsx.
 *
 * `progress` is a float chapter index: 0 = hero, 1 = story, ... 4 = reserve.
 * A value of 1.5 means halfway between the story and menu keyframes.
 */
export type Rig = {
  progress: number
}

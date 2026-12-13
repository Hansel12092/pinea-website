import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type { Rig } from './rig'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia(REDUCED_MOTION_QUERY).matches)

  useEffect(() => {
    const mq = window.matchMedia(REDUCED_MOTION_QUERY)
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return reduced
}

/**
 * Drives the camera from scroll: each `.chapter` after the hero contributes
 * 0..1 as it scrolls from the bottom of the viewport to the top, and the sum
 * is a float chapter index that Scene.tsx interpolates keyframes with.
 * Also fades in `.reveal` elements (skipped for reduced motion).
 */
export function useScrollRig(root: RefObject<HTMLElement | null>, reducedMotion: boolean) {
  const rig = useRef<Rig>({ progress: 0 })

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger)

    const ctx = gsap.context(() => {
      const chapters = gsap.utils.toArray<HTMLElement>('.chapter')
      const partial = chapters.map(() => 0)
      const sync = () => {
        rig.current.progress = partial.reduce((sum, v) => sum + v, 0)
      }

      chapters.slice(1).forEach((el, i) => {
        const record = (self: ScrollTrigger) => {
          partial[i] = self.progress
          sync()
        }
        ScrollTrigger.create({
          trigger: el,
          start: 'top bottom',
          end: 'top top',
          onUpdate: record,
          onRefresh: record,
        })
      })

      if (!reducedMotion) {
        gsap.utils.toArray<HTMLElement>('.reveal').forEach((el) => {
          gsap.from(el, {
            y: 32,
            autoAlpha: 0,
            duration: 1.1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 90%',
              toggleActions: 'play none none reverse',
            },
          })
        })
      }
    }, root)

    // Web fonts change text height, which moves trigger positions.
    let cancelled = false
    document.fonts.ready.then(() => {
      if (!cancelled) ScrollTrigger.refresh()
    })

    return () => {
      cancelled = true
      ctx.revert()
    }
  }, [root, reducedMotion])

  return rig
}

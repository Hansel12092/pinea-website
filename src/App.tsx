import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Scene from './components/Scene'
import Overlay from './components/Overlay'
import type { Rig } from './rig'
import { useWalkSource } from './walkSource'
import './App.css'

// The walk-in (and its splat renderer) is a large download: fetch it only when opened.
const WalkIn = lazy(() => import('./components/WalkIn'))

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia(REDUCED_MOTION_QUERY).matches)

  useEffect(() => {
    const mq = window.matchMedia(REDUCED_MOTION_QUERY)
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return reduced
}

export default function App() {
  const root = useRef<HTMLDivElement>(null)
  const rig = useRef<Rig>({ progress: 0 })
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger)

    const ctx = gsap.context(() => {
      // Camera timeline: each chapter after the hero contributes 0..1 as it
      // scrolls from the bottom of the viewport to the top. The sum is a
      // float chapter index that Scene.tsx interpolates keyframes with.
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

      // Text reveals (skipped entirely for reduced motion).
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
  }, [reducedMotion])

  // Walk-in mode: only offered when a 3D file of the room is in public/models.
  // While open, lock page scroll and pause the photo scene underneath.
  const walkSource = useWalkSource()
  const [walking, setWalking] = useState(false)
  const scrollY = useRef(0)

  const enterWalk = useCallback(() => {
    scrollY.current = window.scrollY
    setWalking(true)
  }, [])
  const exitWalk = useCallback(() => setWalking(false), [])
  const reserveFromWalk = useCallback(() => {
    setWalking(false)
    requestAnimationFrame(() => document.getElementById('reserve')?.scrollIntoView())
  }, [])

  useEffect(() => {
    if (!walking) return
    const html = document.documentElement
    html.classList.add('is-walking')
    const y = scrollY.current
    return () => {
      html.classList.remove('is-walking')
      window.scrollTo(0, y)
    }
  }, [walking])

  return (
    <div ref={root}>
      <Scene rig={rig} reducedMotion={reducedMotion} active={!walking} />
      <div className="vignette" aria-hidden="true" />
      <Overlay onWalkIn={walkSource ? enterWalk : undefined} />
      {walking && walkSource && (
        <Suspense fallback={<div className="walk" aria-busy="true" />}>
          <WalkIn source={walkSource} reducedMotion={reducedMotion} onExit={exitWalk} onReserve={reserveFromWalk} />
        </Suspense>
      )}
    </div>
  )
}

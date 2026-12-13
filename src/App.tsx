import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import Scene from './components/Scene'
import Overlay from './components/Overlay'
import { PINEA_ROOM } from './rooms'
import { usePrefersReducedMotion, useScrollRig } from './useScrollRig'
import { useWalkSource } from './walkSource'
import './App.css'

// The walk-in (and its splat renderer) is a large download: fetch it only when opened.
const WalkIn = lazy(() => import('./components/WalkIn'))

export default function App() {
  const root = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const rig = useScrollRig(root, reducedMotion)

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
      <Scene room={PINEA_ROOM} rig={rig} reducedMotion={reducedMotion} active={!walking} />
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

import { lazy, Suspense, useRef } from 'react'
import Scene from './components/Scene'
import Overlay from './components/Overlay'
import { PINEA_ROOM } from './rooms'
import { PINEA_WALK } from './walks'
import { usePrefersReducedMotion, useScrollRig } from './useScrollRig'
import { useWalkIn } from './useWalkIn'
import './App.css'

// The walk-in (and its splat renderer) is a large download: fetch it only when opened.
const WalkIn = lazy(() => import('./components/WalkIn'))

export default function App() {
  const root = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const rig = useScrollRig(root, reducedMotion)
  // Walk-in mode: only offered when a 3D file of the room is in public/models.
  const walk = useWalkIn(PINEA_WALK.name, 'reserve')

  return (
    <div ref={root}>
      <Scene room={PINEA_ROOM} rig={rig} reducedMotion={reducedMotion} active={!walk.walking} />
      <div className="vignette" aria-hidden="true" />
      <Overlay onWalkIn={walk.source ? walk.enter : undefined} />
      {walk.walking && walk.source && (
        <Suspense fallback={<div className="walk" aria-busy="true" />}>
          <WalkIn
            source={walk.source}
            config={PINEA_WALK}
            reducedMotion={reducedMotion}
            onExit={walk.exit}
            onReserve={walk.cta}
          />
        </Suspense>
      )}
    </div>
  )
}

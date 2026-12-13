import { lazy, Suspense, useRef } from 'react'
import Scene from './components/Scene'
import HomeOverlay from './components/HomeOverlay'
import { HOME_ROOM } from './rooms'
import { HOME_WALK } from './walks'
import { usePrefersReducedMotion, useScrollRig } from './useScrollRig'
import { useWalkIn } from './useWalkIn'
import './App.css'

// The walk-in (and its splat renderer) is a large download: fetch it only when opened.
const WalkIn = lazy(() => import('./components/WalkIn'))

/** The concept real estate listing: one living room photo you scroll into, and a 3D room to walk around. */
export default function HomeApp() {
  const root = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const rig = useScrollRig(root, reducedMotion)
  const walk = useWalkIn(HOME_WALK.name, 'viewing')

  return (
    <div ref={root}>
      <Scene room={HOME_ROOM} rig={rig} reducedMotion={reducedMotion} active={!walk.walking} />
      <div className="vignette" aria-hidden="true" />
      <HomeOverlay onWalkIn={walk.source ? walk.enter : undefined} />
      {walk.walking && walk.source && (
        <Suspense fallback={<div className="walk" aria-busy="true" />}>
          <WalkIn
            source={walk.source}
            config={HOME_WALK}
            reducedMotion={reducedMotion}
            onExit={walk.exit}
            onReserve={walk.cta}
          />
        </Suspense>
      )}
    </div>
  )
}

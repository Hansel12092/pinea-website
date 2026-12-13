import { useRef } from 'react'
import Scene from './components/Scene'
import HomeOverlay from './components/HomeOverlay'
import { HOME_ROOM } from './rooms'
import { usePrefersReducedMotion, useScrollRig } from './useScrollRig'
import './App.css'

/** The concept real estate listing: one living room photo you scroll into. */
export default function HomeApp() {
  const root = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const rig = useScrollRig(root, reducedMotion)

  return (
    <div ref={root}>
      <Scene room={HOME_ROOM} rig={rig} reducedMotion={reducedMotion} />
      <div className="vignette" aria-hidden="true" />
      <HomeOverlay />
    </div>
  )
}

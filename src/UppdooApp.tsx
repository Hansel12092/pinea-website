import { useEffect, useRef, useState } from 'react'
import ClutchScene from './components/ClutchScene'
import ClutchOverlay, { CarryToggle, Leathers } from './components/ClutchOverlay'
import type { Carry, LeatherId } from './components/clutchModel'
import { usePrefersReducedMotion, useScrollRig } from './useScrollRig'
import './App.css'
import './product.css'
import './uppdoo.css'

/** A private pitch demo: Uppdoo's Origami Clutch as a 3D product page. */
export default function UppdooApp() {
  const root = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const rig = useScrollRig(root, reducedMotion)
  const [leather, setLeather] = useState<LeatherId>('tan')
  const [carry, setCarry] = useState<Carry>('crossbody')
  const [spinning, setSpinning] = useState(false)

  // Spin mode: lock the page scroll and let Escape close it.
  useEffect(() => {
    if (!spinning) return
    const html = document.documentElement
    html.classList.add('is-spinning')
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSpinning(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      html.classList.remove('is-spinning')
      window.removeEventListener('keydown', onKey)
    }
  }, [spinning])

  return (
    <div ref={root}>
      <ClutchScene rig={rig} reducedMotion={reducedMotion} leather={leather} carry={carry} spinning={spinning} />
      <div className="vignette" aria-hidden="true" />
      <ClutchOverlay
        leather={leather}
        onLeather={setLeather}
        carry={carry}
        onCarry={setCarry}
        onSpin={() => setSpinning(true)}
      />
      {spinning && (
        <div className="spin-hud">
          <div className="walk-bar">
            <span className="walk-brand">Origami Clutch</span>
            <div className="walk-bar__actions">
              <button type="button" className="btn btn--small" onClick={() => setSpinning(false)}>
                Back to the page
              </button>
            </div>
          </div>
          <p className="walk-hint">Drag to turn it · Pinch or scroll to zoom</p>
          <div className="spin-hud__colours">
            <Leathers leather={leather} onChange={setLeather} />
            <CarryToggle carry={carry} onChange={setCarry} />
          </div>
        </div>
      )}
    </div>
  )
}

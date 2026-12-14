import { useEffect, useRef, useState } from 'react'
import ProductScene from './components/ProductScene'
import type { Colourway } from './components/ProductScene'
import ProductOverlay, { Swatches } from './components/ProductOverlay'
import { usePrefersReducedMotion, useScrollRig } from './useScrollRig'
import './App.css'
import './product.css'

/** The concept product page: a sneaker you scroll around, recolour, and spin yourself. */
export default function ProductApp() {
  const root = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const rig = useScrollRig(root, reducedMotion)
  const [colourway, setColourway] = useState<Colourway>('midnight')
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
      <ProductScene rig={rig} reducedMotion={reducedMotion} colourway={colourway} spinning={spinning} />
      <div className="vignette" aria-hidden="true" />
      <ProductOverlay colourway={colourway} onColourway={setColourway} onSpin={() => setSpinning(true)} />
      {spinning && (
        <div className="spin-hud">
          <div className="walk-bar">
            <span className="walk-brand">Runner 01</span>
            <div className="walk-bar__actions">
              <button type="button" className="btn btn--small" onClick={() => setSpinning(false)}>
                Back to the page
              </button>
            </div>
          </div>
          <p className="walk-hint">Drag to turn it · Pinch or scroll to zoom</p>
          <div className="spin-hud__colours">
            <Swatches colourway={colourway} onChange={setColourway} />
          </div>
        </div>
      )}
    </div>
  )
}

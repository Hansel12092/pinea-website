import { useEffect, useMemo, useRef, useState } from 'react'
import DemoScene from './components/DemoScene'
import DemoOverlay, { Choices } from './components/DemoOverlay'
import { findLead } from './demo/leads'
import { usePrefersReducedMotion, useScrollRig } from './useScrollRig'
import './App.css'
import './product.css'
import './uppdoo.css'

/**
 * A private pitch demo, one per lead: /demo/?for=<slug> shows that lead's
 * product in 3D, in their real colours and finishes, linking to their store.
 */
export default function DemoApp() {
  const lead = useMemo(() => findLead(new URLSearchParams(window.location.search).get('for')), [])
  const root = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const rig = useScrollRig(root, reducedMotion)
  const [colour, setColour] = useState(lead.colours.options[0].id)
  const [finish, setFinish] = useState(lead.finish?.options[0].id ?? '')
  const [spinning, setSpinning] = useState(false)

  const look = useMemo(
    () => ({
      ...lead.colours.options.find((o) => o.id === colour)?.look,
      ...lead.finish?.options.find((o) => o.id === finish)?.look,
    }),
    [lead, colour, finish],
  )

  useEffect(() => {
    document.title = `${lead.product} in 3D · a concept for ${lead.brand}`
  }, [lead])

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

  const choices = { lead, colour, onColour: setColour, finish, onFinish: setFinish }

  return (
    <div ref={root}>
      <DemoScene rig={rig} reducedMotion={reducedMotion} lead={lead} look={look} spinning={spinning} />
      <div className="vignette" aria-hidden="true" />
      <DemoOverlay {...choices} onSpin={() => setSpinning(true)} />
      {spinning && (
        <div className="spin-hud">
          <div className="walk-bar">
            <span className="walk-brand">{lead.product}</span>
            <div className="walk-bar__actions">
              <button type="button" className="btn btn--small" onClick={() => setSpinning(false)}>
                Back to the page
              </button>
            </div>
          </div>
          <p className="walk-hint">Drag to turn it · Pinch or scroll to zoom</p>
          <div className="spin-hud__colours">
            <Choices {...choices} />
          </div>
        </div>
      )}
    </div>
  )
}

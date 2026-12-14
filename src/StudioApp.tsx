import { useEffect, useMemo, useRef, useState } from 'react'
import StudioScene from './components/StudioScene'
import { ITEMS } from './studio/items'
import type { Item } from './studio/items'
import type { Option } from './demo/leads'
import { usePrefersReducedMotion, useScrollRig } from './useScrollRig'
import './App.css'
import './product.css'
import './uppdoo.css'
import './studio.css'

const EMAIL = 'tanghansel@gmail.com'
const CALL = `mailto:${EMAIL}?subject=${encodeURIComponent('15-minute call about 3D product pages')}`
const BASE = import.meta.env.BASE_URL
const YEAR = new Date().getFullYear()

const SITES = [
  {
    href: BASE,
    image: `${BASE}studio/restaurant.jpg`,
    kind: 'Restaurant',
    name: 'Pinea',
    body: 'One interior render turned into a dining room you scroll into, with the menu and bookings on the way.',
  },
  {
    href: `${BASE}home/`,
    image: `${BASE}studio/home.jpg`,
    kind: 'Real estate',
    name: 'Home listing',
    body: 'One listing photo turned into a home buyers can step inside before they book a viewing.',
  },
  {
    href: `${BASE}product/`,
    image: `${BASE}studio/product.jpg`,
    kind: 'Product launch',
    name: 'Sneaker page',
    body: 'A launch page where the product turns, zooms and recolours as you scroll.',
  },
]

const OFFER = [
  { n: '01', title: '30 days free.', body: 'I add the viewer to one of your live product pages at no cost for a month.' },
  { n: '02', title: 'You judge it on your numbers.', body: 'Watch your own add-to-cart, enquiries and sales on that page.' },
  { n: '03', title: 'No result, no charge.', body: "If it doesn't earn its place, I take it out and you owe nothing." },
]

const STEPS = [
  { n: '01', title: 'Photograph', body: 'I photograph one piece all the way round, or send you simple instructions. In Richmond, I can come to you.' },
  { n: '02', title: 'Build', body: 'I build the 3D model with every finish and size you sell, with the grain, stitching and metal visible up close.' },
  { n: '03', title: 'Drop in', body: 'It slots into your Shopify, Squarespace or custom product page as one embed. Theme, cart and checkout stay as they are.' },
  { n: '04', title: 'Measure', body: 'Thirty days on your real traffic. Keep it if the numbers say so.' },
]

function Swatches({ label, options, value, onChange }: { label: string; options: Option[]; value: string; onChange: (id: string) => void }) {
  if (options.length < 2) return null
  return (
    <div className="studio-option">
      <span className="studio-option__label">
        {label}: <b>{options.find((o) => o.id === value)?.name}</b>
      </span>
      <div className="swatches" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={o.id === value}
            aria-label={o.name}
            title={o.name}
            className={`swatch${o.id === value ? ' is-active' : ''}`}
            onClick={() => onChange(o.id)}
          >
            <i style={{ background: o.swatch }} />
          </button>
        ))}
      </div>
    </div>
  )
}

export default function StudioApp() {
  const root = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  // The rig only drives the .reveal fade-ins here; the camera follows the picker.
  useScrollRig(root, reducedMotion)
  const [item, setItem] = useState<Item>(ITEMS[0])
  const [colour, setColour] = useState(ITEMS[0].colours.options[0].id)
  const [finish, setFinish] = useState(ITEMS[0].finish?.options[0].id ?? '')
  const [closeUp, setCloseUp] = useState(false)
  const [spinning, setSpinning] = useState(false)
  const [onStage, setOnStage] = useState(true)

  const pick = (next: Item) => {
    setItem(next)
    setColour(next.colours.options[0].id)
    setFinish(next.finish?.options[0].id ?? '')
    setCloseUp(false)
  }

  const look = useMemo(
    () => ({
      ...item.colours.options.find((o) => o.id === colour)?.look,
      ...item.finish?.options.find((o) => o.id === finish)?.look,
    }),
    [item, colour, finish],
  )

  // Stop rendering the 3D scene once the solid sections cover it.
  useEffect(() => {
    const stage = document.getElementById('stage')
    if (!stage) return
    const io = new IntersectionObserver(([entry]) => setOnStage(entry.isIntersecting))
    io.observe(stage)
    return () => io.disconnect()
  }, [])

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

  const options = (
    <>
      <Swatches label={item.colours.label} options={item.colours.options} value={colour} onChange={setColour} />
      {item.finish && <Swatches label={item.finish.label} options={item.finish.options} value={finish} onChange={setFinish} />}
    </>
  )

  return (
    <div ref={root}>
      <StudioScene item={item} look={look} closeUp={closeUp} reducedMotion={reducedMotion} spinning={spinning} active={onStage} />
      <div className="vignette" aria-hidden="true" />

      <header className="nav">
        <a className="nav__brand" href="#top">
          Hansel <span className="nav__tag">3D web · Richmond BC</span>
        </a>
        <nav className="nav__links" aria-label="Sections">
          <a href="#showroom">Showroom</a>
          <a href="#sites">Sites</a>
          <a href="#offer">Offer</a>
          <a href="#process">Process</a>
        </nav>
        <a className="btn btn--small btn--primary" href="#contact">
          Book a call
        </a>
      </header>

      <main className="overlay">
        <div id="stage">
          <section className="chapter chapter--hero align-left" id="top">
            <div className="panel panel--bare">
              <p className="eyebrow reveal">Hansel · 3D web developer · Richmond BC</p>
              <h1 className="display reveal">
                Let shoppers
                <br />
                <em>pick it up.</em>
              </h1>
              <p className="lede reveal">
                I turn your products into real-time 3D that customers can spin, zoom into and restyle, on the product page you
                already have. No app to install, no rebuild.
              </p>
              <div className="actions reveal">
                <a className="btn btn--primary" href="#showroom">
                  Try the showroom
                </a>
                <a className="btn btn--ghost" href="#offer">
                  See the offer
                </a>
              </div>
              <dl className="stats reveal">
                <div className="stat">
                  <dt>apps to install</dt>
                  <dd>0</dd>
                </div>
                <div className="stat">
                  <dt>model, every finish</dt>
                  <dd>1</dd>
                </div>
                <div className="stat">
                  <dt>day free trial</dt>
                  <dd>30</dd>
                </div>
              </dl>
            </div>
            <a className="scroll-cue" href="#showroom" aria-label="Scroll to the showroom">
              <span>Scroll to the showroom</span>
              <i aria-hidden="true" />
            </a>
          </section>

          <section className="chapter align-left" id="showroom">
            <div className="panel studio-panel">
              <p className="eyebrow">The showroom · live 3D</p>
              <h2 className="heading">
                Pick a product. <em>Then pick it up.</em>
              </h2>
              <div className="studio-picker" role="tablist" aria-label="Products">
                {ITEMS.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    role="tab"
                    aria-selected={it.id === item.id}
                    className={`studio-tile${it.id === item.id ? ' is-active' : ''}`}
                    onClick={() => pick(it)}
                  >
                    <span>{it.category}</span>
                    {it.name}
                  </button>
                ))}
              </div>
              <h3 className="studio-name">{item.name}</h3>
              <p className="body">{closeUp ? item.closeUp : item.blurb}</p>
              {options}
              <div className="actions">
                <button type="button" className="btn btn--primary" onClick={() => setSpinning(true)}>
                  Spin it yourself
                </button>
                <button type="button" className="btn btn--ghost" aria-pressed={closeUp} onClick={() => setCloseUp((v) => !v)}>
                  {closeUp ? 'Step back' : 'Get close'}
                </button>
              </div>
              <p className="fine">Concept studies, built from public product photos. Not client work.</p>
            </div>
          </section>
        </div>

        <div className="studio-solid">
          <section className="studio-section" id="sites">
            <p className="eyebrow reveal">Whole sites, too</p>
            <h2 className="heading reveal">
              Scroll into the place, <em>not just the product.</em>
            </h2>
            <div className="studio-sites">
              {SITES.map((s) => (
                <a key={s.name} className="studio-site reveal" href={s.href} target="_blank" rel="noreferrer">
                  <img src={s.image} alt={`${s.name} demo`} loading="lazy" width={800} height={500} />
                  <span className="studio-site__kind">{s.kind}</span>
                  <span className="studio-site__name">{s.name} ↗</span>
                  <span className="studio-site__body">{s.body}</span>
                </a>
              ))}
            </div>
          </section>

          <section className="studio-section" id="offer">
            <p className="eyebrow reveal">The offer</p>
            <h2 className="heading reveal">
              An upgrade, <em>not a rebuild.</em>
            </h2>
            <p className="body reveal studio-narrow">
              Your theme, cart and checkout stay exactly as they are. The 3D viewer sits beside or in place of your photo
              gallery, and follows the options shoppers pick.
            </p>
            <ol className="studio-rows">
              {OFFER.map((o) => (
                <li key={o.n} className="reveal">
                  <span className="studio-rows__n">{o.n}</span>
                  <b>{o.title}</b> <span className="studio-rows__body">{o.body}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="studio-section" id="process">
            <p className="eyebrow reveal">How it works</p>
            <h2 className="heading reveal">
              From one product <em>to a page that sells it.</em>
            </h2>
            <ol className="studio-steps">
              {STEPS.map((s) => (
                <li key={s.n} className="reveal">
                  <span className="studio-rows__n">{s.n}</span>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="studio-section studio-contact" id="contact">
            <p className="eyebrow reveal">Next step</p>
            <h2 className="display reveal">
              Worth a <em>15-minute call?</em>
            </h2>
            <p className="lede reveal">
              Tell me which product sells best. I&rsquo;ll build a free preview of it in 3D before we talk.
            </p>
            {/* No fade on the call to action: at the foot of the page it may never scroll far enough to trigger. */}
            <div className="actions">
              <a className="btn btn--primary" href={CALL}>
                Email Hansel
              </a>
              <a className="btn btn--ghost" href="#showroom">
                Back to the showroom
              </a>
            </div>
            <p className="studio-email">
              <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            </p>
          </section>

          <footer className="site-footer studio-footer">
            <span>© {YEAR} Hansel · 3D web development · Richmond BC</span>
            <span>Showroom products are unaffiliated concept studies built from public photos.</span>
          </footer>
        </div>
      </main>

      {spinning && (
        <div className="spin-hud">
          <div className="walk-bar">
            <span className="walk-brand">{item.name}</span>
            <div className="walk-bar__actions">
              <button type="button" className="btn btn--small" onClick={() => setSpinning(false)}>
                Back to the page
              </button>
            </div>
          </div>
          <p className="walk-hint">Drag to turn it · Pinch or scroll to zoom</p>
          <div className="spin-hud__colours">{options}</div>
        </div>
      )}
    </div>
  )
}

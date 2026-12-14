import { useState } from 'react'
import type { Colourway } from './ProductScene'

const CONTACT = 'mailto:tanghansel@gmail.com?subject=3D%20product%20page'
const MODEL_PAGE =
  'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/MaterialsVariantsShoe'

const COLOURWAYS: { id: Colourway; name: string; swatch: string }[] = [
  { id: 'midnight', name: 'Midnight', swatch: '#2f6db5' },
  { id: 'beach', name: 'Beach', swatch: '#c9a3a0' },
  { id: 'street', name: 'Street', swatch: 'linear-gradient(135deg, #1d1e21 55%, #e8505b 55%)' },
]

const SIZES = ['7', '8', '9', '10', '11', '12']

const SPECS = [
  { value: '268', label: 'grams' },
  { value: '8', label: 'mm drop' },
  { value: '3', label: 'colourways' },
  { value: '100', label: 'day returns' },
]

type SwatchProps = { colourway: Colourway; onChange: (c: Colourway) => void }

export function Swatches({ colourway, onChange }: SwatchProps) {
  return (
    <div className="swatches" role="radiogroup" aria-label="Colourway">
      {COLOURWAYS.map((c) => (
        <button
          key={c.id}
          type="button"
          role="radio"
          aria-checked={colourway === c.id}
          className={`swatch${colourway === c.id ? ' is-active' : ''}`}
          onClick={() => onChange(c.id)}
        >
          <i style={{ background: c.swatch }} aria-hidden="true" />
          <span>{c.name}</span>
        </button>
      ))}
    </div>
  )
}

function BuyBox({ colourway }: { colourway: Colourway }) {
  const [size, setSize] = useState<string | null>(null)
  const [added, setAdded] = useState(false)
  const name = COLOURWAYS.find((c) => c.id === colourway)?.name

  if (added) {
    return (
      <div className="form-done" role="status">
        <p className="form-done__title">
          Runner 01, {name}, US {size}.
        </p>
        <p>
          This is a concept store for a 3D web demo, so nothing was added. On your site, this
          button would go straight to your cart.
        </p>
        <button type="button" className="btn btn--ghost" onClick={() => setAdded(false)}>
          Start over
        </button>
      </div>
    )
  }

  return (
    <div className="buy">
      <p className="buy__label">Size (US)</p>
      <div className="sizes" role="radiogroup" aria-label="Size">
        {SIZES.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={size === s}
            className={`size${size === s ? ' is-active' : ''}`}
            onClick={() => setSize(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <button type="button" className="btn btn--primary buy__add" disabled={!size} onClick={() => setAdded(true)}>
        {size ? 'Add to bag · $165' : 'Pick a size'}
      </button>
    </div>
  )
}

type Props = {
  colourway: Colourway
  onColourway: (c: Colourway) => void
  onSpin: () => void
}

export default function ProductOverlay({ colourway, onColourway, onSpin }: Props) {
  return (
    <>
      <header className="nav">
        <a className="nav__brand" href="#top">
          Runner 01
        </a>
        <nav className="nav__links" aria-label="Sections">
          <a href="#grip">Sole</a>
          <a href="#upper">Upper</a>
          <a href="#colours">Colours</a>
          <button type="button" className="nav__walk" onClick={onSpin}>
            Spin it
          </button>
        </nav>
        <a className="btn btn--small btn--primary" href="#buy">
          Buy · $165
        </a>
      </header>

      <main className="overlay">
        {/* 0 · Hero: three-quarter view */}
        <section className="chapter chapter--hero align-left" id="top">
          <div className="panel panel--bare">
            <p className="eyebrow reveal">Concept product · Everyday runner</p>
            <h1 className="display reveal">
              Runner 01.
              <br />
              <em>Built to be looked at.</em>
            </h1>
            <p className="lede reveal">
              A light knit runner on a cushioned sole. Scroll to take it apart, or spin it
              around yourself.
            </p>
            <div className="actions reveal">
              <a className="btn btn--primary" href="#buy">
                Buy · $165
              </a>
              <button type="button" className="btn btn--ghost" onClick={onSpin}>
                Spin it yourself
              </button>
            </div>
          </div>
          <a className="scroll-cue" href="#grip" aria-label="Scroll to the sole">
            <span>Scroll to explore</span>
            <i aria-hidden="true" />
          </a>
        </section>

        {/* 1 · Grip: from below */}
        <section className="chapter align-right" id="grip">
          <div className="panel">
            <p className="eyebrow reveal">01 · The sole</p>
            <h2 className="heading reveal">Soft from the first step.</h2>
            <p className="body reveal">
              A cushioned foam sole that flexes at the forefoot, so the shoe bends with your
              foot and stays soft for a full day on your feet.
            </p>
            <dl className="stats reveal">
              {SPECS.map((s) => (
                <div key={s.label} className="stat">
                  <dt>{s.label}</dt>
                  <dd>{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* 2 · Upper: close in on the knit */}
        <section className="chapter align-left" id="upper">
          <div className="panel">
            <p className="eyebrow reveal">02 · The upper</p>
            <h2 className="heading reveal">One piece of breathable knit.</h2>
            <p className="body reveal">
              Woven in one piece with no seams to rub, firmer at the heel and softer over the
              toes.
            </p>
          </div>
        </section>

        {/* 3 · Fit: from above */}
        <section className="chapter align-right" id="fit">
          <div className="panel">
            <p className="eyebrow reveal">03 · The fit</p>
            <h2 className="heading reveal">Locked in, never tight.</h2>
            <p className="body reveal">
              Flat laces through a padded tongue spread the pressure across the top of your
              foot.
            </p>
          </div>
        </section>

        {/* 4 · Colourways: pick one and the 3D shoe changes */}
        <section className="chapter align-left" id="colours">
          <div className="panel">
            <p className="eyebrow reveal">04 · Colourways</p>
            <h2 className="heading reveal">Pick your colour.</h2>
            <p className="body reveal">
              Tap a colourway and the shoe changes in front of you. On your site, every option
              you sell can work like this.
            </p>
            <div className="reveal">
              <Swatches colourway={colourway} onChange={onColourway} />
            </div>
          </div>
        </section>

        {/* 5 · Buy */}
        <section className="chapter chapter--reserve align-left" id="buy">
          <div className="panel">
            <p className="eyebrow reveal">05 · Get yours</p>
            <h2 className="heading reveal">Runner 01 · $165</h2>
            <div className="reveal">
              <Swatches colourway={colourway} onChange={onColourway} />
            </div>
            <div className="reveal">
              <BuyBox colourway={colourway} />
            </div>
            <dl className="info reveal">
              <div>
                <dt>Want this for your products?</dt>
                <dd>
                  <a href={CONTACT}>tanghansel@gmail.com</a>
                </dd>
              </div>
            </dl>
          </div>
          <footer className="site-footer">
            <span>
              Concept product · 3D model:{' '}
              <a href={MODEL_PAGE} target="_blank" rel="noreferrer">
                Shopify, CC BY 4.0
              </a>
            </span>
            <span>
              3D web demo by Hansel · <a href={CONTACT}>Get one for your products</a>
            </span>
          </footer>
        </section>
      </main>
    </>
  )
}

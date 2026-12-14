import { LEATHERS } from './clutchModel'
import type { Carry, LeatherId } from './clutchModel'

const CONTACT = 'mailto:tanghansel@gmail.com?subject=3D%20Origami%20Clutch'
const STORE = 'https://uppdoo.com/products/'

const SPECS = [
  { value: '22.5', label: 'cm wide' },
  { value: '15', label: 'cm tall' },
  { value: '4', label: 'cm deep' },
  { value: '7', label: 'leathers' },
]

type LeatherProps = { leather: LeatherId; onChange: (l: LeatherId) => void }

export function Leathers({ leather, onChange }: LeatherProps) {
  return (
    <div className="swatches" role="radiogroup" aria-label="Leather colour">
      {LEATHERS.map((l) => (
        <button
          key={l.id}
          type="button"
          role="radio"
          aria-checked={leather === l.id}
          className={`swatch${leather === l.id ? ' is-active' : ''}`}
          onClick={() => onChange(l.id)}
        >
          <i style={{ background: l.swatch }} aria-hidden="true" />
          <span>{l.name}</span>
        </button>
      ))}
    </div>
  )
}

type CarryProps = { carry: Carry; onChange: (c: Carry) => void }

export function CarryToggle({ carry, onChange }: CarryProps) {
  return (
    <div className="swatches carry" role="radiogroup" aria-label="How to carry it">
      {(['clutch', 'crossbody'] as const).map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={carry === c}
          className={`swatch swatch--text${carry === c ? ' is-active' : ''}`}
          onClick={() => onChange(c)}
        >
          <span>{c === 'clutch' ? 'Clutch' : 'Crossbody'}</span>
        </button>
      ))}
    </div>
  )
}

type Props = {
  leather: LeatherId
  onLeather: (l: LeatherId) => void
  carry: Carry
  onCarry: (c: Carry) => void
  onSpin: () => void
}

export default function ClutchOverlay({ leather, onLeather, carry, onCarry, onSpin }: Props) {
  const current = LEATHERS.find((l) => l.id === leather) ?? LEATHERS[0]
  return (
    <>
      <header className="nav">
        <a className="nav__brand" href="#top">
          Origami Clutch <span className="nav__tag">3D concept for Uppdoo</span>
        </a>
        <nav className="nav__links" aria-label="Sections">
          <a href="#pattern">Pattern</a>
          <a href="#back">Back</a>
          <a href="#leathers">Leathers</a>
          <button type="button" className="nav__walk" onClick={onSpin}>
            Spin it
          </button>
        </nav>
        <a className="btn btn--small btn--primary" href="#page">
          Your page
        </a>
      </header>

      <main className="overlay">
        {/* 0 · Hero */}
        <section className="chapter chapter--hero align-left" id="top">
          <div className="panel panel--bare">
            <p className="eyebrow reveal">Uppdoo Design Studio · Handmade in Toronto</p>
            <h1 className="display reveal">
              Origami Clutch.
              <br />
              <em>Now in 3D.</em>
            </h1>
            <p className="lede reveal">
              Your clutch, rendered live in the browser. Scroll to look closer, switch between
              all seven leathers, or pick it up and turn it yourself.
            </p>
            <div className="actions reveal">
              <button type="button" className="btn btn--primary" onClick={onSpin}>
                Spin it yourself
              </button>
              <a className="btn btn--ghost" href="#leathers">
                See all seven leathers
              </a>
            </div>
          </div>
          <a className="scroll-cue" href="#pattern" aria-label="Scroll to the pattern">
            <span>Scroll to explore</span>
            <i aria-hidden="true" />
          </a>
        </section>

        {/* 1 · The triangles */}
        <section className="chapter align-right" id="pattern">
          <div className="panel">
            <p className="eyebrow reveal">01 · The pattern</p>
            <h2 className="heading reveal">Folded from leather scraps.</h2>
            <p className="body reveal">
              Precision-cut triangles of repurposed leather, stitched into a pattern inspired by
              Japanese paper folding. Every piece is a slightly different tone, so no two bags
              match.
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

        {/* 2 · Hardware */}
        <section className="chapter align-left" id="hardware">
          <div className="panel">
            <p className="eyebrow reveal">02 · The hardware</p>
            <h2 className="heading reveal">Solid brass, vintage finish.</h2>
            <p className="body reveal">
              Japanese brass zips and rings, close enough to see in 3D. Shoppers can zoom right
              in on the details a photo flattens out.
            </p>
          </div>
        </section>

        {/* 3 · The back */}
        <section className="chapter align-right" id="back">
          <div className="panel">
            <p className="eyebrow reveal">03 · The back</p>
            <h2 className="heading reveal">A pocket for your keys.</h2>
            <p className="body reveal">
              An outside zip pocket for your phone or keys. Inside: a full lining with a slip
              pocket and a zipped pocket.
            </p>
          </div>
        </section>

        {/* 4 · Leathers */}
        <section className="chapter align-left" id="leathers">
          <div className="panel">
            <p className="eyebrow reveal">04 · Seven leathers</p>
            <h2 className="heading reveal">From Tan to Oxblood.</h2>
            <p className="body reveal">
              Italian vegetable-tanned leather, dyed by hand. Tap a colour and the bag changes in
              front of you, from one 3D model.
            </p>
            <div className="reveal">
              <Leathers leather={leather} onChange={onLeather} />
            </div>
          </div>
        </section>

        {/* 5 · Clutch or crossbody */}
        <section className="chapter align-right" id="carry">
          <div className="panel">
            <p className="eyebrow reveal">05 · Two ways to carry</p>
            <h2 className="heading reveal">Clutch or crossbody.</h2>
            <p className="body reveal">
              Carry it in your hand, or clip on the adjustable strap (20 to 25 inch drop) and wear
              it across your body.
            </p>
            <div className="reveal">
              <CarryToggle carry={carry} onChange={onCarry} />
            </div>
          </div>
        </section>

        {/* 6 · The pitch */}
        <section className="chapter chapter--reserve align-left" id="page">
          <div className="panel">
            <p className="eyebrow reveal">06 · On uppdoo.com</p>
            <h2 className="heading reveal">
              Your product page, <em>upgraded.</em>
            </h2>
            <p className="body reveal">
              This viewer slots into your existing Shopify product page, beside or in place of the
              photo gallery. Your theme, cart and checkout stay exactly as they are.
            </p>
            <div className="reveal">
              <Leathers leather={leather} onChange={onLeather} />
            </div>
            <div className="actions reveal">
              <a className="btn btn--primary" href={`${STORE}${current.handle}`} target="_blank" rel="noreferrer">
                {current.name} on uppdoo.com · $245
              </a>
              <a className="btn btn--ghost" href={CONTACT}>
                Talk to Hansel
              </a>
            </div>
            <p className="fine reveal">
              A quick preview built from your product photos and published measurements. A short
              photo scan of one bag makes every stitch exact.
            </p>
          </div>
          <footer className="site-footer">
            <span>
              A concept by Hansel for Uppdoo Design Studio. Not an Uppdoo page: nothing is sold
              here. Product details from uppdoo.com.
            </span>
            <span>
              <a href={CONTACT}>tanghansel@gmail.com</a>
            </span>
          </footer>
        </section>
      </main>
    </>
  )
}

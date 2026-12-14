import type { Lead, Option } from '../demo/leads'

const CONTACT = 'mailto:tanghansel@gmail.com?subject=3D%20product%20demo'

type OptionsProps = { label: string; options: Option[]; value: string; onChange: (id: string) => void; text?: boolean }

export function Options({ label, options, value, onChange, text }: OptionsProps) {
  if (options.length < 2) return null
  return (
    <div className="swatches" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          className={`swatch${text ? ' swatch--text' : ''}${value === o.id ? ' is-active' : ''}`}
          onClick={() => onChange(o.id)}
        >
          {!text && <i style={{ background: o.swatch }} aria-hidden="true" />}
          <span>{o.name}</span>
        </button>
      ))}
    </div>
  )
}

type Props = {
  lead: Lead
  colour: string
  onColour: (id: string) => void
  finish: string
  onFinish: (id: string) => void
  onSpin: () => void
}

export function Choices({ lead, colour, onColour, finish, onFinish }: Omit<Props, 'onSpin'>) {
  return (
    <>
      <Options label={lead.colours.label} options={lead.colours.options} value={colour} onChange={onColour} />
      {lead.finish && (
        <Options
          label={lead.finish.label}
          options={lead.finish.options}
          value={finish}
          onChange={onFinish}
          text={lead.shape === 'table'}
        />
      )}
    </>
  )
}

export default function DemoOverlay(props: Props) {
  const { lead, colour, onSpin } = props
  const current = lead.colours.options.find((o) => o.id === colour) ?? lead.colours.options[0]
  const link = current.url ?? lead.url
  const hasChoices = lead.colours.options.length > 1 || !!lead.finish
  const cta = lead.price ? `${current.name} on ${lead.domain} · ${lead.price}` : `See it on ${lead.domain}`

  return (
    <>
      <header className="nav">
        <a className="nav__brand" href="#top">
          {lead.product} <span className="nav__tag">3D concept for {lead.brand}</span>
        </a>
        <nav className="nav__links" aria-label="Sections">
          <a href="#story">Story</a>
          <a href="#detail">Detail</a>
          <a href="#options">{hasChoices ? lead.colours.label : 'Angles'}</a>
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
            <p className="eyebrow reveal">
              {lead.brand} · {lead.place}
            </p>
            <h1 className="display reveal">
              {lead.product}.
              <br />
              <em>Now in 3D.</em>
            </h1>
            <p className="lede reveal">
              Rendered live in the browser. Scroll to look closer{hasChoices ? ', switch the options' : ''}, or pick it up and turn
              it yourself.
            </p>
            <div className="actions reveal">
              <button type="button" className="btn btn--primary" onClick={onSpin}>
                Spin it yourself
              </button>
              <a className="btn btn--ghost" href="#options">
                {hasChoices ? `See every ${lead.colours.label.toLowerCase()}` : 'See every angle'}
              </a>
            </div>
          </div>
          <a className="scroll-cue" href="#story" aria-label="Scroll to the story">
            <span>Scroll to explore</span>
            <i aria-hidden="true" />
          </a>
        </section>

        {/* 1 · Story */}
        <section className="chapter align-right" id="story">
          <div className="panel">
            <p className="eyebrow reveal">{lead.story.eyebrow}</p>
            <h2 className="heading reveal">{lead.story.heading}</h2>
            <p className="body reveal">{lead.story.body}</p>
            <dl className="stats reveal">
              {lead.facts.map((s) => (
                <div key={s.label} className="stat">
                  <dt>{s.label}</dt>
                  <dd>{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* 2 · Detail */}
        <section className="chapter align-left" id="detail">
          <div className="panel">
            <p className="eyebrow reveal">{lead.detail.eyebrow}</p>
            <h2 className="heading reveal">{lead.detail.heading}</h2>
            <p className="body reveal">{lead.detail.body}</p>
          </div>
        </section>

        {/* 3 · Every angle */}
        <section className="chapter align-right" id="angles">
          <div className="panel">
            <p className="eyebrow reveal">03 · Every angle</p>
            <h2 className="heading reveal">Turn it, don&rsquo;t just look at it.</h2>
            <p className="body reveal">
              The back, the sides, the underside: every view a photo shoot leaves out, from one 3D model that runs on any phone
              or laptop, with no app.
            </p>
          </div>
        </section>

        {/* 4 · Options */}
        <section className="chapter align-left" id="options">
          <div className="panel">
            <p className="eyebrow reveal">04 · {lead.colours.label}</p>
            <h2 className="heading reveal">{lead.colours.heading}</h2>
            <p className="body reveal">{lead.colours.body}</p>
            <div className="reveal choices">
              <Choices {...props} />
            </div>
          </div>
        </section>

        {/* 5 · The pitch */}
        <section className="chapter chapter--reserve align-right" id="page">
          <div className="panel">
            <p className="eyebrow reveal">05 · On {lead.domain}</p>
            <h2 className="heading reveal">
              Your product page, <em>upgraded.</em>
            </h2>
            <p className="body reveal">
              This viewer slots into your existing {lead.platform} product page, beside or in place of the photo gallery. Your
              site, cart and checkout stay exactly as they are.
            </p>
            <div className="reveal choices">
              <Choices {...props} />
            </div>
            <div className="actions reveal">
              <a className="btn btn--primary" href={link} target="_blank" rel="noreferrer">
                {cta}
              </a>
              <a className="btn btn--ghost" href={CONTACT}>
                Talk to Hansel
              </a>
            </div>
            <p className="fine reveal">
              A quick preview built from {lead.brand}&rsquo;s product photos and published details. A short photo scan of the
              real piece makes every detail exact.
            </p>
          </div>
          <footer className="site-footer">
            <span>
              A concept by Hansel for {lead.brand}. Not a {lead.brand} page: nothing is sold here. Product details from{' '}
              {lead.domain}.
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

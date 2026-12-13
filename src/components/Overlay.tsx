import { useState } from 'react'
import type { FormEvent } from 'react'

const DISHES = [
  { name: 'Grilled octopus', note: 'smoked paprika, fava purée, capers', price: '24' },
  { name: 'Burrata', note: 'heirloom tomatoes, basil oil, sourdough', price: '19' },
  { name: 'Charred prawns', note: 'garlic, chili, lemon', price: '26' },
  { name: 'Whole sea bream', note: 'salsa verde, grilled lemon, for two', price: '58', tag: 'Most loved' },
  { name: 'Lamb shoulder', note: 'slow roasted, yogurt, pomegranate', price: '42' },
  { name: 'Wild mushroom orzo', note: 'pecorino, thyme', price: '28' },
  { name: 'Olive oil cake', note: 'blood orange, mascarpone', price: '12' },
]

const STATS = [
  { value: '14', label: 'house cocktails' },
  { value: '120', label: 'wines' },
  { value: '12', label: 'bar seats' },
  { value: '6pm', label: 'aperitivo hour' },
]

const SPACES = [
  {
    title: 'The lounge',
    body: 'Deep sofas and leather poufs under rattan lanterns, made for a slow aperitivo.',
  },
  {
    title: 'The dining room',
    body: 'Walnut tables beneath a floating timber ceiling, seating up to ninety.',
  },
  {
    title: 'The terrace',
    body: 'Stone pines, the sculpture and the sea beyond. Heated through winter.',
  },
]

function ReservationForm() {
  const [sentTo, setSentTo] = useState<string | null>(null)

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setSentTo(String(data.get('name') ?? '').trim() || 'friend')
  }

  if (sentTo) {
    return (
      <div className="form-done" role="status">
        <p className="form-done__title">Thank you, {sentTo}.</p>
        <p>
          Pinea is a concept restaurant for a 3D web demo, so no booking was made. On your
          site, this is where the real confirmation would appear.
        </p>
        <button type="button" className="btn btn--ghost" onClick={() => setSentTo(null)}>
          Start over
        </button>
      </div>
    )
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      <label className="field field--wide">
        <span>Name</span>
        <input name="name" type="text" autoComplete="name" required />
      </label>
      <label className="field field--wide">
        <span>Email</span>
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label className="field">
        <span>Date</span>
        <input name="date" type="date" required />
      </label>
      <label className="field">
        <span>Sitting</span>
        <select name="time" defaultValue="18:30">
          <option value="12:30">Lunch, 12:30</option>
          <option value="18:30">Sunset, 18:30</option>
          <option value="20:30">Dinner, 20:30</option>
        </select>
      </label>
      <label className="field">
        <span>Guests</span>
        <select name="guests" defaultValue="2">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="btn btn--primary form__submit">
        Request a table
      </button>
    </form>
  )
}

/** onWalkIn is only given when there is a 3D file to walk through; without it the walk-in buttons are hidden. */
export default function Overlay({ onWalkIn }: { onWalkIn?: () => void }) {
  return (
    <>
      <header className="nav">
        <a className="nav__brand" href="#top">
          Pinea
        </a>
        <nav className="nav__links" aria-label="Sections">
          <a href="#bar">Bar</a>
          <a href="#menu">Menu</a>
          <a href="#terrace">Terrace</a>
          {onWalkIn && (
            <button type="button" className="nav__walk" onClick={onWalkIn}>
              Walk inside
            </button>
          )}
        </nav>
        <a className="btn btn--small" href="#reserve">
          Reserve
        </a>
      </header>

      <main className="overlay">
        {/* 0 · Hero: the photographer's view */}
        <section className="chapter chapter--hero align-left" id="top">
          <div className="panel panel--bare">
            <p className="eyebrow reveal">Garden kitchen &amp; bar · On the coast</p>
            <h1 className="display reveal">
              Dinner under
              <br />
              <em>the stone pines.</em>
            </h1>
            <p className="lede reveal">
              A Mediterranean kitchen, a marble bar and an open terrace that looks out to
              sea. Come for golden hour, stay for the last plate.
            </p>
            <div className="actions reveal">
              <a className="btn btn--primary" href="#reserve">
                Reserve a table
              </a>
              {onWalkIn ? (
                <button type="button" className="btn btn--ghost" onClick={onWalkIn}>
                  Walk inside
                </button>
              ) : (
                <a className="btn btn--ghost" href="#menu">
                  See the menu
                </a>
              )}
            </div>
          </div>
          <a className="scroll-cue" href="#bar" aria-label="Scroll to the bar">
            <span>Scroll to step inside</span>
            <i aria-hidden="true" />
          </a>
        </section>

        {/* 1 · Bar: camera leans towards the counter on the left */}
        <section className="chapter align-right" id="bar">
          <div className="panel">
            <p className="eyebrow reveal">01 · The bar</p>
            <h2 className="heading reveal">Golden hour starts at the marble counter.</h2>
            <p className="body reveal">
              Twelve stools face a backlit wall of amber bottles, with a hanging garden
              overhead. Drinks are built around Mediterranean herbs, citrus and sea salt.
            </p>
            <dl className="stats reveal">
              {STATS.map((s) => (
                <div key={s.label} className="stat">
                  <dt>{s.label}</dt>
                  <dd>{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* 2 · Menu: camera crosses to the dining tables on the right */}
        <section className="chapter align-left" id="menu">
          <div className="panel panel--menu">
            <p className="eyebrow reveal">02 · The menu</p>
            <h2 className="heading reveal">Fire, olive oil and the morning’s catch.</h2>
            <ul className="dishes">
              {DISHES.map((d) => (
                <li key={d.name} className={`dish reveal${d.tag ? ' dish--featured' : ''}`}>
                  <span className="dish__name">
                    {d.name}
                    {d.tag && <span className="tag">{d.tag}</span>}
                  </span>
                  <span className="dish__price">{d.price}</span>
                  <span className="dish__note">{d.note}</span>
                </li>
              ))}
            </ul>
            <p className="price reveal">
              Kitchen open 12 to 11 pm <span>·</span> Plates made for sharing
            </p>
          </div>
        </section>

        {/* 3 · Terrace: camera walks towards the opening and the sculpture */}
        <section className="chapter align-right" id="terrace">
          <div className="panel">
            <p className="eyebrow reveal">03 · The spaces</p>
            <h2 className="heading reveal">A garden that happens to serve dinner.</h2>
            <ul className="sources">
              {SPACES.map((s) => (
                <li key={s.title} className="source reveal">
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </li>
              ))}
            </ul>
            <blockquote className="quote reveal">
              <p>“We wanted the room to disappear into the trees by the end of the night.”</p>
              <footer>Elena Marsh, founder</footer>
            </blockquote>
          </div>
        </section>

        {/* 4 · Reserve */}
        <section className="chapter chapter--reserve align-left" id="reserve">
          <div className="panel">
            <p className="eyebrow reveal">04 · Reservations</p>
            <h2 className="heading reveal">Book a table by the pines.</h2>
            <p className="body reveal">
              Lunch and dinner daily. Terrace tables at sunset go fast, so book a week ahead.
            </p>
            <div className="reveal">
              <ReservationForm />
            </div>
            <dl className="info reveal">
              <div>
                <dt>Address</dt>
                <dd>2 Pine Terrace, Coast Road</dd>
              </div>
              <div>
                <dt>Hours</dt>
                <dd>Daily, 12 pm to 11 pm</dd>
              </div>
              <div>
                <dt>Want this?</dt>
                <dd>
                  <a href="mailto:tanghansel@gmail.com?subject=3D%20website%20for%20my%20space">
                    tanghansel@gmail.com
                  </a>
                </dd>
              </div>
            </dl>
          </div>
          <footer className="site-footer">
            <span>Pinea is a concept venue</span>
            <span>
              3D web demo by Hansel ·{' '}
              <a href="mailto:tanghansel@gmail.com?subject=3D%20website%20for%20my%20space">
                Get one for your space
              </a>
            </span>
          </footer>
        </section>
      </main>
    </>
  )
}

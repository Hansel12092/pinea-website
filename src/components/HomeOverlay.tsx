import { useState } from 'react'
import type { FormEvent } from 'react'

const CONTACT = 'mailto:tanghansel@gmail.com?subject=3D%20listing%20page'
const PHOTO_PAGE =
  'https://commons.wikimedia.org/wiki/File:Modern_living_room_with_stylish_furniture_and_a_view_of_the_outdoors_in_a_cozy_apartment_setting.jpg'

const FACTS = [
  { value: '2', label: 'bedrooms' },
  { value: '2', label: 'bathrooms' },
  { value: '1,050', label: 'sq ft' },
  { value: '1', label: 'parking' },
]

const FEATURES = [
  {
    title: 'Light all day',
    body: 'Floor-to-ceiling balcony doors at the end of the room, with blackout curtains for movie nights.',
  },
  {
    title: 'Built-in media wall',
    body: 'Oak panelling, floating shelves and a long low cabinet with room for everything.',
  },
  {
    title: 'Room to gather',
    body: 'A deep sofa, a low coffee table and soft carpet underfoot, all included.',
  },
]

function ViewingForm() {
  const [sentTo, setSentTo] = useState<string | null>(null)

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setSentTo(String(data.get('name') ?? '').trim() || 'there')
  }

  if (sentTo) {
    return (
      <div className="form-done" role="status">
        <p className="form-done__title">Thanks, {sentTo}.</p>
        <p>
          This is a concept listing for a 3D web demo, so no viewing was booked. On your
          listing, this request would go straight to you.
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
        <span>Time</span>
        <select name="time" defaultValue="evening">
          <option value="morning">Morning</option>
          <option value="afternoon">Afternoon</option>
          <option value="evening">Evening</option>
        </select>
      </label>
      <button type="submit" className="btn btn--primary form__submit">
        Request a viewing
      </button>
    </form>
  )
}

export default function HomeOverlay() {
  return (
    <>
      <header className="nav">
        <a className="nav__brand" href="#top">
          Concept listing
        </a>
        <nav className="nav__links" aria-label="Sections">
          <a href="#living">Living room</a>
          <a href="#details">Details</a>
        </nav>
        <a className="btn btn--small" href="#viewing">
          Book a viewing
        </a>
      </header>

      <main className="overlay">
        {/* 0 · Hero: the photographer's view */}
        <section className="chapter chapter--hero align-left" id="top">
          <div className="panel panel--bare">
            <p className="eyebrow reveal">For sale · 2 bed, 2 bath condo</p>
            <h1 className="display reveal">
              Step inside
              <br />
              <em>before the viewing.</em>
            </h1>
            <p className="lede reveal">
              A warm, light-filled home that opens onto its own balcony. Scroll to walk
              through the living room, right from your phone.
            </p>
            <div className="actions reveal">
              <a className="btn btn--primary" href="#viewing">
                Book a viewing
              </a>
              <a className="btn btn--ghost" href="#details">
                See the details
              </a>
            </div>
          </div>
          <a className="scroll-cue" href="#living" aria-label="Scroll to the living room">
            <span>Scroll to step inside</span>
            <i aria-hidden="true" />
          </a>
        </section>

        {/* 1 · Living room: camera leans towards the sofa on the left */}
        <section className="chapter align-right" id="living">
          <div className="panel">
            <p className="eyebrow reveal">01 · The living room</p>
            <h2 className="heading reveal">Made for slow evenings.</h2>
            <p className="body reveal">
              A deep sofa faces the media wall, with the balcony light pouring in from the
              end of the room.
            </p>
            <dl className="stats reveal">
              {FACTS.map((f) => (
                <div key={f.label} className="stat">
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* 2 · Details: camera swings right to the media wall */}
        <section className="chapter align-left" id="details">
          <div className="panel">
            <p className="eyebrow reveal">02 · The details</p>
            <h2 className="heading reveal">Everything is already here.</h2>
            <ul className="sources">
              {FEATURES.map((f) => (
                <li key={f.title} className="source reveal">
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 3 · Viewing: camera walks towards the balcony */}
        <section className="chapter chapter--reserve align-left" id="viewing">
          <div className="panel">
            <p className="eyebrow reveal">03 · Viewings</p>
            <h2 className="heading reveal">Like what you see? Come see it in person.</h2>
            <p className="body reveal">
              Pick a day and a time that suits you, and we'll confirm within a day.
            </p>
            <div className="reveal">
              <ViewingForm />
            </div>
            <dl className="info reveal">
              <div>
                <dt>Want this for your listings?</dt>
                <dd>
                  <a href={CONTACT}>tanghansel@gmail.com</a>
                </dd>
              </div>
            </dl>
          </div>
          <footer className="site-footer">
            <span>
              Concept listing · Photo:{' '}
              <a href={PHOTO_PAGE} target="_blank" rel="noreferrer">
                Shixart1985, CC BY 2.0
              </a>
            </span>
            <span>
              3D web demo by Hansel · <a href={CONTACT}>Get one for your listings</a>
            </span>
          </footer>
        </section>
      </main>
    </>
  )
}

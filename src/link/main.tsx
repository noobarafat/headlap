import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../ui/base.css'
import './link.css'
import { Mark } from '../ui/bits.tsx'

/** For whoever sends the demo out: a link where every sample message is signed by the company you are writing to. */
function Link() {
  const [company, setCompany] = useState(''),
    [owner, setOwner] = useState(''),
    [done, setDone] = useState('')
  const base = new URL('./', location.href).href,
    q = new URLSearchParams()
  if (company.trim()) q.set('for', company.trim())
  if (owner.trim()) q.set('owner', owner.trim())
  const url = base + (q.size ? `?${q}` : ''),
    who = owner.trim() || 'there'
  const note = `Hi ${who},\n\nHow many of your roofing quotes from the last few months never got a yes or a no?\n\nI built something that follows up on them from your own email, and you approve each message before it goes. I set up a copy with ${company.trim() || 'your company'}'s name on it so you can see what it would write:\n\n${url}\n\nIt takes about a minute to look at. If it is not for you, just say so and I will not write again.`
  const copy = (what: string, text: string) =>
    navigator.clipboard?.writeText(text).then(
      () => {
        setDone(what)
        setTimeout(() => setDone(''), 1800)
      },
      () => {},
    )
  return (
    <main>
      <p className="brand">
        <Mark />
        <span className="wide">Headlap</span>
      </p>
      <h1>Make a link for one company</h1>
      <div className="fields">
        <label htmlFor="c">
          Company
          <input
            id="c"
            value={company}
            maxLength={48}
            placeholder="Smith Roofing"
            onChange={(e) => setCompany(e.target.value)}
          />
        </label>
        <label htmlFor="o">
          Owner's first name
          <input id="o" value={owner} maxLength={30} placeholder="Mark" onChange={(e) => setOwner(e.target.value)} />
        </label>
      </div>
      <h2>The link</h2>
      <p className="url">{url}</p>
      <div className="acts">
        <button className="btn go" onClick={() => copy('link', url)}>
          {done === 'link' ? 'Copied' : 'Copy the link'}
        </button>
        <a className="btn plain" href={url} target="_blank" rel="noreferrer">
          Open it
        </a>
      </div>
      <h2>A first message to go with it</h2>
      <pre>{note}</pre>
      <button className="btn" onClick={() => copy('note', note)}>
        {done === 'note' ? 'Copied' : 'Copy the message'}
      </button>
      <p className="law">
        Sending it by email to a company in the US? Put your own postal address under it. The law asks for one.
      </p>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Link />)

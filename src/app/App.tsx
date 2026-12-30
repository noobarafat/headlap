import { useCallback, useEffect, useMemo, useState } from 'react'
import { dated, todo } from '../engine/index.ts'
import { YOUR_ADDRESS } from '../demo/sample.ts'
import { Icon, Mark, keepGuest, useGuest } from '../ui/bits.tsx'
import { Roof } from '../ui/Roof.tsx'
import { Add } from './Add.tsx'
import { Panel, Quotes } from './Quotes.tsx'
import { Results } from './Results.tsx'
import { RulesPage } from './RulesPage.tsx'
import { Today, headline } from './Today.tsx'
import { manyAccounts, useStore, type Store } from './store.ts'

const PAGES = [
  ['today', 'Today'],
  ['quotes', 'Quotes'],
  ['results', 'Results'],
  ['rules', 'Rules'],
] as const
const page = () => {
  const h = location.hash.slice(1)
  return [...PAGES.map(([k]) => k as string), 'add'].includes(h) ? h : 'today'
}

export function App() {
  const g = useGuest()
  const guest = useMemo(
    () =>
      g.company
        ? { company: g.company, owner: g.owner || 'Your name', phone: g.phone, address: YOUR_ADDRESS }
        : g.owner
          ? { owner: g.owner }
          : {},
    [g],
  )
  const store = useStore(guest),
    { state } = store
  const [at, setAt] = useState(page),
    [open, setOpen] = useState(''),
    [picked, setPicked] = useState('')
  useEffect(() => {
    const f = () => {
      setAt(page())
      scrollTo(0, 0)
    }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  const go = useCallback((p: string) => {
    location.hash = p
    setAt(p)
    scrollTo(0, 0)
  }, [])
  const show = useCallback(
    (id: string) => {
      setOpen(id)
      store.hush()
    },
    [store.hush],
  ) // eslint-disable-line react-hooks/exhaustive-deps

  if (!state)
    return (
      <div className="boot">
        <Mark size={44} />
        {manyAccounts(store.failed) ? (
          <ManyAccounts />
        ) : store.failed ? (
          <>
            <p>Headlap could not open your Google Sheet. {store.failed}</p>
            <button className="btn" onClick={store.load}>
              Try again
            </button>
          </>
        ) : (
          <p>Opening your quotes</p>
        )}
      </div>
    )
  const n = todo(state).length
  const nav = PAGES.map(([k, l]) => (
    <a
      key={k}
      href={`#${k}`}
      aria-current={at === k ? 'page' : undefined}
      onClick={(e) => {
        e.preventDefault()
        go(k)
      }}
    >
      {l}
      {k === 'today' && n > 0 && <i className="num">{n}</i>}
    </a>
  ))
  return (
    <>
      {!store.live && <DemoBar store={store} />}
      {store.live && store.info.test && (
        <p className="testing">
          Testing. Messages go to {store.info.testTo || 'you'}, not to customers. <a href="#rules">Change</a>
        </p>
      )}
      <header className="top">
        <a className="brand" href={store.live ? '#today' : `./index.html${keepGuest()}`}>
          <Mark size={27} />
          <span className="wide">Headlap</span>
        </a>
        <nav aria-label="Pages">{nav}</nav>
        <a
          className={`btn ${at === 'add' ? '' : 'plain'}`}
          href="#add"
          onClick={(e) => {
            e.preventDefault()
            go('add')
          }}
        >
          {Icon.plus}
          <span>
            {store.live ? (
              'Add quotes'
            ) : (
              <>
                Your<span className="long"> own</span> quotes
              </>
            )}
          </span>
        </a>
      </header>
      <main>
        {at === 'today' && (
          <>
            <div className="sky">
              <div className="head">
                <h1>{headline(state)}</h1>
              </div>
              <Roof
                state={state}
                small
                picked={(picked && state.messages.find((m) => m.id === picked)?.quote) || picked || undefined}
                onPick={show}
              />
            </div>
            <Today store={store} state={state} open={show} picked={picked} setPicked={setPicked} />
          </>
        )}
        {at === 'quotes' && <Quotes state={state} open={show} picked={open} />}
        {at === 'results' && <Results store={store} state={state} />}
        {at === 'rules' && <RulesPage store={store} state={state} />}
        {at === 'add' && <Add store={store} state={state} go={go} />}
      </main>
      <nav className="bottom" aria-label="Pages">
        {nav}
      </nav>
      {open && <Panel key={open} id={open} store={store} state={state} close={() => setOpen('')} />}
      {store.toast && (
        <div className={`toast${store.toast.bad ? ' bad' : ''}`} role="status" key={store.toast.id}>
          <span>{store.toast.text}</span>
          {store.toast.undo && <button onClick={store.toast.undo}>Undo</button>}
          <button className="x" aria-label="Dismiss" onClick={store.hush}>
            {Icon.close}
          </button>
        </div>
      )}
    </>
  )
}

/** Time belongs to whoever is watching the demo. */
function DemoBar({ store }: { store: Store }) {
  const s = store.state!,
    own = s.quotes.length > 0 && s.quotes.every((q) => q.source !== 'sample'),
    l = store.story
  return (
    <aside className="demo" aria-label="Demo controls">
      <p aria-live={store.playing ? 'off' : 'polite'}>
        {l ? (
          <>
            <b>{l.when}</b> {l.text}
          </>
        ) : own ? (
          'Your quotes, in this browser only. Nothing is ever sent.'
        ) : (
          <>Invented customers, real rules. Nothing is ever sent.</>
        )}
      </p>
      <div>
        <time className="num" dateTime={s.today}>
          {dated(s.today)}
        </time>
        <button onClick={store.tomorrow} disabled={store.playing}>
          {Icon.next}Next day
        </button>
        {!own && (
          <button onClick={store.play}>
            {store.playing ? Icon.pause : Icon.play}
            {store.playing ? (
              'Pause'
            ) : (
              <span>
                Play<span className="long"> the</span> month
              </span>
            )}
          </button>
        )}
        <button className="quiet" onClick={store.reset} aria-label="Start over">
          {Icon.again}
          <span className="long">Start over</span>
        </button>
      </div>
    </aside>
  )
}

/** Google opens this window for the first account in the browser, whichever account the Sheet belongs to. */
function ManyAccounts() {
  const mine = window.headlapAccount
  return (
    <div className="many">
      <h1>This browser has more than one Google account</h1>
      <p>Google opens this window with the first one, and your Sheet belongs to {mine ? <b>{mine}</b> : 'another'}.</p>
      <ol>
        <li>Open a private window. That is Ctrl+Shift+N, or Command+Shift+N on a Mac.</li>
        <li>Sign in there with {mine ? 'only that account' : 'only the account that owns the Sheet'}.</li>
        <li>Open this Sheet and choose Headlap, then Open the dashboard.</li>
      </ol>
      <p>
        Or close this and choose <b>Headlap, then Approve today's messages</b>. That works right here.
      </p>
    </div>
  )
}

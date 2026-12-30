import { useEffect, useMemo, useRef, useState } from 'react'
import {
  KINDS,
  act,
  ago,
  ahead,
  dated,
  long,
  money,
  numbers,
  standing,
  theJob,
  type Day,
  type Quote,
  type State,
} from '../engine/index.ts'
import { Roof, look } from '../ui/Roof.tsx'
import { Icon } from '../ui/bits.tsx'
import { Later, Lost, Won, who } from './Today.tsx'
import type { Store } from './store.ts'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const bare = (job: string) => cap(theJob(job).replace(/^the /, ''))
const VIEWS: [string, string, (q: Quote) => boolean][] = [
  ['all', 'All', () => true],
  ['you', 'Waiting for you', (q) => q.status === 'answered'],
  ['going', 'Following up', (q) => q.status === 'open'],
  ['back', 'Coming back', (q) => q.status === 'later'],
  ['signed', 'Signed', (q) => q.status === 'won'],
  ['closed', 'Closed', (q) => ['lost', 'stopped', 'quiet'].includes(q.status)],
]
type Sort = 'name' | 'value' | 'sentOn' | 'lastOn'

export function Quotes({ state, open, picked }: { state: State; open: (id: string) => void; picked: string }) {
  const [view, setView] = useState('all'),
    [find, setFind] = useState(''),
    [by, setBy] = useState<[Sort, 1 | -1]>(['lastOn', 1])
  const n = numbers(state),
    test = VIEWS.find(([k]) => k === view)![2],
    term = find.trim().toLowerCase()
  const rows = useMemo(
    () =>
      state.quotes
        .filter((q) => test(q) && (!term || `${q.name} ${q.job} ${q.street} ${q.email}`.toLowerCase().includes(term)))
        .sort((a, b) => (a[by[0]] < b[by[0]] ? -1 : a[by[0]] > b[by[0]] ? 1 : 0) * by[1]),
    [state, view, term, by],
  ) // eslint-disable-line react-hooks/exhaustive-deps
  const Th = ({ k, children, right }: { k: Sort; children: string; right?: boolean }) => (
    <th
      scope="col"
      className={right ? 'r' : ''}
      aria-sort={by[0] === k ? (by[1] === 1 ? 'ascending' : 'descending') : 'none'}
    >
      <button onClick={() => setBy([k, by[0] === k ? (-by[1] as 1 | -1) : k === 'value' ? -1 : 1])}>{children}</button>
    </th>
  )
  return (
    <>
      <div className="sky full">
        <div className="head">
          <h1>
            {n.live.n} open quotes worth {money(n.live.value)}
          </h1>
          <p>
            {n.cold.n
              ? `Nobody has been in touch about ${n.cold.n} of them for two weeks or more. `
              : 'Every one of them has been contacted in the last two weeks. '}
            Pick a slate to see its history.
          </p>
        </div>
        <Roof state={state} picked={picked} onPick={open} />
      </div>
      <div className="page">
        <div className="filters">
          <div className="tabs2" role="group" aria-label="Show">
            {VIEWS.map(([k, label, f]) => (
              <button key={k} aria-pressed={view === k} onClick={() => setView(k)}>
                {label} <small className="num">{state.quotes.filter(f).length}</small>
              </button>
            ))}
          </div>
          <input
            type="search"
            aria-label="Find a quote"
            placeholder="Name, job or street"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
        </div>
        {rows.length ? (
          <table className="list">
            <thead>
              <tr>
                <Th k="name">Customer</Th>
                <Th k="value" right>
                  Amount
                </Th>
                <Th k="sentOn">Quoted</Th>
                <Th k="lastOn">Last in touch</Th>
                <th scope="col">Where it stands</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((q) => (
                <tr key={q.id} onClick={() => open(q.id)}>
                  <td>
                    <button
                      className="name"
                      onClick={(e) => {
                        e.stopPropagation()
                        open(q.id)
                      }}
                    >
                      {q.name}
                    </button>
                    <small>{bare(q.job)}</small>
                  </td>
                  <td className="r num">{money(q.value)}</td>
                  <td className="num">{dated(q.sentOn).slice(5)}</td>
                  <td className="num">{cap(ago(q.lastOn, state.today))}</td>
                  <td>
                    <i className="dot" data-look={look(q, state)} />
                    {standing(q, state)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="none">
            {state.quotes.length ? (
              <>
                Nothing matches.{' '}
                <button
                  className="link"
                  onClick={() => {
                    setFind('')
                    setView('all')
                  }}
                >
                  Show all quotes
                </button>
              </>
            ) : (
              <>
                No quotes yet.{' '}
                <a className="link" href="#add">
                  Add yours
                </a>
              </>
            )}
          </p>
        )}
      </div>
    </>
  )
}

/** One quote from the first price to the last word, with everything you can do about it. */
export function Panel({ id, store, state, close }: { id: string; store: Store; state: State; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null),
    q = state.quotes.find((x) => x.id === id)
  const [ask, setAsk] = useState(''),
    [value, setValue] = useState(''),
    [said, setSaid] = useState(''),
    [note, setNote] = useState(q?.note || ''),
    [edit, setEdit] = useState(false)
  useEffect(() => {
    const d = box.current
    if (d && !d.open) d.showModal()
    return () => d?.close()
  }, [])
  useEffect(() => {
    setAsk('')
    setEdit(false)
    setNote(q?.note || '')
    setValue(String(q?.value || ''))
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!q) return null
  const f = who(q),
    mine = state.messages.filter((m) => m.quote === q.id && m.state === 'sent'),
    days = ahead(q, state),
    waiting = state.messages.find((m) => m.quote === q.id && (m.state === 'waiting' || m.state === 'approved'))
  const events = [
    { on: q.sentOn, el: <>You quoted {money(q.value)}.</> },
    ...state.log
      .filter((e) => e.quote === q.id && e.type !== 'added')
      .map((e, i) => {
        const m = e.type === 'sent' ? mine.filter((x) => x.sentOn === e.on)[0] : undefined
        return {
          on: e.on,
          el:
            e.type === 'reply' ? (
              <blockquote key={i}>{e.text}</blockquote>
            ) : m ? (
              <details>
                <summary>{e.text}</summary>
                <p>{m.body}</p>
              </details>
            ) : (
              <>{e.text}</>
            ),
        }
      }),
  ]
  const closed = ['won', 'lost', 'stopped', 'quiet'].includes(q.status)
  const go = (a: Parameters<Store['run']>[0], text: string) => {
    setAsk('')
    store.run(a, text)
  }
  return (
    <dialog
      className="panel"
      ref={box}
      aria-labelledby="pn"
      onClose={close}
      onClick={(e) => e.target === box.current && box.current?.close()}
    >
      <div className="in-panel">
        <header>
          <i className="chip big num" data-look={look(q, state)}>
            {money(q.value)}
          </i>
          <button className="x" aria-label="Close" onClick={() => box.current?.close()}>
            {Icon.close}
          </button>
        </header>
        <h2 id="pn">{q.name}</h2>
        <p className="sub">
          {bare(q.job)}
          {q.street && `, ${q.street}`}
        </p>
        <p className="sub">
          {q.phone && <a href={`tel:${q.phone.replace(/[^\d+]/g, '')}`}>{q.phone}</a>}
          {q.phone && q.email && '  '}
          {q.email ? <a href={`mailto:${q.email}`}>{q.email}</a> : <span>No email, so follow-ups are calls.</span>}{' '}
          <button className="link" onClick={() => setEdit(!edit)} aria-expanded={edit}>
            {edit ? 'Cancel' : 'Edit'}
          </button>
        </p>
        {edit && (
          <Edit
            q={q}
            onSave={(set) => {
              setEdit(false)
              store.run({ do: 'change', quote: q.id, set }, 'Saved.')
            }}
          />
        )}
        <p className="stand">
          {standing(q, state)}
          {q.status === 'answered' && q.reply ? (
            <>
              . <span>{KINDS[q.reply.kind].does}</span>
            </>
          ) : (
            '.'
          )}
        </p>

        <div className="acts">
          {q.status === 'answered' && q.phone && (
            <a className="btn go" href={`tel:${q.phone.replace(/[^\d+]/g, '')}`}>
              {Icon.phone}Call {f}
            </a>
          )}
          {q.status !== 'won' && (
            <button
              className={`btn ${q.status === 'answered' && !q.phone ? 'go' : 'soft'}`}
              aria-expanded={ask === 'won'}
              onClick={() => setAsk(ask === 'won' ? '' : 'won')}
            >
              Signed
            </button>
          )}
          {!closed && (
            <button
              className="btn soft"
              aria-expanded={ask === 'lost'}
              onClick={() => setAsk(ask === 'lost' ? '' : 'lost')}
            >
              Not this time
            </button>
          )}
          {!closed && (
            <button
              className="btn soft"
              aria-expanded={ask === 'later'}
              onClick={() => setAsk(ask === 'later' ? '' : 'later')}
            >
              Later
            </button>
          )}
          {q.status === 'open' && (
            <button className="btn soft" onClick={() => go({ do: 'stop', quote: q.id }, `No more follow-ups to ${f}.`)}>
              Stop
            </button>
          )}
          {(closed || q.status === 'answered' || q.status === 'later') && q.status !== 'won' && (
            <button
              className="btn soft"
              onClick={() => go({ do: 'resume', quote: q.id }, `Following up with ${f} again.`)}
            >
              Follow up again
            </button>
          )}
        </div>
        {ask === 'won' && (
          <Won
            value={value}
            setValue={setValue}
            onDone={(v) => go({ do: 'win', quote: q.id, value: v }, `${q.name} signed, ${money(v)}.`)}
          />
        )}
        {ask === 'lost' && <Lost onPick={(why) => go({ do: 'lose', quote: q.id, why }, `Closed. ${why}.`)} />}
        {ask === 'later' && (
          <Later
            state={state}
            onPick={(on) => go({ do: 'later', quote: q.id, on }, `One message goes to ${f} on ${long(on)}.`)}
          />
        )}

        {(waiting || days.length > 0) && (
          <section>
            <h3>Coming up</h3>
            <ol className="plan">
              {waiting && (
                <li>
                  <b>{waiting.state === 'approved' ? 'Now' : 'Today'}</b>
                  <details>
                    <summary>
                      {waiting.via === 'call'
                        ? waiting.subject
                        : waiting.state === 'approved'
                          ? 'On its way'
                          : 'Ready for you to approve'}
                    </summary>
                    <p>{waiting.body}</p>
                  </details>
                </li>
              )}
              {(waiting ? aheadAfter(q, waiting.step, state) : days).map((d, i) => (
                <li key={d + i}>
                  <b>{dated(d)}</b>
                  {q.status === 'later' && !i
                    ? `One message, because ${f} asked for it`
                    : `Message ${(waiting ? waiting.step + 1 : q.status === 'later' ? i : q.sent + i) + 1}`}
                </li>
              ))}
            </ol>
            <p className="hint">All of this stops the moment {f} answers.</p>
          </section>
        )}

        <section>
          <h3>So far</h3>
          <ol className="past">
            {events.map((e, i) => (
              <li key={i}>
                <b className="num">{dated(e.on as Day)}</b>
                <div>{e.el}</div>
              </li>
            ))}
          </ol>
        </section>

        {!store.live && q.status !== 'stopped' && (
          <section className="pretend">
            <h3>Pretend to be {f}</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (said.trim()) {
                  store.run(
                    { do: 'hear', quote: q.id, text: said },
                    `${f} answered. ${KINDS[guess(state, q, said)].is}.`,
                  )
                  setSaid('')
                }
              }}
            >
              <textarea
                aria-label={`What ${f} writes`}
                rows={2}
                value={said}
                maxLength={400}
                placeholder="Can you do it any cheaper?"
                onChange={(e) => setSaid(e.target.value)}
              />
              <button className="btn" disabled={!said.trim()}>
                Send it to {state.rules.owner || 'me'}
              </button>
            </form>
          </section>
        )}

        <section>
          <h3>Private note</h3>
          <textarea
            aria-label="Private note"
            rows={2}
            value={note}
            placeholder="Only you see this. It never goes into a message."
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => note !== q.note && store.run({ do: 'change', quote: q.id, set: { note } })}
          />
        </section>
        {!mine.length && (
          <button
            className="link"
            onClick={() => {
              store.run({ do: 'remove', quotes: [q.id] }, `${q.name} is off the list.`)
              box.current?.close()
            }}
          >
            Remove from the list
          </button>
        )}
      </div>
    </dialog>
  )
}

/** The days still to come once the message that is waiting has gone. */
function aheadAfter(q: Quote, step: number, s: State): Day[] {
  return ahead({ ...q, status: 'open', sent: step + 1, lastOn: s.today, holdUntil: '' }, s)
}
/** What the reply reader makes of an answer, before it is saved. */
const guess = (s: State, q: Quote, text: string) =>
  act(s, { do: 'hear', quote: q.id, text }).quotes.find((x) => x.id === q.id)!.reply!.kind

function Edit({ q, onSave }: { q: Quote; onSave: (set: Partial<Quote>) => void }) {
  const [v, set] = useState({
    name: q.name,
    email: q.email,
    phone: q.phone,
    job: q.job,
    street: q.street,
    value: String(q.value),
    extra: q.extra,
  })
  const F = ({ k, label, type = 'text' }: { k: keyof typeof v; label: string; type?: string }) => (
    <label>
      {label}
      <input type={type} value={v[k]} onChange={(e) => set({ ...v, [k]: e.target.value })} />
    </label>
  )
  return (
    <form
      className="edit"
      onSubmit={(e) => {
        e.preventDefault()
        onSave({ ...v, value: parseInt(v.value.replace(/[^\d]/g, ''), 10) || 0 })
      }}
    >
      {F({ k: 'name', label: 'Customer' })}
      {F({ k: 'value', label: 'Amount' })}
      {F({ k: 'email', label: 'Email', type: 'email' })}
      {F({ k: 'phone', label: 'Phone', type: 'tel' })}
      {F({ k: 'job', label: 'Job' })}
      {F({ k: 'street', label: 'Address' })}
      <span className="wide2">{F({ k: 'extra', label: 'What the price includes that others may leave out' })}</span>
      <button className="btn">Save</button>
    </form>
  )
}

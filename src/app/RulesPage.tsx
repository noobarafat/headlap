import { useState } from 'react'
import {
  WEEKDAYS,
  addDays,
  ahead,
  dated,
  makeQuote,
  signature,
  smallPrint,
  steps,
  write,
  type Rules,
  type State,
} from '../engine/index.ts'
import type { Store } from './store.ts'

const ORDER = [1, 2, 3, 4, 5, 6, 0]
export function RulesPage({ store, state }: { store: Store; state: State }) {
  const r = state.rules,
    set = (rules: Partial<Rules>, text?: string) => store.run({ do: 'rules', rules }, text)
  const [show, setShow] = useState(0),
    [old, setOld] = useState(false)
  const q = makeQuote(
    {
      name: 'Dana Whitlock',
      email: 'dana@example.com',
      job: 'New roof',
      street: '418 Alder Street',
      value: 18400,
      sentOn: addDays(state.today, old ? -96 : 0),
      extra: 'haul-away and new pipe boots',
    },
    state,
    'sample',
  )
  const days = ahead(q, state),
    of = steps(q.track, r),
    i = Math.min(show, of - 1),
    m = write(q, i, r, days[i] || state.today)
  const Text = ({
    k,
    label,
    max,
    wide,
  }: {
    k: 'company' | 'owner' | 'phone' | 'address'
    label: string
    max: number
    wide?: boolean
  }) => (
    <label className={wide ? 'field wide2' : 'field'}>
      {label}
      <input
        defaultValue={r[k]}
        key={r[k]}
        maxLength={max}
        onBlur={(e) =>
          e.target.value !== r[k] && set({ [k]: e.target.value }, 'Saved. Messages waiting for you were rewritten.')
        }
      />
    </label>
  )
  const gap = (k: 'gaps' | 'wake', j: number, v: number) => {
    const g = [...r[k]]
    g[j] = v
    set({ [k]: g })
  }
  const Num = ({
    v,
    min,
    max,
    onChange,
    label,
  }: {
    v: number
    min: number
    max: number
    onChange: (n: number) => void
    label: string
  }) => (
    <span className="numin">
      <button type="button" aria-label={`Less: ${label}`} disabled={v <= min} onClick={() => onChange(v - 1)}>
        −
      </button>
      <b className="num">{v}</b>
      <button type="button" aria-label={`More: ${label}`} disabled={v >= max} onClick={() => onChange(v + 1)}>
        +
      </button>
    </span>
  )
  return (
    <div className="page rules">
      <h1>Your rules</h1>
      <div className="two">
        <div className="form">
          <section>
            <h2>Who it comes from</h2>
            <div className="fields">
              {Text({ k: 'owner', label: 'Your first name', max: 40 })}
              {Text({ k: 'company', label: 'Company', max: 60 })}
              {Text({ k: 'phone', label: 'Phone', max: 30 })}
              {Text({ k: 'address', label: 'Postal address', max: 140, wide: true })}
            </div>
            <p className="hint">
              The address goes in small print under every message. US law asks for it in email like this.
            </p>
          </section>
          <section>
            <h2>How it sounds</h2>
            <Choice
              name="tone"
              value={r.tone}
              onChange={(tone) => set({ tone })}
              options={[
                ['plain', 'Plain', 'Straight to the point.'],
                ['warm', 'Friendly', 'A little warmer.'],
                ['short', 'Short', 'One or two lines.'],
              ]}
            />
          </section>
          <section>
            <h2>What it asks you first</h2>
            <Choice
              name="ask"
              value={r.ask}
              onChange={(ask) => set({ ask })}
              options={[
                ['every', 'Every message', 'Nothing goes out until you approve it.'],
                [
                  'first',
                  'Only the first one',
                  'You approve the first message to each customer. The rest go by themselves.',
                ],
                ['never', 'Nothing', 'It sends on its own and only comes to you when someone answers.'],
              ]}
            />
          </section>
          <section>
            <h2>When messages go out</h2>
            <ul className="gaps">
              {r.gaps.map((g, j) => (
                <li key={j}>
                  {j ? 'then' : 'First message'}{' '}
                  <Num v={g} min={1} max={60} label={`message ${j + 1}`} onChange={(v) => gap('gaps', j, v)} />{' '}
                  {g === 1 ? 'day' : 'days'} {j ? 'later' : 'after the quote'}
                </li>
              ))}
            </ul>
            <p className="hint">
              Quotes nobody has touched for {r.wakeAfter} days start with a shorter set:{' '}
              {r.wake
                .map((g, j) => (j ? `${g} days later` : g ? `after ${g} days` : 'the first morning'))
                .join(', then ')}
              .
            </p>
            <div className="week" role="group" aria-label="Days messages may go out">
              {ORDER.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={r.days.includes(d)}
                  title={WEEKDAYS[d]}
                  onClick={() => {
                    const n = r.days.includes(d) ? r.days.filter((x) => x !== d) : [...r.days, d]
                    if (n.length) set({ days: n })
                  }}
                >
                  {WEEKDAYS[d].slice(0, 3)}
                </button>
              ))}
            </div>
            <p className="hint">Never on New Year's Day, July 4, Thanksgiving or Christmas.</p>
            <div className="fields hours">
              <label className="field">
                Not before
                <input
                  type="time"
                  value={r.from}
                  onChange={(e) => e.target.value < r.to && set({ from: e.target.value })}
                />
              </label>
              <label className="field">
                Not after
                <input
                  type="time"
                  value={r.to}
                  onChange={(e) => e.target.value > r.from && set({ to: e.target.value })}
                />
              </label>
              <span className="field">
                New messages a day, at most
                <Num v={r.perDay} min={1} max={60} label="messages a day" onChange={(perDay) => set({ perDay })} />
              </span>
            </div>
          </section>
          {store.live && <Live store={store} />}
        </div>
        <div className="preview">
          <div className="tabs2" role="group" aria-label="Preview for">
            <button
              aria-pressed={!old}
              onClick={() => {
                setOld(false)
                setShow(0)
              }}
            >
              A quote sent today
            </button>
            <button
              aria-pressed={old}
              onClick={() => {
                setOld(true)
                setShow(0)
              }}
            >
              An old one
            </button>
          </div>
          <ol className="dates">
            {days.slice(0, of).map((d, j) => (
              <li key={j}>
                <button aria-pressed={i === j} onClick={() => setShow(j)}>
                  <small>Message {j + 1}</small>
                  {dated(d)}
                </button>
              </li>
            ))}
          </ol>
          <article className="letter">
            <h3>{m.subject}</h3>
            {m.body
              .replace(`\n\n${signature(r)}`, '')
              .split('\n\n')
              .map((p, k) => (
                <p key={k}>{p}</p>
              ))}
            <p className="sig">{signature(r)}</p>
            <p className="small">{smallPrint(r)}</p>
          </article>
        </div>
      </div>
    </div>
  )
}

function Choice<T extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string
  value: T
  options: [T, string, string][]
  onChange: (v: T) => void
}) {
  return (
    <div className="choice">
      {options.map(([k, a, b]) => (
        <label key={k}>
          <input type="radio" name={name} checked={value === k} onChange={() => onChange(k)} />
          <span>
            <b>{a}</b>
            <small>{b}</small>
          </span>
        </label>
      ))}
    </div>
  )
}

/** Only shown in the installed system: the switch from testing on yourself to writing to customers. */
function Live({ store }: { store: Store }) {
  const { info } = store,
    [to, setTo] = useState(info.testTo),
    { ask, owner, address } = store.state!.rules,
    missing = [!owner && 'your first name', !address && 'your postal address'].filter(Boolean)
  return (
    <>
      <section>
        <h2>Where quotes come from</h2>
        <div className="choice">
          <label>
            <input
              type="checkbox"
              checked={info.pickUp}
              onChange={(e) =>
                store.system(
                  { do: 'pickUp', on: e.target.checked },
                  e.target.checked ? 'It will notice the quotes you email.' : 'It only uses the quotes you add.',
                )
              }
            />
            <span>
              <b>Notice the quotes I email</b>
              <small>
                When you send someone a mail with “quote” or “estimate” in the subject, the customer is added by itself
                and followed up in the same thread.
              </small>
            </span>
          </label>
        </div>
      </section>
      <section className="golive">
        <h2>{info.test ? 'It is only writing to you' : 'It is writing to your customers'}</h2>
        {info.test ? (
          <>
            <p>
              Every message goes to the address below. To try answering as a homeowner would, use a different address
              from {info.from}.
            </p>
            <div className="fields">
              <label className="field">
                Send test messages to
                <input
                  type="email"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  onBlur={() => to !== info.testTo && store.system({ do: 'testTo', to }, 'Saved.')}
                />
              </label>
            </div>
            <p>
              {ask === 'every'
                ? 'When you switch it on you still approve every message before it goes.'
                : ask === 'first'
                  ? 'When you switch it on you still approve the first message to each customer.'
                  : 'With your rules as they are, messages will go out without asking you.'}{' '}
              Whatever happened while testing is cleared.
            </p>
            {missing.length > 0 && (
              <p className="first-add">First add {missing.join(' and ')} at the top of this page.</p>
            )}
            <button
              className="btn go"
              disabled={missing.length > 0}
              onClick={() =>
                store.system({ do: 'golive', on: true }, 'Switched on. Messages now go to your customers.')
              }
            >
              Start writing to customers
            </button>
          </>
        ) : (
          <>
            <p>
              Messages come from {info.from}. Gmail lets {info.left} more go out today.
            </p>
            <button
              className="btn soft"
              onClick={() => store.system({ do: 'golive', on: false }, 'Back to testing. Nothing goes to customers.')}
            >
              Go back to testing
            </button>
          </>
        )}
        {info.sheet && (
          <p>
            <a className="link" href={info.sheet} target="_blank" rel="noreferrer">
              Open the Google Sheet
            </a>
          </p>
        )}
      </section>
    </>
  )
}

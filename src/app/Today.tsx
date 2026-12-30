import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  KINDS,
  addDays,
  ago,
  between,
  dated,
  firstName,
  long,
  makeDay,
  money,
  nextSay,
  sendDay,
  smallPrint,
  soon,
  theJob,
  todo,
  dueOn,
  type Day,
  type Kind,
  type Message,
  type Quote,
  type State,
  type Todo,
} from '../engine/index.ts'
import { Icon } from '../ui/bits.tsx'
import { kilo, look } from '../ui/Roof.tsx'
import type { Store } from './store.ts'

const key = (t: Todo) => (t.type === 'reply' ? t.quote.id : t.message.id)
const call = (n: string) => `tel:${n.replace(/[^\d+]/g, '')}`
export const who = (q: Quote) => {
  const f = firstName(q.name)
  return f === 'there' ? q.name : f
}
const bare = (job: string) => theJob(job).replace(/^the /, '')
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function headline(s: State) {
  if (!s.quotes.length) return s.rules.owner ? 'Add your quotes to start' : 'Two things and it is ready'
  const l = todo(s),
    r = l.filter((t) => t.type === 'reply'),
    m = l.filter((t) => t.type === 'message' && t.message.via === 'email').length,
    c = l.length - r.length - m
  const ready = [m && `${m} to send`, c && `${c} to call`].filter(Boolean).join(', ')
  if (r.length === 1) return `${r[0].quote.name} is waiting for you${ready ? `. Then ${ready}.` : ''}`
  if (r.length) return `${r.length} people are waiting for you${ready ? `. Then ${ready}.` : ''}`
  return ready || 'Nothing needs you today'
}

export function Today({
  store,
  state,
  open,
  picked,
  setPicked,
}: {
  store: Store
  state: State
  open: (id: string) => void
  picked: string
  setPicked: (id: string) => void
}) {
  const list = todo(state),
    at = Math.max(
      0,
      list.findIndex((t) => key(t) === picked || t.quote.id === picked),
    ),
    now = list[at] as Todo | undefined
  const emails = list.filter((t) => t.type === 'message' && t.message.via === 'email')
  const detail = useRef<HTMLDivElement>(null),
    own = !store.live && state.quotes.every((q) => q.source !== 'sample')
  // Pressing send on one opens the next, so the whole list is one key repeated.
  const move = (d: number) => {
    const t = list[Math.min(list.length - 1, Math.max(0, at + d))]
    if (t) setPicked(key(t))
  }
  const after = () => {
    const t = list[at + 1] || list[at - 1]
    setPicked(t ? key(t) : '')
  }

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target as HTMLElement).closest('input, textarea, select, dialog, [contenteditable]')
      )
        return
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault()
        move(1)
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault()
        move(-1)
      } else if (now?.type === 'message' && now.message.via === 'email' && !store.playing) {
        if (e.key === 'a') document.getElementById('approve')?.click()
        if (e.key === 's') document.getElementById('skip')?.click()
      }
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  })

  if (!now) return <Clear store={store} state={state} open={open} />
  const groups: [string, Todo[]][] = [
    ['They wrote back', list.filter((t) => t.type === 'reply')],
    ['Ready to send', emails],
    ['No email, so call', list.filter((t) => t.type === 'message' && t.message.via === 'call')],
  ]
  return (
    <div className="today">
      <div className="queue">
        {groups.map(
          ([title, items]) =>
            items.length > 0 && (
              <section key={title}>
                <header>
                  <h2>{title}</h2>
                  {items === emails && emails.length > 1 && (
                    <span>
                      {own && <CopyAll items={emails} small={smallPrint(state.rules)} />}
                      <button
                        className="link"
                        onClick={() => {
                          store.run({ do: 'approveAll' }, `${emails.length} messages are going out.`)
                          setPicked('')
                        }}
                      >
                        Send all {emails.length}
                      </button>
                    </span>
                  )}
                </header>
                <ul>
                  {items.map((t) => (
                    <li key={key(t)}>
                      <button
                        className="item"
                        aria-current={t === now}
                        onClick={() => {
                          setPicked(key(t))
                          if (innerWidth < 900) detail.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
                        }}
                      >
                        <i className="chip num" data-look={look(t.quote, state)}>
                          {kilo(t.quote.value)}
                        </i>
                        <span>
                          <b>{t.quote.name}</b>
                          <small>
                            {t.type === 'reply'
                              ? t.quote.reply!.text
                              : `${cap(bare(t.quote.job))}, ${t.message.track === 'back' ? 'checking back' : `message ${t.message.step + 1} of ${t.message.of}`}`}
                          </small>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ),
        )}
        <Sorted state={state} open={open} />
      </div>
      <div className="detail" ref={detail} key={key(now)}>
        {now.type === 'reply' ? (
          <Answer q={now.quote} store={store} state={state} done={after} open={open} />
        ) : now.message.via === 'call' ? (
          <Call q={now.quote} m={now.message} store={store} done={after} open={open} />
        ) : (
          <Write q={now.quote} m={now.message} store={store} state={state} done={after} open={open} />
        )}
      </div>
    </div>
  )
}

/** For someone who pasted their own quotes and wants to take the messages with them. */
function CopyAll({ items, small }: { items: Todo[]; small: string }) {
  const [done, setDone] = useState(false)
  const text = () =>
    items
      .flatMap((t) =>
        t.type === 'message'
          ? [`To: ${t.quote.email}\nSubject: ${t.message.subject}\n\n${t.message.body}\n\n${small}`]
          : [],
      )
      .join('\n\n----------\n\n')
  return (
    <button
      className="link"
      onClick={() =>
        navigator.clipboard?.writeText(text()).then(
          () => {
            setDone(true)
            setTimeout(() => setDone(false), 1800)
          },
          () => {},
        )
      }
    >
      {done ? 'Copied' : 'Copy all'}
    </button>
  )
}

function Head({ q, open, children }: { q: Quote; open: (id: string) => void; children: React.ReactNode }) {
  return (
    <header className="who">
      <div>
        <h2>{children}</h2>
        <p>
          {cap(bare(q.job))}
          {q.street && `, ${q.street}`}.{' '}
          <button className="link" onClick={() => open(q.id)}>
            Whole history
          </button>
        </p>
      </div>
      <p className="wide num sum">{money(q.value)}</p>
    </header>
  )
}

/** Why this message is going out now. */
function because(q: Quote, m: Message, s: State) {
  const last = [...s.messages].reverse().find((x) => x.quote === q.id && x.state === 'sent'),
    f = who(q)
  if (m.track === 'back' && !m.step) return `${f} asked you to check back around now.`
  if (last) return `Message ${m.step + 1} of ${m.of}. ${f} has not answered the one from ${long(last.sentOn as Day)}.`
  const quiet = between(q.lastOn, s.today)
  return m.track === 'wake'
    ? `Quoted ${long(q.sentOn)}. Nobody has been in touch for ${quiet} days.`
    : `Quoted ${ago(q.sentOn, s.today)}. This is the first follow-up.`
}

function Write({
  q,
  m,
  store,
  state,
  done,
  open,
}: {
  q: Quote
  m: Message
  store: Store
  state: State
  done: () => void
  open: (id: string) => void
}) {
  const [body, setBody] = useState(m.body),
    [subject, setSubject] = useState(m.subject),
    [copied, setCopied] = useState(false)
  const area = useRef<HTMLTextAreaElement>(null),
    line = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    setBody(m.body)
    setSubject(m.subject)
  }, [m.body, m.subject])
  useEffect(() => {
    for (const a of [area.current, line.current])
      if (a) {
        a.style.height = '0'
        a.style.height = `${a.scrollHeight + 1}px`
      }
  }, [body, subject])
  const f = who(q),
    later = nextSay(q, m, state)
  const send = () => {
    done()
    store.run(
      { do: 'approve', id: m.id, body, subject },
      store.live ? `Going to ${f} ${store.info.test ? '(test address)' : 'within 15 minutes'}.` : `Going out to ${f}.`,
    )
  }
  return (
    <>
      <Head q={q} open={open}>
        {q.name}
      </Head>
      <p className="cue">{because(q, m, state)}</p>
      <form
        className="mail"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <p className="to">
          <span>To</span>
          {q.email}
        </p>
        <p className="to">
          <label htmlFor="subj">Subject</label>
          <textarea
            id="subj"
            ref={line}
            rows={1}
            value={subject}
            onChange={(e) => setSubject(e.target.value.replace(/\n/g, ' '))}
            maxLength={140}
          />
        </p>
        <textarea
          className="words"
          ref={area}
          aria-label="Message"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          spellCheck
        />
        <p className="small">
          {!state.rules.company
            ? 'Add your company name in Rules so people know who is writing. '
            : !state.rules.address
              ? 'Add your postal address in Rules, because US law asks for one in email like this. '
              : ''}
          In small print below: {state.rules.address ? 'your postal address and ' : ''}how to say stop.
        </p>
        <div className="send">
          <div className="acts main">
            <button className="btn go" id="approve">
              Approve and send
            </button>
            <button
              type="button"
              className="btn soft"
              id="skip"
              onClick={() => {
                done()
                store.run(
                  { do: 'skip', id: m.id },
                  `Skipped. ${later ? `The next one to ${f} waits its turn.` : `That was the last one for ${f}.`}`,
                )
              }}
            >
              Skip
            </button>
          </div>
          <div className="acts more">
            <button
              type="button"
              className="btn soft"
              onClick={() => {
                done()
                store.run({ do: 'stop', quote: q.id }, `No more follow-ups to ${f}.`)
              }}
            >
              Stop following up
            </button>
            {!store.live && (
              <button
                type="button"
                className="link"
                onClick={() =>
                  navigator.clipboard?.writeText(`${subject}\n\n${body}\n\n${smallPrint(state.rules)}`).then(
                    () => {
                      setCopied(true)
                      setTimeout(() => setCopied(false), 1800)
                    },
                    () => {},
                  )
                }
              >
                {copied ? 'Copied' : 'Copy the text'}
              </button>
            )}
          </div>
        </div>
      </form>
      <p className="next">
        {later
          ? `If ${f} stays quiet, the next one is ready ${later === state.today ? 'today' : `on ${dated(later)}`}.`
          : `This is the last one. If ${f} stays quiet, the quote closes ${state.rules.grace === 7 ? 'a week' : `${state.rules.grace} days`} later.`}
      </p>
    </>
  )
}

const FIX: Kind[] = ['yes', 'talk', 'question', 'price', 'later', 'noted', 'other', 'no', 'stop']
export function Answer({
  q,
  store,
  state,
  done,
  open,
}: {
  q: Quote
  store: Store
  state: State
  done: () => void
  open: (id: string) => void
}) {
  const [ask, setAsk] = useState<'' | 'won' | 'lost' | 'later' | 'fix'>(''),
    [value, setValue] = useState(String(q.value)),
    r = q.reply!,
    f = who(q)
  const last = [...state.messages].reverse().find((x) => x.quote === q.id && x.state === 'sent')
  const title: Partial<Record<Kind, string>> = {
    yes: 'wants to go ahead',
    talk: 'wants to talk',
    question: 'has a question',
    price: 'is talking about price',
    unsure: 'wrote back',
  }
  const go = (a: Parameters<Store['run']>[0], text: string) => {
    done()
    store.run(a, text)
  }
  return (
    <>
      <Head q={q} open={open}>
        {q.name} {title[r.kind] || 'wrote back'}
      </Head>
      {last && (
        <p className="cue">
          You wrote on {long(last.sentOn as Day)}: {last.body.split('\n\n')[1]?.slice(0, 150)}
        </p>
      )}
      <blockquote className="said">
        {r.text}
        <footer>
          {dated(r.on)}
          {r.because && r.kind !== 'unsure'
            ? `. Read as “${KINDS[r.kind].is.toLowerCase()}” because of “${r.because}”. `
            : '. '}
          <button className="link" onClick={() => setAsk(ask === 'fix' ? '' : 'fix')} aria-expanded={ask === 'fix'}>
            Not right?
          </button>
        </footer>
      </blockquote>
      {ask === 'fix' && (
        <div className="pick" role="group" aria-label="What did they mean?">
          {FIX.filter((k) => k !== r.kind).map((k) => (
            <button
              key={k}
              onClick={() => go({ do: 'resort', quote: q.id, kind: k }, `Changed to “${KINDS[k].is.toLowerCase()}”.`)}
            >
              {KINDS[k].is}
            </button>
          ))}
        </div>
      )}
      <div className="acts">
        {q.phone ? (
          <a className="btn go" href={call(q.phone)}>
            {Icon.phone}Call {q.phone}
          </a>
        ) : (
          <a className="btn go" href={`mailto:${q.email}`}>
            Write to {f}
          </a>
        )}
        <button className="btn soft" aria-expanded={ask === 'won'} onClick={() => setAsk(ask === 'won' ? '' : 'won')}>
          Signed
        </button>
        <button
          className="btn soft"
          aria-expanded={ask === 'lost'}
          onClick={() => setAsk(ask === 'lost' ? '' : 'lost')}
        >
          Not this time
        </button>
        <button
          className="btn soft"
          aria-expanded={ask === 'later'}
          onClick={() => setAsk(ask === 'later' ? '' : 'later')}
        >
          Later
        </button>
        <button className="btn soft" onClick={() => go({ do: 'resume', quote: q.id }, `Following up with ${f} again.`)}>
          Keep following up
        </button>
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
          onPick={(on) => go({ do: 'later', quote: q.id, on }, `One message goes to ${f} ${soon(on, state.today)}.`)}
        />
      )}
      <p className="next">Follow-ups to {f} stopped the moment this came in.</p>
    </>
  )
}

export function Won({
  value,
  setValue,
  onDone,
}: {
  value: string
  setValue: (v: string) => void
  onDone: (v: number) => void
}) {
  return (
    <form
      className="ask-in"
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        onDone(Math.max(0, parseInt(value.replace(/[^\d]/g, ''), 10) || 0))
      }}
    >
      <label htmlFor="amt">Signed for</label>
      <span className="money">
        <input id="amt" inputMode="numeric" autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
      </span>
      <button className="btn">Mark as signed</button>
    </form>
  )
}
export const WHY = ['Went with someone else', 'Price', 'Timing', 'Not doing it']
export function Lost({ onPick }: { onPick: (why: string) => void }) {
  return (
    <div className="pick" role="group" aria-label="What decided it?">
      <span>What decided it?</span>
      {WHY.map((w) => (
        <button key={w} onClick={() => onPick(w)}>
          {w}
        </button>
      ))}
    </div>
  )
}
export function Later({ state, onPick }: { state: State; onPick: (d: Day) => void }) {
  const t = state.today,
    y = +t.slice(0, 4),
    spring = makeDay(y, 3, 15),
    at = (d: Day) => sendDay(d, state.rules)
  const picks: [string, Day][] = [
    ['In two weeks', at(addDays(t, 14))],
    ['In a month', at(addDays(t, 30))],
    ['In three months', at(addDays(t, 90))],
    ['In spring', at(between(t, spring) > 10 ? spring : makeDay(y + 1, 3, 15))],
  ]
  return (
    <div className="pick" role="group" aria-label="When should it check back?">
      <span>Check back</span>
      {picks.map(([l, d]) => (
        <button key={l} onClick={() => onPick(d)}>
          {l}
        </button>
      ))}
      <label className="date">
        or on
        <input type="date" min={addDays(t, 1)} onChange={(e) => e.target.value > t && onPick(e.target.value)} />
      </label>
    </div>
  )
}

function Call({
  q,
  m,
  store,
  done,
  open,
}: {
  q: Quote
  m: Message
  store: Store
  done: () => void
  open: (id: string) => void
}) {
  const [text, setText] = useState(''),
    f = who(q),
    [ask, voicemail] = m.body.split('\n\n')
  return (
    <>
      <Head q={q} open={open}>
        Call {q.name}
      </Head>
      <p className="cue">
        There is no email for {f}, so this one is a call. {ask}
      </p>
      {voicemail && (
        <blockquote className="said call">
          {voicemail.replace(/^If it goes to voicemail: /, '').replace(/^"|"$/g, '')}
          <footer>If it goes to voicemail</footer>
        </blockquote>
      )}
      <div className="acts">
        {q.phone && (
          <a className="btn go" href={call(q.phone)}>
            {Icon.phone}Call {q.phone}
          </a>
        )}
        <button
          className="btn soft"
          onClick={() => {
            done()
            store.run({ do: 'called', id: m.id }, `Noted. ${f} comes up again if you hear nothing.`)
          }}
        >
          No answer, left a message
        </button>
        <button
          className="btn soft"
          onClick={() => {
            done()
            store.run({ do: 'skip', id: m.id }, 'Skipped.')
          }}
        >
          Skip this one
        </button>
      </div>
      <form
        className="heard"
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim()) {
            done()
            store.run({ do: 'called', id: m.id, text }, 'Noted.')
          }
        }}
      >
        <label htmlFor="heard">What did {f} say?</label>
        <textarea
          id="heard"
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Wants to wait until spring"
        />
        <button className="btn soft" disabled={!text.trim()}>
          Save
        </button>
      </form>
    </>
  )
}

/** What happened without the owner, so nothing is ever decided behind their back. */
function Sorted({ state, open }: { state: State; open: (id: string) => void }) {
  const items = useMemo(
    () =>
      state.log
        .filter((e) => between(e.on, state.today) <= 1 && e.type === 'reply')
        .map((e) => state.quotes.find((q) => q.id === e.quote)!)
        .filter(
          (q, i, a) => q && q.reply && ['lost', 'later', 'stopped', 'open'].includes(q.status) && a.indexOf(q) === i,
        ),
    [state],
  )
  if (!items.length) return null
  const line = (q: Quote) =>
    q.status === 'later'
      ? `asked for ${soon(q.backOn as Day, state.today)}`
      : q.reply!.kind === 'auto'
        ? 'is away, so the next one waits'
        : q.reply!.kind === 'noted'
          ? 'has the quote, still deciding'
          : q.status === 'stopped'
            ? 'asked not to be contacted'
            : (q.why || 'closed').replace(/^./, (c) => c.toLowerCase())
  return (
    <section className="sorted">
      <header>
        <h2>Sorted for you</h2>
      </header>
      <ul>
        {items.map((q) => (
          <li key={q.id}>
            <button className="link" onClick={() => open(q.id)}>
              {q.name}
            </button>{' '}
            {line(q)}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Clear({ store, state, open }: { store: Store; state: State; open: (id: string) => void }) {
  if (store.live && (!state.quotes.length || !state.rules.owner))
    return (
      <div className="clear">
        <ol className="first">
          <li data-done={!!state.rules.owner}>
            <div>
              <h2>Put your name on the messages</h2>
              <p>
                {state.rules.owner
                  ? `They are signed ${[state.rules.owner, state.rules.company].filter(Boolean).join(', ')}.`
                  : 'Homeowners should see who is writing.'}
              </p>
            </div>
            <a className={`btn ${state.rules.owner ? 'soft' : 'go'}`} href="#rules">
              {state.rules.owner ? 'Change' : 'Add your name'}
            </a>
          </li>
          <li data-done={!!state.quotes.length}>
            <div>
              <h2>Add the quotes nobody has answered</h2>
              <p>
                {state.quotes.length
                  ? `${state.quotes.length} on the list.`
                  : 'Paste them from a spreadsheet or your CRM, or type them into the Google Sheet.'}
              </p>
            </div>
            <a className={`btn ${state.rules.owner && !state.quotes.length ? 'go' : 'soft'}`} href="#add">
              Add quotes
            </a>
          </li>
        </ol>
        {store.info.test && (
          <p>
            Until you switch it on in Rules, every message goes to {store.info.testTo || 'you'} and not to a customer.
          </p>
        )}
      </div>
    )
  const going = state.quotes.filter((q) => q.status === 'open'),
    out = state.messages.filter((m) => m.state === 'approved').length
  const next = going
    .map((q) => dueOn(q, state))
    .concat(state.quotes.filter((q) => q.status === 'later').map((q) => q.backOn || null))
    .filter((d): d is Day => !!d && d > state.today)
    .sort()[0]
  return (
    <div className="clear">
      <p>
        {out ? `${out} ${out === 1 ? 'message is' : 'messages are'} on the way. ` : ''}
        {going.length
          ? `${going.length} ${going.length === 1 ? 'quote is' : 'quotes are'} still being followed up.`
          : state.quotes.length
            ? 'Every quote has an answer or is closed.'
            : 'There are no quotes here yet.'}{' '}
        {next &&
          `The next thing for you is ${soon(next, state.today) === 'tomorrow' ? 'tomorrow morning' : `on ${dated(next)}`}.`}
      </p>
      <div className="acts">
        {!state.quotes.length ? (
          <a className="btn go" href="#add">
            Add your quotes
          </a>
        ) : (
          !store.live && (
            <button className="btn go" onClick={store.tomorrow}>
              {Icon.next}Go to the next day
            </button>
          )
        )}
      </div>
      <div className="queue">
        <Sorted state={state} open={open} />
      </div>
    </div>
  )
}

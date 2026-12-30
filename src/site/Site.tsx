import { useMemo, useState, type CSSProperties } from 'react'
import {
  KINDS,
  STOP_LINE,
  act,
  addDays,
  long,
  makeQuote,
  money,
  sent,
  signature,
  sort,
  start,
  steps,
  write,
  weekday,
  WEEKDAYS,
  type Day,
  type Quote,
  type State,
} from '../engine/index.ts'
import { SAMPLE_RULES } from '../demo/sample.ts'
import { Mark, keepGuest, useGuest } from '../ui/bits.tsx'
import { localToday } from '../ui/today.ts'
import { CONTACT } from '../config.ts'
import { Hero } from './Hero.tsx'

export function Site() {
  const guest = useGuest()
  const [owner, setOwner] = useState(guest.owner || (guest.company ? '' : SAMPLE_RULES.owner!))
  const [company, setCompany] = useState(guest.company || SAMPLE_RULES.company!)
  const rules = useMemo(
    () => ({
      owner: guest.owner || SAMPLE_RULES.owner!,
      company: guest.company || SAMPLE_RULES.company!,
      phone: guest.phone || (guest.company ? '' : SAMPLE_RULES.phone!),
    }),
    [guest],
  )
  return (
    <>
      <main>
        <Hero rules={rules} guest={guest.company} />
        <Letters owner={owner} company={company} phone={rules.phone} setOwner={setOwner} setCompany={setCompany} />
        <Replies owner={owner} company={company} />
        <Count />
        <Never />
        <Lives />
        <Ask />
      </main>
      <footer>
        <p>
          <Mark size={26} />
          <span>
            Headlap is how far a slate reaches over the one two rows below it. It is what keeps the water out when one
            slips.
          </span>
        </p>
        <p>
          Two Ladders Roofing and its customers are invented. The rules that decide what goes out, and when to stop, are
          the ones the real system runs.
        </p>
      </footer>
    </>
  )
}

const JOBS = [
  ['New roof', 'a new roof'],
  ['Leak repair', 'a leak repair'],
  ['Flat roof over the garage', 'a flat roof'],
  ['Gutters', 'gutters'],
  ['Skylight replacement', 'a skylight'],
] as const

function Letters({
  owner,
  company,
  phone,
  setOwner,
  setCompany,
}: {
  owner: string
  company: string
  phone: string
  setOwner: (s: string) => void
  setCompany: (s: string) => void
}) {
  const today = localToday()
  const [job, setJob] = useState<string>('New roof'),
    [old, setOld] = useState(false)
  const s: State = start(today, { owner: owner.trim() || 'Your name', company: company.trim(), phone })
  const q = makeQuote(
    {
      name: 'Dana Whitlock',
      email: 'dana@example.com',
      job,
      street: '418 Alder Street',
      value: 18400,
      sentOn: addDays(today, old ? -96 : 0),
      extra: job === 'New roof' ? 'haul-away and new pipe boots' : '',
    },
    s,
    'sample',
  )
  let gone = 0
  const gaps = q.track === 'wake' ? s.rules.wake : s.rules.gaps
  const letters = Array.from({ length: steps(q.track, s.rules) }, (_, i) => {
    gone += gaps[i]
    return { day: gone, ...write(q, i, s.rules, addDays(today, gone)) }
  })
  return (
    <section className="letters band">
      <h2>Read every message before it goes out</h2>
      <p className="mad">
        This is what <Fill label="Your first name" value={owner} onChange={setOwner} hint="Your name" /> at{' '}
        <Fill label="Your company" value={company} onChange={setCompany} hint="Your company" /> would send about{' '}
        <Pick label="Kind of job" value={job} onChange={setJob} options={JOBS} /> quoted{' '}
        <Pick
          label="How old the quote is"
          value={old ? 'old' : 'new'}
          onChange={(v) => setOld(v === 'old')}
          options={[
            ['new', 'today'],
            ['old', 'three months ago'],
          ]}
        />
        .
      </p>
      <ol className={`posts n${letters.length}`} tabIndex={0} aria-label="The messages, in order">
        {letters.map((m, i) => (
          <li key={i}>
            <h3>{old ? (m.day ? `Day ${m.day}` : 'The first morning') : `Day ${m.day}`}</h3>
            <div className="post">
              {m.body
                .replace(`\n\n${signature(s.rules)}`, '')
                .split('\n\n')
                .map((p, k) => (
                  <p key={k}>{p}</p>
                ))}
              <p className="sig">{signature(s.rules)}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="after">
        The moment they answer, the rest never go out. Under every message, in small print: your postal address, because
        US law asks for it, and “{STOP_LINE}”
      </p>
    </section>
  )
}

function Fill({
  label,
  value,
  onChange,
  hint,
}: {
  label: string
  value: string
  onChange: (s: string) => void
  hint: string
}) {
  return (
    <span className="fill">
      <span aria-hidden="true">{value || hint}</span>
      <input
        aria-label={label}
        value={value}
        placeholder={hint}
        maxLength={44}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        autoComplete="off"
      />
    </span>
  )
}
function Pick<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T | string
  onChange: (s: string) => void
  options: readonly (readonly [T | string, string])[]
}) {
  return (
    <span className="fill pick">
      <span aria-hidden="true">{options.find(([k]) => k === value)?.[1]}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([k, t]) => (
          <option key={k} value={k}>
            {t}
          </option>
        ))}
      </select>
    </span>
  )
}

const SAY = [
  'No, still leaking in the hallway',
  'Check back after the holidays',
  'Can you do it for under 15k?',
  'Went with my brother in law',
  'Yes! When can you start?',
  'Does that include the gutters?',
  'Please stop emailing me',
  'Who is this?',
]

function Replies({ owner, company }: { owner: string; company: string }) {
  const today = localToday()
  const [text, setText] = useState(SAY[1])
  const base = useMemo(() => {
    let s = act(start(today, { owner: owner || 'Dale', company }), {
      do: 'add',
      quotes: [
        {
          name: 'Dana Whitlock',
          email: 'dana@example.com',
          job: 'New roof',
          street: '418 Alder Street',
          value: 18400,
          sentOn: addDays(today, -96),
        },
      ],
      source: 'sample',
    })
    const q = s.quotes[0],
      w = write(q, 0, s.rules, today)
    s = {
      ...s,
      messages: [
        {
          id: 'M1',
          quote: q.id,
          track: 'wake',
          step: 0,
          dueOn: today,
          state: 'approved',
          sentOn: '',
          edited: false,
          ...w,
        },
      ],
    }
    return sent(s, 'M1')
  }, [today, owner, company])
  const has = text.trim().length > 0
  const r = sort(text, today, base.rules.days, { track: 'wake', step: 0 }),
    k = KINDS[r.kind]
  const after: Quote | undefined = has ? act(base, { do: 'hear', quote: base.quotes[0].id, text }).quotes[0] : undefined
  const tone =
    { yes: 'hot', talk: 'hot', price: 'hot', question: 'hot', unsure: 'hot', stop: 'shut', no: 'shut', other: 'shut' }[
      r.kind as string
    ] || 'wait'
  return (
    <section className="replies band">
      <h2>Then someone writes back</h2>
      <div className="talk">
        <div>
          <blockquote>
            <b>{owner || 'You'} wrote</b>
            {base.messages[0].body.split('\n\n')[1]}
          </blockquote>
          <label htmlFor="say">Dana answers. Type anything a homeowner might say.</label>
          <textarea id="say" rows={3} value={text} maxLength={400} onChange={(e) => setText(e.target.value)} />
          <div className="chips" role="group" aria-label="Examples">
            {SAY.map((t) => (
              <button key={t} aria-pressed={t === text} onClick={() => setText(t)}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className={`verdict ${has ? tone : 'wait'}`} aria-live="polite">
          {has ? (
            <>
              <p className="is wide">{k.is}</p>
              {r.because && r.kind !== 'unsure' && <p className="why">because of “{r.because}”</p>}
              <p className="does">{k.does}</p>
              {after?.status === 'later' && after.backOn && (
                <p className="does">
                  For Dana that is{' '}
                  <b>
                    {WEEKDAYS[weekday(after.backOn as Day)]}, {long(after.backOn as Day)}
                  </b>
                  .
                </p>
              )}
            </>
          ) : (
            <p className="does">Type an answer, or pick one from the list.</p>
          )}
        </div>
      </div>
      <p className="after">
        Headlap never replies to a homeowner by itself. It decides whether to stop, wait or fetch you.
      </p>
    </section>
  )
}

const SHARES = [
  ['0.33', 'a third'],
  ['0.5', 'half'],
  ['0.67', 'two thirds'],
  ['0.8', 'most'],
] as const
function Count() {
  const [n, setN] = useState(15),
    [avg, setAvg] = useState(12000),
    [share, setShare] = useState('0.5'),
    [back, setBack] = useState(20)
  const quiet = Math.round(n * 12 * +share),
    jobs = Math.round(quiet / back)
  return (
    <section className="count band">
      <h2>Count your own</h2>
      <div className="sums">
        <div>
          <Slide
            id="n"
            label="Quotes you send in a month"
            value={n}
            min={2}
            max={80}
            onChange={setN}
            show={String(n)}
          />
          <Slide
            id="avg"
            label="What an average job is worth"
            value={avg}
            min={1000}
            max={50000}
            step={500}
            onChange={setAvg}
            show={money(avg)}
          />
          <div className="slide">
            <span id="sh">How many never answer</span>
            <div className="seg" role="radiogroup" aria-labelledby="sh">
              {SHARES.map(([v, t]) => (
                <button key={v} role="radio" aria-checked={share === v} onClick={() => setShare(v)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="total">
          <p>
            In a year you price <b className="num">{quiet}</b> jobs and never hear back. Together they are worth
          </p>
          <p className="wide num big" style={{ '--len': money(quiet * avg).length } as CSSProperties}>
            {money(quiet * avg)}
          </p>
          <p className="win">
            If following up brings back one in{' '}
            <span className="step">
              <button aria-label="Fewer come back" onClick={() => setBack(Math.min(60, back + 5))}>
                −
              </button>
              <b className="num">{back}</b>
              <button aria-label="More come back" onClick={() => setBack(Math.max(5, back - 5))}>
                +
              </button>
            </span>
            , that is{' '}
            <b className="num">
              {jobs} {jobs === 1 ? 'job' : 'jobs'}
            </b>{' '}
            and <b className="num">{money(jobs * avg)}</b>.
          </p>
          <p className="fine">Your numbers and simple arithmetic, not a forecast.</p>
        </div>
      </div>
    </section>
  )
}
function Slide({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  show,
}: {
  id: string
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (n: number) => void
  show: string
}) {
  return (
    <div className="slide">
      <label htmlFor={id}>{label}</label>
      <output className="wide num" htmlFor={id}>
        {show}
      </output>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--p': `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        onChange={(e) => onChange(+e.target.value)}
      />
    </div>
  )
}

const NEVER = [
  [
    'Send a word you have not read',
    'Every message waits for your tap. Later you can let it send the second and third ones by itself, if you want to.',
  ],
  [
    'Haggle, or answer a question for you',
    'Anything about price, scope or dates stops the follow-ups and comes to you with their number.',
  ],
  [
    'Write to someone who said stop',
    'The address is remembered, so adding the customer again by mistake changes nothing.',
  ],
  ['Go past four messages', 'Then the quote closes as “never answered”, and you know where you stand.'],
  [
    'Send at night, on a Sunday or at Christmas',
    'You set the days and the hours. Anything you approve in the evening waits for the morning.',
  ],
]
function Never() {
  return (
    <section className="never band">
      <h2>What it will never do</h2>
      <ul>
        {NEVER.map(([a, b]) => (
          <li key={a}>
            <h3>{a}</h3>
            <p>{b}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

const QA = [
  [
    'I already have a CRM',
    'Keep it. Export the quotes nobody has answered and paste them in. If your CRM can send follow-ups and nobody has set them up, I can do that there instead.',
  ],
  [
    'Will people know?',
    'The messages come from your address, in words you approved, and the answers land in your inbox. If someone asks, say you have help keeping up.',
  ],
  [
    'What if I am on a roof all day?',
    'Nothing breaks. Messages wait until you approve them, and the morning email only comes when there is something for you.',
  ],
  [
    'What about customers with no email?',
    'They turn into a call list with the number, the job and what to say if it goes to voicemail.',
  ],
]
function Lives() {
  return (
    <section className="lives band">
      <div className="where">
        <h2>It lives in your own Google account</h2>
        <p>
          Your quotes sit in a Google Sheet, the messages go out from your Gmail, and nobody else holds your customer
          list. There is nothing new to log in to. If you stop using it, you keep everything.
        </p>
        <ol>
          <li>You send me the quotes nobody has answered.</li>
          <li>We go through the wording together until it sounds like you.</li>
          <li>It runs for two days sending only to you. Then you switch it on.</li>
        </ol>
      </div>
      <dl>
        {QA.map(([q, a]) => (
          <div key={q}>
            <dt>{q}</dt>
            <dd>{a}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Ask() {
  return (
    <section className="ask band">
      <div>
        <h2>Send me ten old quotes</h2>
        <p>
          A name, an amount and a rough date for each is enough. You get back the message I would send to every one of
          them, and you keep those whether we work together or not.
        </p>
        {CONTACT.href ? (
          <a className="btn go" href={CONTACT.href}>
            {CONTACT.label || 'Get in touch'}
          </a>
        ) : (
          <p className="how">Just reply to the message that brought you here.</p>
        )}
      </div>
      <a className="btn plain" href={`app.html${keepGuest()}#add`}>
        Or paste them in yourself
      </a>
    </section>
  )
}

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, ahead, dueOn, plan, sent, setDay, start, todo } from '../src/engine/state.ts'
import { morning, numbers, weekly } from '../src/engine/numbers.ts'
import { problems, write } from '../src/engine/write.ts'
import { addDays, sendDay, weekday } from '../src/engine/dates.ts'
import type { Draft, State } from '../src/engine/types.ts'

const MON = '2026-11-02'
const me = { company: 'Two Ladders Roofing', owner: 'Dale', phone: '(614) 555-0142' }
const add = (quotes: Draft[], today = MON, rules = {}): State =>
  act(start(today, { ...me, ...rules }), { do: 'add', quotes, source: 'typed' })
const dana: Draft = { name: 'Dana Whitlock', email: 'dana@example.com', job: 'New roof', value: 18400, sentOn: MON }
/** Lives through one day the way the installed system does: write, approve everything, send. */
const live = (s: State, day: string) => {
  let x = plan(setDay(s, day))
  x = act(x, { do: 'approveAll' })
  for (const m of x.messages) if (m.state === 'approved') x = sent(x, m.id)
  return x
}

test('follows the schedule and only sends on working days', () => {
  let s = add([dana])
  const days: string[] = []
  for (let i = 0; i < 45; i++) {
    const n = s.messages.length
    s = live(s, addDays(MON, i))
    if (s.messages.length > n) days.push(addDays(MON, i))
  }
  // quote Mon Nov 2: +2 Wed, +3 is Saturday so Monday, +5 is Saturday so Monday, +10 is Thanksgiving so Friday
  assert.deepEqual(days, ['2026-11-04', '2026-11-09', '2026-11-16', '2026-11-27'])
  assert.ok(days.every((d) => ![0, 6].includes(weekday(d))))
  assert.equal(s.quotes[0].status, 'quiet')
})

test('the plan shown to the owner is the plan that happens', () => {
  assert.deepEqual(ahead(add([dana]).quotes[0], add([dana])), ['2026-11-04', '2026-11-09', '2026-11-16', '2026-11-27'])
})

test('keeps quiet on holidays', () => {
  const days = { days: [1, 2, 3, 4, 5] }
  assert.deepEqual(
    ['2027-01-01', '2026-12-25', '2027-11-25', '2028-07-04', '2026-11-19'].map((d) => sendDay(d, days)),
    ['2027-01-04', '2026-12-28', '2027-11-26', '2028-07-05', '2026-11-19'],
  )
})

test('never writes again after an answer', () => {
  for (const text of ['We went with another company', 'No thanks', 'stop', 'Does it include gutters?', "Let's do it"]) {
    let s = live(add([dana]), '2026-11-04')
    s = act(s, { do: 'hear', quote: s.quotes[0].id, text })
    for (let i = 0; i < 60; i++) s = live(s, addDays('2026-11-05', i))
    assert.equal(s.messages.filter((m) => m.state === 'sent').length, 1, text)
  }
})

test('takes back a message that was ready when the answer came first', () => {
  let s = live(add([dana]), '2026-11-04')
  s = plan(setDay(s, '2026-11-09'))
  assert.equal(todo(s)[0].type, 'message')
  s = act(s, { do: 'hear', quote: s.quotes[0].id, text: 'We hired someone else' })
  assert.deepEqual(
    s.messages.map((m) => m.state),
    ['sent', 'dropped'],
  )
  assert.equal(s.quotes[0].status, 'lost')
  assert.equal(todo(s).length, 0)
})

test('checks back when they asked, once, then leaves them be', () => {
  let s = live(add([dana]), '2026-11-04')
  s = act(s, { do: 'hear', quote: s.quotes[0].id, text: 'Not now. Try me after the holidays.' })
  assert.equal(s.quotes[0].backOn, '2027-01-06')
  const out: string[] = []
  for (let i = 0; i < 120; i++) {
    const d = addDays('2026-11-05', i),
      n = s.messages.length
    s = live(s, d)
    if (s.messages.length > n) out.push(`${d} ${s.messages.at(-1)!.body.split('\n')[2]}`)
  }
  assert.deepEqual(out, [
    '2027-01-06 You asked me to check back about the new roof around now. Is this a good time to pick it up again?',
    "2027-01-12 No rush on the new roof. I'll leave it with you now. When you're ready, reply here and I'll pull the quote back up.",
  ])
  assert.equal(s.quotes[0].status, 'quiet')
})

test('a receipt or an automatic reply does not count as an answer', () => {
  let s = live(add([dana]), '2026-11-04')
  s = act(s, { do: 'hear', quote: s.quotes[0].id, text: 'Got it, thanks!' })
  assert.equal(s.quotes[0].status, 'open')
  assert.equal(numbers(s).answered.n, 0)
  s = act(s, { do: 'hear', quote: s.quotes[0].id, text: 'Automatic reply: out of the office until November 20' })
  assert.equal(dueOn(s.quotes[0], s), '2026-11-20')
})

test('stop is remembered even if the customer is added again', () => {
  let s = live(add([dana]), '2026-11-04')
  s = act(s, { do: 'hear', quote: s.quotes[0].id, text: 'Please stop emailing me' })
  s = act(s, {
    do: 'add',
    quotes: [{ ...dana, email: 'DANA@example.com', job: 'Gutters', value: 900 }],
    source: 'pasted',
  })
  assert.equal(s.quotes[1].status, 'stopped')
  for (let i = 0; i < 30; i++) s = live(s, addDays('2026-11-05', i))
  assert.equal(s.messages.filter((m) => m.state === 'sent').length, 1)
})

test('old quotes start with "did you ever get it done?" and go out a few a day, biggest first', () => {
  const old = Array.from({ length: 20 }, (_, i) => ({
    name: `Person ${i}`,
    email: `p${i}@example.com`,
    job: 'New roof',
    value: 1000 * (i + 1),
    sentOn: '2026-08-10',
  }))
  let s = plan(add(old))
  assert.equal(s.messages.length, 8)
  assert.equal(s.messages[0].quote, s.quotes[19].id)
  assert.match(s.messages[0].body, /back in August\. Did you ever get it done\?/)
  s = live(s, MON)
  s = live(s, addDays(MON, 1))
  assert.equal(s.messages.length, 16)
})

test('asking rules: every message, only the first, or none', () => {
  const run = (ask: 'every' | 'first' | 'never') => {
    let s = plan(setDay(add([dana], MON, { ask }), '2026-11-04'))
    const a = s.messages[0].state
    s = act(s, { do: 'approveAll' })
    s = sent(s, s.messages[0].id)
    s = plan(setDay(s, '2026-11-09'))
    return [a, s.messages[1].state]
  }
  assert.deepEqual(run('every'), ['waiting', 'waiting'])
  assert.deepEqual(run('first'), ['waiting', 'approved'])
  assert.deepEqual(run('never'), ['approved', 'approved'])
})

test('a quote with no email becomes a call with something to say', () => {
  let s = plan(setDay(add([{ ...dana, email: '', phone: '(614) 555-0110' }], MON, { ask: 'never' }), '2026-11-04'))
  assert.deepEqual([s.messages[0].via, s.messages[0].state], ['call', 'waiting'])
  s = act(s, { do: 'called', id: s.messages[0].id, text: 'They want to wait until spring' })
  assert.deepEqual([s.quotes[0].status, s.quotes[0].backOn], ['later', '2027-03-15'])
})

test('unapproved messages never go out and never go stale', () => {
  let s = plan(setDay(add([dana]), '2026-11-04'))
  assert.match(s.messages[0].body, /reached you on Monday/)
  s = plan(setDay(s, '2026-11-20'))
  assert.equal(s.messages.length, 1)
  assert.match(s.messages[0].body, /reached you on November 2/)
  s = act(s, { do: 'edit', id: s.messages[0].id, subject: 'Hi', body: 'My own words here, thanks.' })
  s = plan(setDay(s, '2026-11-24'))
  assert.equal(s.messages[0].body, 'My own words here, thanks.')
})

test('correcting a misread reply undoes what it did', () => {
  let s = live(add([dana]), '2026-11-04')
  const id = s.quotes[0].id
  s = act(s, { do: 'hear', quote: id, text: 'stop' })
  s = act(s, { do: 'resort', quote: id, kind: 'yes' })
  assert.equal(s.quotes[0].status, 'answered')
  assert.deepEqual(s.never, [])
  s = act(s, { do: 'win', quote: id, value: 19000 })
  assert.deepEqual([numbers(s).won.n, numbers(s).won.value], [1, 19000])
})

test('the same quote is not added twice', () => {
  const s = act(add([dana]), {
    do: 'add',
    quotes: [
      { ...dana, email: 'Dana@Example.com ' },
      { ...dana, job: 'Gutters' },
    ],
    source: 'pasted',
  })
  assert.equal(s.quotes.length, 2)
})

test('actions on things that are gone change nothing', () => {
  const s = add([dana])
  assert.equal(act(s, { do: 'approve', id: 'M99' }), s)
  assert.equal(act(s, { do: 'win', quote: 'Q9' }), s)
})

test('rules are kept inside sensible limits', () => {
  const s = act(add([dana]), {
    do: 'rules',
    rules: { gaps: [0, 500, NaN as number], days: [], perDay: 9999, from: '19:00', to: '08:00' },
  })
  assert.deepEqual(
    [s.rules.gaps, s.rules.days, s.rules.perDay, s.rules.from, s.rules.to],
    [[1, 90, 1], [1, 2, 3, 4, 5], 60, '08:30', '17:30'],
  )
})

test('checks wording it did not write itself', () => {
  const s = add([{ ...dana, note: 'Wife handles the money, be careful' }]),
    q = s.quotes[0],
    sign = '\n\nDale\nTwo Ladders Roofing, (614) 555-0142'
  for (const track of ['new', 'wake', 'back'] as const)
    for (const tone of ['plain', 'warm', 'short'] as const)
      for (let i = 0; i < 4; i++)
        assert.deepEqual(
          problems(write({ ...q, track }, i, { ...s.rules, tone }, '2026-12-30').body, q, s.rules),
          [],
          `${track} ${tone} ${i}`,
        )
  assert.deepEqual(problems(`Hi Dana, your $18,400 quote still stands. Any questions?${sign}`, q, s.rules), [])
  for (const bad of [
    'Hi Dana, I can do it for $15,000 this week only.',
    'Hi Dana, 10% off if you sign now, just let me know.',
    'Hi [first name], did the quote reach you okay?',
    'Hi Dana, see https://example.com for more on us.',
    'ok',
    'Hi Dana, wife handles the money, be careful, so call her?',
  ])
    assert.notDeepEqual(problems(bad + sign, q, s.rules), [], bad)
})

test('the emails to the owner say what matters and stay quiet when nothing does', () => {
  let s = live(
    add([
      dana,
      {
        name: 'Luis Ortega',
        email: 'luis@example.com',
        job: 'Metal roof',
        value: 26300,
        sentOn: MON,
        phone: '(614) 555-0111',
      },
    ]),
    '2026-11-04',
  )
  assert.equal(morning(s), null)
  s = act(s, { do: 'hear', quote: s.quotes[1].id, text: 'Yes please go ahead' })
  assert.equal(morning(s)!.subject, '1 person is waiting to hear from you')
  assert.equal(morning(s)!.lines[0], 'Luis Ortega, metal roof, $26,300. "Yes please go ahead" (614) 555-0111')
  s = act(s, { do: 'win', quote: s.quotes[1].id })
  assert.equal(weekly(s).subject, '1 signed last week, worth $26,300')
})

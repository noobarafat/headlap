/**
 * Every rule about what happens next lives here, as plain functions from one state to the next.
 * The demo in the browser and the installed Google system both run this file.
 */
import type { Action, Day, Draft, Entry, Kind, Message, Quote, Rules, State } from './types.ts'
import { addDays, between, isDay, later, sendDay, soon } from './dates.ts'
import { sort } from './sort.ts'
import { firstName, steps, theJob, write } from './write.ts'

export const RULES: Rules = {
  company: '',
  owner: '',
  phone: '',
  address: '',
  gaps: [2, 3, 5, 10],
  wake: [0, 5, 9],
  wakeAfter: 21,
  days: [1, 2, 3, 4, 5],
  from: '08:30',
  to: '17:30',
  perDay: 8,
  ask: 'every',
  tone: 'plain',
  grace: 7,
}
const BACK = [0, 6]

export const start = (today: Day, rules: Partial<Rules> = {}): State => ({
  v: 1,
  today,
  rules: { ...RULES, ...rules },
  quotes: [],
  messages: [],
  log: [],
  never: [],
})
export const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`
const mail = (s: string) => s.trim().toLowerCase()
const copy = (s: State): State => structuredCloneSafe(s)
/** Apps Script has no structuredClone. The state is plain data, so this is enough. */
function structuredCloneSafe<T>(x: T): T {
  return JSON.parse(JSON.stringify(x))
}

function nextId(prefix: string, ids: string[], from: number) {
  return prefix + (ids.reduce((m, id) => Math.max(m, +id.replace(/\D/g, '') || 0), from) + 1)
}
const note = (s: State, quote: string, type: Entry['type'], text: string, on: Day = s.today) => {
  s.log.push({ on, quote, type, text })
}
export const find = (s: State, id: string) => s.quotes.find((q) => q.id === id)
export const pending = (s: State, quote: string) =>
  s.messages.find((m) => m.quote === quote && (m.state === 'waiting' || m.state === 'approved'))

export function makeQuote(d: Draft, s: Pick<State, 'today' | 'rules' | 'quotes'>, source: Quote['source']): Quote {
  const sentOn = isDay(d.sentOn) && d.sentOn <= s.today ? d.sentOn : s.today
  const lastOn = isDay(d.lastOn) && d.lastOn >= sentOn && d.lastOn <= s.today ? d.lastOn : sentOn
  return {
    id:
      d.id ||
      nextId(
        'Q',
        s.quotes.map((q) => q.id),
        1000,
      ),
    name: d.name.trim(),
    email: mail(d.email || ''),
    phone: (d.phone || '').trim(),
    job: (d.job || '').trim(),
    street: (d.street || '').trim(),
    value: Math.max(0, Math.round(d.value || 0)),
    sentOn,
    extra: (d.extra || '').trim(),
    note: (d.note || '').trim(),
    status: 'open',
    track: between(lastOn, s.today) >= s.rules.wakeAfter ? 'wake' : 'new',
    sent: 0,
    lastOn,
    holdUntil: '',
    backOn: '',
    closedOn: '',
    why: '',
    reply: null,
    source,
    thread: d.thread || '',
  }
}

/** The day the next message is due, or null when nothing more is planned. Never in the past. */
export function dueOn(q: Quote, s: Pick<State, 'today' | 'rules'>): Day | null {
  const { rules, today } = s
  if (q.status === 'later') return q.backOn ? sendDay(later(q.backOn, today), rules) : null
  if (q.status !== 'open' || q.sent >= steps(q.track, rules)) return null
  const gap = (q.track === 'new' ? rules.gaps : q.track === 'wake' ? rules.wake : BACK)[q.sent] ?? 0
  return sendDay(later(later(addDays(q.lastOn, gap), q.holdUntil), today), rules)
}

/** The days every remaining message would go out if nobody answered. Used to show the plan. */
export function ahead(q: Quote, s: Pick<State, 'today' | 'rules'>): Day[] {
  const out: Day[] = [],
    x = { ...q }
  let today = s.today
  for (let i = 0; i < 6; i++) {
    const d = dueOn(x, { today, rules: s.rules })
    if (!d) break
    out.push(d)
    if (x.status === 'later') {
      x.status = 'open'
      x.track = 'back'
      x.sent = 0
    }
    x.sent++
    x.lastOn = d
    today = d
  }
  return out
}

/** When the message after this one would be ready if nobody answers, or null when this is the last. */
export function nextSay(q: Quote, m: Message, s: Pick<State, 'today' | 'rules'>): Day | null {
  const day = sendDay(s.today, s.rules)
  return m.step + 1 >= m.of
    ? null
    : dueOn(
        { ...q, status: 'open', track: m.track, sent: m.step + 1, lastOn: day, holdUntil: '' },
        { today: day, rules: s.rules },
      )
}

/** Morning run: closes what is finished, wakes what is due and writes today's messages. */
export function plan(state: State): State {
  const s = copy(state)
  for (const q of s.quotes) {
    if (q.status === 'later' && q.backOn && q.backOn <= s.today && !pending(s, q.id)) {
      Object.assign(q, { status: 'open', track: 'back', sent: 0, holdUntil: '' })
    }
    if (
      q.status === 'open' &&
      q.sent >= steps(q.track, s.rules) &&
      !pending(s, q.id) &&
      between(q.lastOn, s.today) >= s.rules.grace
    ) {
      q.status = 'quiet'
      q.closedOn = s.today
      note(s, q.id, 'quiet', 'Closed. Every message went out and nobody answered.')
    }
  }
  // Messages that sat unapproved are rewritten, so "on Tuesday" never means last week.
  for (const m of s.messages) {
    if (m.state !== 'waiting' || m.edited || m.dueOn >= s.today) continue
    const q = find(s, m.quote)
    if (q) Object.assign(m, write(q, m.step, s.rules, s.today))
  }
  if (sendDay(s.today, s.rules) !== s.today) return s

  const made = s.messages.filter((m) => m.dueOn === s.today).length
  const ready = s.quotes
    .filter((q) => !pending(s, q.id) && dueOn(q, s) === s.today && !(q.email && s.never.includes(q.email)))
    // Conversations already under way keep their rhythm. After that, the biggest jobs go first.
    .sort((a, b) => +(b.sent > 0) - +(a.sent > 0) || b.value - a.value)
  const room = Math.max(0, s.rules.perDay - made)
  const running = ready.filter((q) => q.sent > 0),
    fresh = ready.filter((q) => !q.sent).slice(0, Math.max(0, room - running.length))
  for (const q of [...running, ...fresh]) {
    const auto = s.rules.ask === 'never' || (s.rules.ask === 'first' && q.sent > 0)
    s.messages.push({
      id: nextId(
        'M',
        s.messages.map((m) => m.id),
        0,
      ),
      quote: q.id,
      track: q.track,
      step: q.sent,
      ...write(q, q.sent, s.rules, s.today),
      dueOn: s.today,
      state: auto && q.email ? 'approved' : 'waiting',
      sentOn: '',
      edited: false,
    })
  }
  return s
}

/** Call once a message has really gone out. */
export function sent(state: State, id: string, thread = ''): State {
  const s = copy(state),
    m = s.messages.find((x) => x.id === id),
    q = m && find(s, m.quote)
  if (!m || !q || m.state === 'sent') return state
  m.state = 'sent'
  m.sentOn = s.today
  q.sent = m.step + 1
  q.lastOn = s.today
  if (thread) q.thread = thread
  note(
    s,
    q.id,
    m.via === 'call' ? 'called' : 'sent',
    m.via === 'call' ? 'You called.' : `Message ${m.step + 1} of ${m.of} sent.`,
  )
  return s
}

/** Moves to another day. The caller runs `plan` afterwards. */
export const setDay = (state: State, today: Day): State => ({ ...copy(state), today })

const drop = (s: State, quote: string) => {
  for (const m of s.messages)
    if (m.quote === quote && (m.state === 'waiting' || m.state === 'approved')) m.state = 'dropped'
}

function settle(s: State, q: Quote, kind: Kind, backOn: Day | '') {
  q.closedOn = ''
  q.why = ''
  q.backOn = ''
  if (kind === 'auto') {
    q.status = 'open'
    q.holdUntil = backOn || addDays(s.today, 3)
    return
  }
  if (kind === 'noted') {
    q.status = 'open'
    q.lastOn = s.today
    return
  }
  drop(s, q.id)
  q.lastOn = s.today
  if (kind === 'later') {
    q.status = 'later'
    q.backOn = backOn || sendDay(addDays(s.today, 30), s.rules)
  } else if (kind === 'other' || kind === 'no') {
    q.status = 'lost'
    q.closedOn = s.today
    q.why = kind === 'other' ? 'Went with someone else' : 'Not doing it'
  } else if (kind === 'stop') {
    q.status = 'stopped'
    q.closedOn = s.today
    if (q.email && !s.never.includes(q.email)) s.never.push(q.email)
  } else q.status = 'answered'
}

export function act(state: State, a: Action): State {
  if (a.do === 'approveAll')
    return state.messages
      .filter((m) => m.state === 'waiting' && m.via === 'email')
      .reduce((s, m) => act(s, { do: 'approve', id: m.id }), state)
  const s = copy(state)
  const m = 'id' in a ? s.messages.find((x) => x.id === a.id) : undefined
  const q = 'quote' in a ? find(s, a.quote) : m ? find(s, m.quote) : undefined
  if ('id' in a && (!m || !q)) return state
  if ('quote' in a && !q) return state

  switch (a.do) {
    case 'approve':
      if (m!.state !== 'waiting') return state
      if (a.body !== undefined && a.body !== m!.body) {
        m!.body = a.body
        m!.edited = true
      }
      if (a.subject !== undefined && a.subject !== m!.subject) {
        m!.subject = a.subject
        m!.edited = true
      }
      m!.state = 'approved'
      return s
    case 'unapprove':
      if (m!.state !== 'approved') return state
      m!.state = 'waiting'
      return s
    case 'edit':
      Object.assign(m!, { subject: a.subject, body: a.body, edited: true })
      return s
    case 'skip':
      m!.state = 'skipped'
      q!.sent = m!.step + 1
      // The next one still counts from today, so skipping never makes two go out close together.
      q!.holdUntil = ''
      q!.lastOn = later(q!.lastOn, s.today)
      note(s, q!.id, 'skipped', `You skipped message ${m!.step + 1} of ${m!.of}.`)
      return s
    case 'called':
      if (a.text) {
        const t = act(sent(s, m!.id), { do: 'hear', quote: q!.id, text: a.text })
        return t
      }
      return sent(s, m!.id)
    case 'win':
      drop(s, q!.id)
      Object.assign(q!, {
        status: 'won',
        closedOn: s.today,
        lastOn: s.today,
        value: a.value ?? q!.value,
        why: '',
        backOn: '',
      })
      note(s, q!.id, 'won', `Signed, ${money(q!.value)}.`)
      return s
    case 'lose':
      drop(s, q!.id)
      Object.assign(q!, { status: 'lost', closedOn: s.today, why: a.why, backOn: '' })
      note(s, q!.id, 'lost', `Closed. ${a.why}.`)
      return s
    case 'later':
      drop(s, q!.id)
      Object.assign(q!, { status: 'later', backOn: sendDay(a.on, s.rules), closedOn: '' })
      note(s, q!.id, 'later', `You set this to come back ${soon(q!.backOn as Day, s.today)}.`)
      return s
    case 'stop':
      drop(s, q!.id)
      Object.assign(q!, { status: 'stopped', closedOn: s.today, backOn: '' })
      note(s, q!.id, 'stopped', 'You stopped the follow-ups.')
      return s
    case 'resume': {
      const done = q!.sent >= steps(q!.track, s.rules)
      Object.assign(
        q!,
        { status: 'open', closedOn: '', why: '', backOn: '', holdUntil: '', lastOn: s.today },
        done ? { track: 'back', sent: 1 } : {},
      )
      s.never = s.never.filter((e) => e !== q!.email)
      note(s, q!.id, 'resumed', 'You started the follow-ups again.')
      return s
    }
    case 'resort':
      if (!q!.reply) return state
      if (q!.reply.kind === 'stop' && a.kind !== 'stop') s.never = s.never.filter((e) => e !== q!.email)
      q!.reply.kind = a.kind
      settle(s, q!, a.kind, a.kind === 'later' ? sort(q!.reply.text, s.today, s.rules.days).backOn : '')
      return s
    case 'hear': {
      const on = a.on && isDay(a.on) ? a.on : s.today
      const last = [...s.messages].reverse().find((x) => x.quote === q!.id && x.state === 'sent')
      const r = sort(
        a.text,
        s.today,
        s.rules.days,
        last && { track: last.track, step: last.step === last.of - 1 && last.track === 'new' ? 3 : last.step },
      )
      q!.reply = { on, kind: r.kind, text: a.text.trim(), because: r.because, after: q!.sent }
      note(s, q!.id, 'reply', a.text.trim(), on)
      settle(s, q!, r.kind, r.backOn)
      return s
    }
    case 'add':
      for (const d of a.quotes) {
        const fresh = makeQuote(d, s, a.source)
        if (!fresh.name || twin(s, fresh)) continue
        if (fresh.email && s.never.includes(fresh.email)) {
          fresh.status = 'stopped'
          fresh.closedOn = s.today
        }
        s.quotes.push(fresh)
        note(
          s,
          fresh.id,
          'added',
          a.source === 'sent mail' ? 'Picked up from an email you sent.' : 'Added to the list.',
        )
      }
      return s
    case 'change': {
      const set = { ...a.set }
      if (set.email !== undefined) set.email = mail(set.email)
      if (set.value !== undefined) set.value = Math.max(0, Math.round(Number(set.value) || 0))
      if (set.name !== undefined && !set.name.trim()) delete set.name
      Object.assign(q!, set)
      for (const x of s.messages)
        if (x.quote === q!.id && x.state === 'waiting' && !x.edited)
          Object.assign(x, write(q!, x.step, s.rules, s.today))
      return s
    }
    case 'remove': {
      const gone = new Set(a.quotes)
      s.quotes = s.quotes.filter((x) => !gone.has(x.id))
      s.messages = s.messages.filter((x) => !gone.has(x.quote))
      s.log = s.log.filter((x) => !gone.has(x.quote))
      return s
    }
    // Undo: puts quotes back as they were. A message that has already gone out stays sent.
    case 'restore':
      for (const old of a.quotes) {
        const i = s.quotes.findIndex((x) => x.id === old.id)
        if (i < 0) continue
        const gone = s.messages.filter(
          (x) =>
            x.quote === old.id && x.state === 'sent' && a.messages.some((y) => y.id === x.id && y.state !== 'sent'),
        )
        if (gone.length) continue
        s.quotes[i] = old
        const mine = a.messages.filter((x) => x.quote === old.id)
        s.messages = s.messages.map((x) => mine.find((y) => y.id === x.id) || x)
        if (old.status !== 'stopped') s.never = s.never.filter((e) => e !== old.email)
        note(s, old.id, 'undone', 'You took that back.')
      }
      return s
    case 'rules': {
      s.rules = tidyRules({ ...s.rules, ...a.rules })
      for (const x of s.messages) {
        if (x.state !== 'waiting' || x.edited) continue
        const about = find(s, x.quote)
        if (about) Object.assign(x, write(about, Math.min(x.step, steps(x.track, s.rules) - 1), s.rules, s.today))
      }
      return s
    }
  }
}

/** The same customer and job twice would mean two sets of messages. */
export const twin = (s: Pick<State, 'quotes'>, d: Pick<Quote, 'name' | 'email' | 'job' | 'value'>) =>
  s.quotes.find(
    (q) =>
      (d.email && q.email === mail(d.email) && (theJob(q.job) === theJob(d.job) || !d.job)) ||
      (q.name.toLowerCase() === d.name.toLowerCase() && q.value === d.value && theJob(q.job) === theJob(d.job)),
  )

export function tidyRules(r: Rules): Rules {
  const n = (x: unknown, lo: number, hi: number, or: number) => {
    const v = Math.round(Number(x))
    return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or
  }
  const list = (x: unknown, lo: number, or: number[]) => {
    const v = (Array.isArray(x) ? x : []).map((g) => n(g, lo, 90, lo)).slice(0, 4)
    return v.length ? v : or
  }
  const time = (x: string, or: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : or)
  const days = [...new Set((r.days || []).map(Number).filter((d) => d >= 0 && d <= 6))].sort()
  const from = time(r.from, RULES.from),
    to = time(r.to, RULES.to)
  return {
    company: String(r.company || '').slice(0, 60),
    owner: String(r.owner || '').slice(0, 40),
    phone: String(r.phone || '').slice(0, 30),
    address: String(r.address || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 140),
    gaps: list(r.gaps, 1, RULES.gaps),
    wake: list(r.wake, 0, RULES.wake).slice(0, 3),
    wakeAfter: n(r.wakeAfter, 7, 365, RULES.wakeAfter),
    days: days.length ? days : RULES.days,
    from: from < to ? from : RULES.from,
    to: from < to ? to : RULES.to,
    perDay: n(r.perDay, 1, 60, RULES.perDay),
    ask: ['every', 'first', 'never'].includes(r.ask) ? r.ask : 'every',
    tone: ['plain', 'warm', 'short'].includes(r.tone) ? r.tone : 'plain',
    grace: n(r.grace, 2, 60, RULES.grace),
  }
}

/** Everything waiting for the owner, most urgent first. */
export type Todo = { type: 'reply'; quote: Quote } | { type: 'message'; quote: Quote; message: Message }
const HOT: Partial<Record<Kind, number>> = { yes: 0, talk: 1, price: 2, question: 3, unsure: 4 }
export function todo(s: State): Todo[] {
  const replies = s.quotes
    .filter((q) => q.status === 'answered' && q.reply)
    .sort((a, b) => (HOT[a.reply!.kind] ?? 5) - (HOT[b.reply!.kind] ?? 5) || b.value - a.value)
  const waiting = s.messages
    .filter((m) => m.state === 'waiting')
    .map((m) => ({ type: 'message' as const, message: m, quote: find(s, m.quote)! }))
    .filter((x) => x.quote)
  return [
    ...replies.map((quote) => ({ type: 'reply' as const, quote })),
    ...waiting.sort((a, b) => b.quote.value - a.quote.value),
  ]
}

/** One line on where a quote stands, in the owner's words. */
export function standing(q: Quote, s: State): string {
  const p = pending(s, q.id),
    first = firstName(q.name)
  if (q.status === 'answered')
    return q.reply
      ? {
          yes: 'Wants to go ahead',
          talk: 'Wants to talk',
          price: 'Talking about price',
          question: 'Asked a question',
          unsure: 'Wrote back',
        }[q.reply.kind as string] || 'Wrote back'
      : 'Wrote back'
  if (q.status === 'won') return `Signed ${soonPast(q.closedOn, s.today)}`
  if (q.status === 'lost') return q.why || 'Closed'
  if (q.status === 'stopped') return 'Follow-ups stopped'
  if (q.status === 'quiet') return 'Never answered'
  if (q.status === 'later') return `Back ${soon(q.backOn as Day, s.today)}`
  if (p?.state === 'approved') return p.via === 'call' ? 'Call today' : 'Going out now'
  if (p) return p.via === 'call' ? `Call ${first === 'there' ? '' : first}`.trim() : 'Ready for you to approve'
  const d = dueOn(q, s)
  if (!d) return 'Waiting for an answer'
  if (d === s.today) return q.sent ? 'Next message goes out today' : 'In line for its first message'
  return `Message ${q.sent + 1} goes ${soon(d, s.today) === 'tomorrow' ? 'tomorrow' : `on ${soon(d, s.today)}`}`
}
const soonPast = (d: Day | '', today: Day) =>
  !d || d === today ? 'today' : between(d, today) === 1 ? 'yesterday' : `${between(d, today)} days ago`

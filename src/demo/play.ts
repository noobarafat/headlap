/** Moves the sample company through time. The engine makes every decision; this only supplies the homeowners. */
import type { Day, Rules, State } from '../engine/types.ts'
import { act, plan, sent, setDay, start } from '../engine/state.ts'
import { addDays, between } from '../engine/dates.ts'
import { SAMPLE_RULES, personOf, sampleQuotes } from './sample.ts'

export function sampleState(today: Day, rules: Partial<Rules> = {}): State {
  return act(start(today, { ...SAMPLE_RULES, ...rules }), { do: 'add', quotes: sampleQuotes(today), source: 'sample' })
}

/** Homeowners who have something to say today, in the order they were quoted. */
export function hearToday(state: State): State {
  let s = state
  for (const q of state.quotes) {
    if (q.source !== 'sample' || q.status !== 'open') continue
    const answers = personOf(q.name)?.says || []
    const told = s.log.filter((e) => e.quote === q.id && e.type === 'reply').length
    const next = answers[told],
      total = s.messages.filter((m) => m.quote === q.id && m.state === 'sent')
    const last = total.at(-1)
    if (!next || !last || total.length < next[0] || between(last.sentOn as Day, s.today) < next[1]) continue
    s = act(s, { do: 'hear', quote: q.id, text: next[2] })
  }
  return s
}

/** The owner's side, for when the month plays without anyone touching it. */
function ownerToday(state: State): State {
  let s = state
  for (const q of state.quotes) {
    const p = q.source === 'sample' && q.status === 'answered' ? personOf(q.name)?.owner : undefined
    if (!p || !q.reply || between(q.reply.on, s.today) < p[0]) continue
    s =
      p[1] === 'win'
        ? act(s, { do: 'win', quote: q.id })
        : p[1] === 'lose'
          ? act(s, { do: 'lose', quote: q.id, why: p[2] || 'Price' })
          : act(s, { do: 'resume', quote: q.id })
  }
  return s
}

export const sendApproved = (state: State) =>
  state.messages.filter((m) => m.state === 'approved' && m.via === 'email').reduce((s, m) => sent(s, m.id), state)

/** One day later: replies that came in overnight, then the morning run. */
export function nextDay(state: State, hands = false): State {
  let s = sendApproved(state)
  s = setDay(s, addDays(s.today, 1))
  s = hearToday(s)
  if (hands) s = ownerToday(s)
  return plan(s)
}

/** The same, with every message approved, for the 30-day run. */
export function autoDay(state: State): State {
  let s = sendApproved(act(state, { do: 'approveAll' }))
  for (const m of s.messages) if (m.state === 'waiting' && m.via === 'call') s = act(s, { do: 'called', id: m.id })
  s = hearToday(s)
  return nextDay(s, true)
}

export interface Frame {
  day: number
  state: State
}
/** Every day of the run, worked out before anything moves on screen. */
export function month(first: State, days = 30): Frame[] {
  const out: Frame[] = [{ day: 0, state: first }]
  let s = plan(first)
  for (let i = 1; i <= days; i++) {
    s = autoDay(s)
    out.push({ day: i, state: s })
  }
  return out
}

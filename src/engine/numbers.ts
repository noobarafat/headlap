import type { Kind, Quote, State } from './types.ts'
import { addDays, between, dated, long, short, soon } from './dates.ts'
import { find, money, todo } from './state.ts'
import { firstName, theJob } from './write.ts'

const sum = (l: Quote[]) => l.reduce((a, q) => a + q.value, 0)
const REAL: Kind[] = ['yes', 'talk', 'question', 'price', 'later', 'other', 'no', 'stop', 'unsure']
export const answeredFor = (q: Quote) =>
  (q.reply && REAL.includes(q.reply.kind)) || q.status === 'won' || q.status === 'lost'

export function numbers(s: State) {
  const by = (f: (q: Quote) => boolean) => {
    const l = s.quotes.filter(f)
    return { n: l.length, value: sum(l) }
  }
  const live = by((q) => ['open', 'answered', 'later'].includes(q.status))
  const sentMessages = s.messages.filter((m) => m.state === 'sent')
  return {
    all: by(() => true),
    live,
    cold: by((q) => q.status === 'open' && between(q.lastOn, s.today) >= 14),
    answered: by(answeredFor),
    won: by((q) => q.status === 'won'),
    talking: by((q) => q.status === 'answered'),
    later: by((q) => q.status === 'later'),
    elsewhere: by((q) => q.status === 'lost' && q.why === 'Went with someone else'),
    no: by((q) => q.status === 'lost' && q.why !== 'Went with someone else'),
    stopped: by((q) => q.status === 'stopped'),
    quiet: by((q) => q.status === 'quiet'),
    open: by((q) => q.status === 'open'),
    sent: sentMessages.length,
    /** Fifteen seconds to read and approve one message. */
    minutes: Math.round((sentMessages.filter((m) => m.via === 'email').length * 15) / 60),
    /** Which follow-up got the answer. */
    byStep: [1, 2, 3, 4].map(
      (n) => s.quotes.filter((q) => q.reply && REAL.includes(q.reply.kind) && Math.min(4, q.reply.after) === n).length,
    ),
  }
}

/** The Monday email. Returned as text and as simple HTML that any mail app shows properly. */
export function weekly(s: State) {
  const from = addDays(s.today, -7),
    n = numbers(s)
  const inWeek = (t: string) => s.log.filter((e) => e.type === t && e.on > from && e.on <= s.today)
  const sent = inWeek('sent').length,
    replies = inWeek('reply').length
  const wins = inWeek('won')
    .map((e) => find(s, e.quote)!)
    .filter(Boolean)
  const need = todo(s).slice(0, 6)
  const subject = wins.length
    ? `${wins.length} signed last week, worth ${money(sum(wins))}`
    : replies
      ? `${replies} ${replies === 1 ? 'person' : 'people'} wrote back last week`
      : `Your quotes this week`
  const lines = [
    `${sent} ${sent === 1 ? 'message' : 'messages'} went out and ${replies ? `${replies} ${replies === 1 ? 'person' : 'people'}` : 'nobody'} wrote back.`,
    wins.length
      ? `Signed: ${wins.map((q) => `${q.name}, ${money(q.value)}`).join('; ')}.`
      : 'Nothing signed last week.',
    `${n.live.n} quotes are still open, worth ${money(n.live.value)}.`,
  ]
  const list = need.map((t) =>
    t.type === 'reply'
      ? `${t.quote.name}: ${t.quote.reply!.text.replace(/\s+/g, ' ').slice(0, 90)}`
      : `${t.quote.name}: message ${t.message.step + 1} of ${t.message.of} is ready to approve`,
  )
  return { subject, range: `${short(addDays(from, 1))} to ${short(s.today)}`, lines, list, day: dated(s.today) }
}

/** The short morning email. Null when nothing needs the owner, so it never becomes noise. */
export function morning(s: State) {
  const t = todo(s)
  if (!t.length) return null
  const replies = t.filter((x) => x.type === 'reply'),
    ready = t.length - replies.length
  const people = (n: number) => (n === 1 ? '1 person is' : `${n} people are`)
  const subject = [
    replies.length && `${people(replies.length)} waiting to hear from you`,
    ready && `${ready} ${ready === 1 ? 'message' : 'messages'} to approve`,
  ]
    .filter(Boolean)
    .join(', ')
  return {
    subject,
    lines: replies.map(
      (x) =>
        `${x.quote.name}, ${theJob(x.quote.job).replace(/^the /, '')}, ${money(x.quote.value)}. "${x.quote.reply!.text.replace(/\s+/g, ' ').slice(0, 120)}"${x.quote.phone ? ` ${x.quote.phone}` : ''}`,
    ),
    ready,
  }
}

export const spoken = (q: Quote, s: State) =>
  `${firstName(q.name)}, ${theJob(q.job).replace(/^the /, '')}, quoted ${long(q.sentOn)}${q.backOn ? `, back ${soon(q.backOn, s.today)}` : ''}`

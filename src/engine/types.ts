/** A calendar day in the owner's own time zone, written 2026-12-30. No clock times, so nothing shifts. */
export type Day = string

/** What a homeowner's reply turned out to mean. */
export type Kind =
  'yes' | 'talk' | 'question' | 'price' | 'later' | 'noted' | 'other' | 'no' | 'stop' | 'auto' | 'unsure'

/**
 * open      still being followed up
 * answered  the homeowner wrote back and the owner has to do something
 * later     asked to be contacted again on `backOn`
 * won/lost  settled
 * stopped   never write again
 * quiet     every message went out and nobody answered
 */
export type Status = 'open' | 'answered' | 'later' | 'won' | 'lost' | 'stopped' | 'quiet'

/** new: a fresh quote. wake: an old one nobody had touched. back: they asked to be contacted later. */
export type Track = 'new' | 'wake' | 'back'

export interface Reply {
  on: Day
  kind: Kind
  text: string
  /** The words in the reply that decided it, shown to the owner. */
  because: string
  /** How many follow-ups had gone out when they answered. */
  after: number
}

export interface Quote {
  id: string
  name: string
  email: string
  phone: string
  job: string
  street: string
  value: number
  sentOn: Day
  /** Something the price includes that is worth pointing out when they compare. */
  extra: string
  /** Private. Never goes into a message. */
  note: string
  status: Status
  track: Track
  /** Follow-ups sent on the current track. */
  sent: number
  /** Last contact in either direction. */
  lastOn: Day
  /** Nothing goes out before this day, for example while they are on vacation. */
  holdUntil: Day | ''
  backOn: Day | ''
  closedOn: Day | ''
  why: string
  reply: Reply | null
  source: 'typed' | 'pasted' | 'sent mail' | 'sample'
  /** Gmail thread, only used by the installed system. */
  thread: string
}

export interface Message {
  id: string
  quote: string
  track: Track
  step: number
  of: number
  via: 'email' | 'call'
  subject: string
  body: string
  dueOn: Day
  /** waiting for the owner, approved and about to go, sent, skipped by the owner, or dropped because they wrote back first. */
  state: 'waiting' | 'approved' | 'sent' | 'skipped' | 'dropped'
  sentOn: Day | ''
  edited: boolean
}

export interface Entry {
  on: Day
  quote: string
  type:
    | 'added'
    | 'sent'
    | 'called'
    | 'reply'
    | 'won'
    | 'lost'
    | 'later'
    | 'stopped'
    | 'quiet'
    | 'skipped'
    | 'resumed'
    | 'undone'
  text: string
}

export type Tone = 'plain' | 'warm' | 'short'

export interface Rules {
  company: string
  owner: string
  phone: string
  /** Where the business is. Goes in small print under every message. */
  address: string
  /** Days before each message. The first counts from the quote, the rest from the message before. */
  gaps: number[]
  /** The same for old quotes. The first counts from the day they were added. */
  wake: number[]
  /** A quote nobody has touched for this many days starts on the `wake` messages. */
  wakeAfter: number
  /** Weekdays messages may go out, Sunday is 0. */
  days: number[]
  from: string
  to: string
  /** Most new messages in one day. */
  perDay: number
  /** Ask before every message, before the first one to each customer, or never. */
  ask: 'every' | 'first' | 'never'
  tone: Tone
  /** Days to wait after the last message before closing a quote as unanswered. */
  grace: number
}

export interface State {
  v: 1
  today: Day
  rules: Rules
  quotes: Quote[]
  messages: Message[]
  log: Entry[]
  /** Addresses that asked not to be contacted. */
  never: string[]
}

export type Action =
  | { do: 'approve'; id: string; subject?: string; body?: string }
  | { do: 'approveAll' }
  | { do: 'unapprove'; id: string }
  | { do: 'edit'; id: string; subject: string; body: string }
  | { do: 'skip'; id: string }
  | { do: 'called'; id: string; text?: string }
  | { do: 'win'; quote: string; value?: number }
  | { do: 'lose'; quote: string; why: string }
  | { do: 'later'; quote: string; on: Day }
  | { do: 'stop'; quote: string }
  | { do: 'resume'; quote: string }
  | { do: 'resort'; quote: string; kind: Kind }
  | { do: 'hear'; quote: string; text: string; on?: Day }
  | { do: 'add'; quotes: Draft[]; source: Quote['source'] }
  | {
      do: 'change'
      quote: string
      set: Partial<Pick<Quote, 'name' | 'email' | 'phone' | 'job' | 'street' | 'value' | 'extra' | 'note'>>
    }
  | { do: 'remove'; quotes: string[] }
  | { do: 'restore'; quotes: Quote[]; messages: Message[] }
  | { do: 'rules'; rules: Partial<Rules> }

/** What we need to start following up on a quote. Everything else has a sensible default. */
export type Draft = Partial<Quote> & { name: string }

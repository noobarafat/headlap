/**
 * Writes the follow-ups. Plain templates, so the system works with no AI at all.
 * When AI is switched on it may only reword these, and `problems` checks what it wrote.
 */
import type { Day, Message, Quote, Rules, Tone, Track } from './types.ts'
import { MONTHS, between, onWhen } from './dates.ts'

/** "Whitlock, Dana" and "dana whitlock" both become Dana. "Mike & Dana Whitlock" becomes Mike and Dana. */
export function firstName(name: string): string {
  let n = name.trim().replace(/\s+/g, ' ')
  if (!n) return 'there'
  if (/,/.test(n)) n = n.split(',').reverse().join(' ').trim()
  n = n.replace(/^(mr|mrs|ms|miss|dr)\.?\s+/i, (t) => (n.split(' ').length > 2 ? '' : t))
  if (/^(mr|mrs|ms|miss|dr)\.?\s/i.test(n)) return n
  if (/\b(llc|inc|ltd|corp|co\.?|church|school|hoa|properties|management|apartments|homes|group|company)\b/i.test(n))
    return 'there'
  if (/^the\s/i.test(n)) return 'there'
  const pair = n.match(/^([\p{L}'’.-]+)\s*(?:&|\+|and)\s*([\p{L}'’.-]+)/iu)
  const cap = (w: string) =>
    w === w.toLowerCase() || w === w.toUpperCase()
      ? w.toLowerCase().replace(/(^|[-'’])\p{L}/gu, (c) => c.toUpperCase())
      : w
  if (pair) return `${cap(pair[1])} and ${cap(pair[2])}`
  return cap(n.split(' ')[0])
}

/** "New Roof" → "the new roof". Keeps short all-caps words such as TPO or EPDM. */
export function theJob(job: string): string {
  const j = job
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.;]+$/, '')
    .replace(/^(the|a|an)\s+/i, '')
  if (!j) return 'the work'
  const shouting = j === j.toUpperCase() && /[A-Z]{6}/.test(j.replace(/[^A-Z]/g, ''))
  const words = j
    .split(' ')
    .map((w) => ((shouting ? /^(TPO|EPDM|PVC|HVAC|HOA)$/ : /^[A-Z][A-Z0-9/-]{1,4}$/).test(w) ? w : w.toLowerCase()))
  return `the ${words.join(' ')}`
}

type Trade = 'gutters' | 'skylight' | 'flat' | 'repair' | 'roof' | 'other'
export function trade(job: string): Trade {
  const j = job.toLowerCase()
  if (/skylight/.test(j) && !/roof(?!light)/.test(j)) return 'skylight'
  if (/repair|leak|flashing|patch|storm|hail|damage/.test(j)) return 'repair'
  if (/gutter|downspout/.test(j) && !/\broof\b/.test(j)) return 'gutters'
  if (/flat|epdm|tpo|membrane|rubber|torch/.test(j)) return 'flat'
  if (/roof|shingle|slate|tile|metal|standing seam|cedar|shake/.test(j)) return 'roof'
  return 'other'
}

/** The one useful thing in message two. Each has to be true and worth knowing even if they hire someone else. */
export const TIPS: Record<Trade, string> = {
  roof: 'ask everyone the same two things: is the old roof coming off, and who hauls it away. That is usually where a big price gap comes from.',
  repair:
    'ask everyone whether they will fix what is causing it or just the spot where it shows, and how long they stand behind the work.',
  gutters:
    'ask what gauge the metal is and how far apart the hangers go. That decides whether they sag in a few years.',
  flat: 'ask how the seams are sealed and how the edges are finished. That is where flat roofs give out first.',
  skylight: 'ask whether the flashing kit is new or reused. That is where skylights start to leak.',
  other: 'ask everyone what is covered if something goes wrong, for how long, and whether you get it in writing.',
}

interface Bits {
  hi: string
  job: string
  at: string
  when: string
  back: string
  price: string
  tip: string
  mine: string
}
type Text = (b: Bits) => string

const SUBJECT: Record<Track, Text> = {
  new: (b) => `Your quote for ${b.job}`,
  wake: (b) => `${cap(b.job)}${b.at}`,
  back: (b) => `Checking back about ${b.job}`,
}

const BODY: Record<Track, Record<Tone, Text>[]> = {
  new: [
    {
      plain: (b) =>
        `Hi ${b.hi},\n\nJust making sure the quote for ${b.job} reached you ${b.when}. If anything in it isn't clear, reply here and ask. I'd rather you asked than guessed.`,
      warm: (b) =>
        `Hi ${b.hi},\n\nThanks again for having me out. I sent the quote for ${b.job} ${b.when} and wanted to be sure it landed. If any of it isn't clear, just reply and I'll walk you through it.`,
      short: (b) => `Hi ${b.hi},\n\nDid the quote for ${b.job} reach you? Any questions, just reply.`,
    },
    {
      plain: (b) =>
        `Hi ${b.hi},\n\nIf you're getting other quotes for ${b.job}, ${b.tip}${b.mine}\n\nI'm happy to look over the others with you.`,
      warm: (b) =>
        `Hi ${b.hi},\n\nOne tip in case you're comparing quotes for ${b.job}: ${b.tip}${b.mine}\n\nIf you'd like a second pair of eyes on the others, send them over. No strings.`,
      short: (b) => `Hi ${b.hi},\n\nComparing quotes for ${b.job}? ${cap(b.tip)}${b.mine}`,
    },
    {
      plain: (b) =>
        `Hi ${b.hi},\n\nIs ${b.job} still on your list, or has it slid for now? Either is fine. If it's later, tell me roughly when and I'll check back then and leave you alone until it comes around.`,
      warm: (b) =>
        `Hi ${b.hi},\n\nHope things are good at your end. Is ${b.job} still on your list, or has it slid for now? Either is fine. If later suits you better, tell me roughly when and I'll check back then.`,
      short: (b) =>
        `Hi ${b.hi},\n\nIs ${b.job} still on, or is it one for later? If later, tell me when and I'll check back then.`,
    },
    {
      plain: (b) =>
        `Hi ${b.hi},\n\nI haven't heard back about ${b.job}, so I'll close the quote on my end this week. If you want me to keep it open, reply "keep it" and I will.\n\nIf you went with someone else, no hard feelings. I'd just like to know what decided it.`,
      warm: (b) =>
        `Hi ${b.hi},\n\nI don't want to pester you, so I'll close the quote for ${b.job} this week. If you'd like me to keep it open, reply "keep it" and I will.\n\nAnd if you went with someone else, no hard feelings at all. Knowing what decided it helps me.`,
      short: (b) =>
        `Hi ${b.hi},\n\nI'll close the quote for ${b.job} this week. Reply "keep it" if you want it left open.`,
    },
  ],
  wake: [
    {
      plain: (b) => `Hi ${b.hi},\n\nI quoted ${b.job}${b.at} ${b.back}. Did you ever get it done?`,
      warm: (b) =>
        `Hi ${b.hi},\n\nI came out to quote ${b.job}${b.at} ${b.back} and it crossed my mind this week. Did you ever get it done?`,
      short: (b) => `Hi ${b.hi},\n\nDid you ever get ${b.job} done?`,
    },
    {
      plain: (b) =>
        `Hi ${b.hi},\n\nIf ${b.job} is still to do, I'd need to check ${b.price} against what materials cost today. Want me to do that? It doesn't commit you to anything.`,
      warm: (b) =>
        `Hi ${b.hi},\n\nIf ${b.job} is still to do, I'm glad to check ${b.price} against what materials cost today. It doesn't commit you to anything. Shall I?`,
      short: (b) =>
        `Hi ${b.hi},\n\nStill need ${b.job}? I can check ${b.price} against today's material costs. Just say so.`,
    },
    {
      plain: (b) =>
        `Hi ${b.hi},\n\nI'll stop here so I'm not filling up your inbox. If ${b.job} comes back around, reply to this and it reaches me directly.`,
      warm: (b) =>
        `Hi ${b.hi},\n\nI'll stop here so I'm not filling up your inbox. If ${b.job} comes back around, reply to this any time and it reaches me directly. All the best until then.`,
      short: (b) => `Hi ${b.hi},\n\nI'll leave it there. If ${b.job} comes back around, just reply to this.`,
    },
  ],
  back: [
    {
      plain: (b) =>
        `Hi ${b.hi},\n\nYou asked me to check back about ${b.job} around now. Is this a good time to pick it up again?`,
      warm: (b) =>
        `Hi ${b.hi},\n\nYou asked me to check back about ${b.job} around now, so here I am. Is this a good time to pick it up again?`,
      short: (b) => `Hi ${b.hi},\n\nChecking back about ${b.job}, as you asked. Good time?`,
    },
    {
      plain: (b) =>
        `Hi ${b.hi},\n\nNo rush on ${b.job}. I'll leave it with you now. When you're ready, reply here and I'll pull the quote back up.`,
      warm: (b) =>
        `Hi ${b.hi},\n\nNo rush at all on ${b.job}. I'll leave it with you now. When you're ready, reply here and I'll pull the quote back up.`,
      short: (b) => `Hi ${b.hi},\n\nI'll leave ${b.job} with you. Reply here when you're ready.`,
    },
  ],
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const steps = (track: Track, rules: Pick<Rules, 'gaps' | 'wake'>) =>
  track === 'new'
    ? Math.min(rules.gaps.length, BODY.new.length)
    : track === 'wake'
      ? Math.min(rules.wake.length, BODY.wake.length)
      : BODY.back.length

export const signature = (rules: Rules) =>
  [rules.owner, [rules.company, rules.phone].filter(Boolean).join(', ')].filter(Boolean).join('\n')
export const STOP_LINE = 'Rather not hear from me about this? Reply "stop" and I won\'t write again.'

/**
 * Goes under every message: where the business is, and a way out. US law (CAN-SPAM) asks for both, so the installed
 * system will not write to customers until it has an address.
 */
export const smallPrint = (rules: Pick<Rules, 'company' | 'address'>) =>
  [rules.address && [rules.company, rules.address].filter(Boolean).join(', '), STOP_LINE].filter(Boolean).join('\n')

/** With fewer messages than templates, the last one sent is always the one that closes the quote. */
function template(track: Track, step: number, of: number) {
  const set = BODY[track]
  return step === of - 1 ? set[set.length - 1] : set[Math.min(step, set.length - 2 < 0 ? 0 : set.length - 2)]
}

export function write(
  q: Quote,
  step: number,
  rules: Rules,
  today: Day,
): Pick<Message, 'subject' | 'body' | 'via' | 'of'> {
  const of = steps(q.track, rules)
  const month = MONTHS[+q.sentOn.slice(5, 7) - 1]
  const age = between(q.sentOn, today)
  const recent = age < 45 && q.sentOn.slice(0, 7) === today.slice(0, 7)
  const b: Bits = {
    hi: firstName(q.name),
    job: theJob(q.job),
    at: q.street ? ` at ${q.street}` : '',
    when: onWhen(q.sentOn, today),
    back: recent ? 'a few weeks back' : age > 300 ? `in ${month} last year` : `back in ${month}`,
    price: recent ? 'my price' : age > 300 ? `last year's price` : `my ${month} price`,
    tip: TIPS[trade(q.job)],
    mine: q.extra ? `\n\nMine includes ${lowerFirst(q.extra)}, so check for that too.` : '',
  }
  if (!q.email) {
    return {
      via: 'call',
      of,
      subject: `Call ${b.hi === 'there' ? q.name : b.hi} about ${b.job}`,
      body: [
        step === of - 1
          ? 'Last try. Ask whether to close the quote or keep it open.'
          : 'Ask whether the quote made sense, who else is quoting, and when they want it done.',
        `If it goes to voicemail: "Hi ${b.hi === 'there' ? '' : b.hi + ', '}it's ${rules.owner || 'me'}${rules.company ? ` from ${rules.company}` : ''}, about ${b.job}. No rush. ${rules.phone ? `My number is ${rules.phone}.` : 'Call me back when it suits you.'}"`,
      ].join('\n\n'),
    }
  }
  const text = template(q.track, step, of)[rules.tone](b)
  return { via: 'email', of, subject: SUBJECT[q.track](b), body: `${text}\n\n${signature(rules)}` }
}

function lowerFirst(s: string) {
  const t = s.trim().replace(/[.;]+$/, '')
  return /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t
}

/** Checks a message somebody else wrote (AI or a hurried owner). Empty means it is safe to send. */
export function problems(body: string, q: Quote, rules: Rules): string[] {
  const out: string[] = []
  const main = body.replace(signature(rules), '')
  const words = main.trim().split(/\s+/).filter(Boolean).length
  if (words < 4) out.push('It is empty or nearly empty.')
  if (words > 130) out.push(`It is ${words} words. Keep it under 130.`)
  if (/\[[^\]]*\]|\{[^}]*\}|<[^>]*>|\bXX+\b/.test(main)) out.push('It still has a blank to fill in.')
  if (/https?:|www\./i.test(main)) out.push('It has a link in it.')
  const money = main.match(/\$\s?[\d,]+(?:\.\d+)?\s?k?/gi) || []
  if (money.some((m) => amount(m) !== Math.round(q.value))) out.push('It names a price that is not on the quote.')
  if (/\d+\s?%|\bper ?cent\b|\bdiscount|\bfree\b|\bguarantee|\blowest price|\bbeat any|\bdeal\b/i.test(main))
    out.push('It promises something the quote does not.')
  if (q.note && q.note.length > 12 && main.toLowerCase().includes(q.note.toLowerCase()))
    out.push('It repeats your private note.')
  return out
}

function amount(s: string) {
  const k = /k\s*$/i.test(s)
  const n = parseFloat(s.replace(/[^\d.]/g, ''))
  return Math.round(k ? n * 1000 : n)
}

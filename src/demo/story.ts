/** Tells a day in one sentence: what you would say if someone asked how it went. */
import { dated, find, money, numbers, type Kind, type State } from '../engine/index.ts'

export interface Line {
  when: string
  text: string
  big: boolean
}
const WEIGHT: Partial<Record<Kind, number>> = {
  yes: 9,
  talk: 7,
  price: 6,
  question: 5,
  later: 5,
  other: 4,
  no: 3,
  stop: 3,
  auto: 1,
  noted: 1,
}
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
export const inWords = (n: number) => WORDS[n] || String(n)
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const clip = (s: string) => (s.length > 92 ? `${s.slice(0, 90).replace(/\s+\S*$/, '')}…` : s)

export function opening(s: State): Line {
  const n = numbers(s)
  return {
    when: '',
    text: `${n.live.n} open quotes worth ${money(n.live.value)}. Each slate is one. The fainter it is, the longer nobody has been in touch.`,
    big: true,
  }
}

export function ending(s: State): Line {
  const n = numbers(s)
  const won = n.won.n ? `${capital(inWords(n.won.n))} signed, worth ${money(n.won.value)}` : 'None have signed yet'
  return {
    when: 'A month later.',
    text: `${n.answered.n} of ${n.all.n} have answered. ${won}${n.talking.n ? `, and ${inWords(n.talking.n)} more ${n.talking.n === 1 ? 'wants' : 'want'} to talk` : ''}. Your part took about ${n.minutes} minutes.`,
    big: true,
  }
}

export function tell(before: State, now: State): Line {
  const fresh = now.log.slice(before.log.length),
    when = `${dated(now.today)}.`
  const said = fresh
    .filter((e) => e.type === 'reply')
    .map((e) => {
      const q = find(now, e.quote)!
      return { q, text: e.text, w: WEIGHT[q.reply?.kind || 'unsure'] || 2 }
    })
    .sort((a, b) => b.w - a.w || b.q.value - a.q.value)
  const won = fresh
    .filter((e) => e.type === 'won')
    .map((e) => find(now, e.quote)!)
    .sort((a, b) => b.value - a.value)
  if (won.length && (!said.length || said[0].w < 9))
    return { when, text: `${won[0].name} signs. ${money(won[0].value)}.`, big: true }
  if (said.length && said[0].w > 1) {
    const rest = said.length - 1
    return {
      when,
      text: `${said[0].q.name} ${said[0].q.email ? 'writes back' : 'picks up the phone'}: “${clip(said[0].text)}”${rest ? ` So ${rest === 1 ? 'does one other' : `do ${inWords(rest)} others`}.` : ''}`,
      big: true,
    }
  }
  const out = fresh.filter((e) => e.type === 'sent').length
  return {
    when,
    text: out ? `${out} ${out === 1 ? 'message goes' : 'messages go'} out.` : 'Nothing goes out today.',
    big: false,
  }
}

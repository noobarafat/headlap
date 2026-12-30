/**
 * Reads a homeowner's reply and decides what it means. Rules only, so it runs anywhere and never guesses:
 * when nothing matches clearly the answer is "unsure" and the owner reads it.
 */
import type { Day, Kind, Track } from './types.ts'
import { addDays, between, makeDay, sendDay } from './dates.ts'

export interface Sorted {
  kind: Kind
  because: string
  backOn: Day | ''
}

/** Which message they are answering. "No" means one thing after "Did you ever get it done?" and another after "Still on your list?" */
export interface Asked {
  track: Track
  step: number
}

/** Drops quoted history, phone signatures and legal footers so only their own words are read. */
export function ownWords(raw: string): string {
  const lines = raw.replace(/\r/g, '').replace(/[‘’`]/g, "'").replace(/[“”]/g, '"').split('\n')
  const out: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i],
      two = `${l} ${lines[i + 1] || ''}`
    if (/^\s*>/.test(l)) continue
    if (/^\s*on .{6,90}wrote:?\s*$/i.test(l) || (/^\s*on .{6,}/i.test(l) && /wrote:\s*$/i.test(two))) break
    if (/^\s*-{2,}\s*(original message|forwarded message)/i.test(l) || /^\s*_{8,}\s*$/.test(l)) break
    if (/^\s*from:\s.+/i.test(l) && /^\s*(sent|to|date|subject):/im.test(lines.slice(i + 1, i + 4).join('\n'))) break
    if (/^\s*(sent|get outlook|sent via) (from|for|using) /i.test(l) || /^\s*sent from my /i.test(l)) break
    if (/^\s*--\s*$/.test(l)) break
    out.push(l)
  }
  return out.join('\n').trim()
}

type Rule = [Kind, number, RegExp]

const ELSE =
  "(someone|somebody|another|a different|a local|the other|(my|our|a) (neighbou?r|brother|cousin|uncle|nephew|buddy|friend|son|dad|father|guy at work)[\\w' -]{0,16})"
const RULES: Rule[] = [
  // never write again
  ['stop', 9, /^\W*stop\W*$/i],
  ['stop', 9, /\bunsubscribe\b|\b(take|remove) (me|us|my (name|email)) (off|from)\b|\bremove me\b/i],
  [
    'stop',
    9,
    /\b(stop|quit) (emailing|e-mailing|contacting|messaging|calling|texting|bothering|writing|sending|with the)\b/i,
  ],
  [
    'stop',
    9,
    /\b(don'?t|do not|please don'?t|no need to) (ever )?(contact|email|e-mail|message|call|text|write( to)?|bother) (me|us)( again| any ?more)?\b(?! (until|till|before|this week|today|tomorrow|at work))/i,
  ],
  [
    'stop',
    8,
    /\bno (more|further) (emails?|messages?|contact|follow[- ]?ups?)\b|\bleave (me|us) alone\b|\blose my (number|email)\b/i,
  ],

  // somebody else has the job
  [
    'other',
    8,
    new RegExp(
      `\\b(went|go|going|gone|decided to go|chose to go|opted to go|signed|signing|sticking|moving forward|moved forward|move forward|proceed(ing)?) with ${ELSE}`,
      'i',
    ),
  ],
  [
    'other',
    8,
    new RegExp(
      `\\b(chose|choosing|picked|hired|hiring|found|using|used|selected|awarded (it )?to|gave (it|the job) to|booked) ${ELSE}`,
      'i',
    ),
  ],
  [
    'other',
    8,
    /\b(went|gone|going) (with )?(another|a different|the other) (direction|way|route|company|contractor|roofer|crew|guy|bid|quote)\b/i,
  ],
  [
    'other',
    8,
    /\b(went|going|gone|go) with (the|a|an) (\w+ )?(cheaper|cheapest|lower|lowest|bigger|smaller|other|local|bid|quote|company|contractor|crew|outfit)\b/i,
  ],
  [
    'other',
    8,
    /\b(got|had|have|getting) (it|that|this|the (roof|leak|gutters?|work|job)) (all )?(done|fixed|replaced|repaired|patched|finished|handled|taken care of)\b(?!.{0,12}\?)/i,
  ],
  [
    'other',
    8,
    /\b(already|just) (had|got|have|getting|had it|got it|have it)?\s?(it |the (roof|work|job|gutters?|repair) )?(done|fixed|finished|replaced|repaired|completed|taken care of|installed)\b/i,
  ],
  [
    'other',
    7,
    /\b(it|roof|job|work|that)('s| is| was| got| has been| already)+ (been )?(done|fixed|finished|replaced|repaired|completed|taken care of)( already| last \w+| now)?\b/i,
  ],
  ['other', 6, /\b(we|i)('ve| have)? (already )?(have|got|found|signed) (a|our) (roofer|contractor|guy|company)\b/i],
  [
    'other',
    7,
    /\b(had|have|got|getting|having|let|paid) (someone|somebody|another|a different|a friend|my \w+|our \w+)( \w+)? (do|did|done|doing|fix|fixed|replace|replaced|handle|handled|put)\b/i,
  ],
  ['other', 6, /\b(did|doing|do) (it|the (work|job|roof)) (my|our)sel(f|ves)\b/i],

  // no
  [
    'no',
    7,
    /\b(not|no longer|isn'?t|aren'?t) (really )?interested\b(?!.{0,24}\b(right now|at (this|the) (time|moment)|yet|today)\b)/i,
  ],
  [
    'no',
    7,
    /\b(no,? thanks?( you)?|no,? thank you|thanks,? but no|we'?ll pass|i'?ll pass|going to pass|have to pass|pass on (this|it))\b(?!.{0,30}\b(right now|for now|yet|at this time)\b)/i,
  ],
  [
    'no',
    6,
    /\b(decided|deciding|chosen|going) (not to|against)\b|\bnot (going|moving|planning) (ahead|forward|to (do|go|move|proceed|replace|fix))\b(?!.{0,24}\b(yet|right now|this (year|season|month|winter|spring|summer|fall))\b)/i,
  ],
  [
    'no',
    6,
    /\b(sold|sell|selling|no longer own|don'?t own)\b.{0,14}\b(house|home|place|property|building|it)\b|\b(we'?re|we are|i'?m) moving\b(?! (forward|ahead))|\bmov(ing|ed) out\b/i,
  ],
  ['no', 6, /\b(don'?t|do not|no longer|won'?t) need (it|this|that|a roof|the|your|anything|any)\b/i],
  ['no', 6, /^\W*(no|nope|nah|no sir|pass)\W*$/i],
  [
    'no',
    6,
    /\b(we'?re|we are|i'?m|i am|all) (all )?(set|good)\b(?! (to go|on our|with (that|the)))(?!.{0,16}\bfor now\b)/i,
  ],
  ['no', 5, /\b(cancel|cancelled|canceled|cancelling) (it|this|the|my|our|your)\b/i],

  // the price
  [
    'price',
    7,
    /\b(too|bit|little|so|very|pretty|quite|kind of|really) (high|expensive|pricey|steep|costly|rich)\b|\b(too|that) much\b|\bhighest\b.{0,20}\b(three|two|quotes?|bids?|lot|bunch|all)\b|\bexpensive\b|\bpricey\b|\bsteep\b/i,
  ],
  ['price', 7, /\bcheaper\b|\bless money\b/i],
  [
    'price',
    7,
    /\b(cheaper|lower|better|best) (price|quote|bid|number|offer|rate|deal|cost)?\b.{0,20}|\bcome down\b|\bbring (it|the price|that) down\b|\b(knock|shave|take|get) (some|something|a|a few|\$?\d+|two|three) ?(hundred|thousand|grand|bucks|dollars|k)?( bucks| dollars)? off\b/i,
  ],
  [
    'price',
    7,
    /\b(beat|match|get (close|closer) to)\b.{0,24}\b(price|quote|bid|number|that|it|them|this|offer|\$?\d)/i,
  ],
  [
    'price',
    7,
    /\b(drop|lower|reduce|trim|cut|adjust|shave|move on|budge on|work with (us|me) on) (the|your|that|this|it)? ?(price|cost|number|quote|bid|total)\b/i,
  ],
  [
    'price',
    6,
    /\b(discount|over (our|my|the) budget|out of (our|my) (budget|price range)|can'?t (afford|swing|do that much)|(our|my|the) budget|too rich|price range)\b/i,
  ],
  ['price', 6, /\b(financ(e|ing|ed)|payment plan|monthly payments?|pay (it )?(over|in installments))\b/i],
  [
    'price',
    6,
    /\b(got|have|had|received|other) (a |an |another |two |other )?(quotes?|bids?|estimates?|offers?|prices?)\b.{0,40}(\$ ?\d|\d{1,3}(,\d{3}|k)\b|\blower|\bless|\bcheaper|\bunder|\bhalf)/i,
  ],
  ['price', 6, /\b(for|at|under|around|about|do it for|less than|below|closer to) \$? ?\d{1,3}(,\d{3}|k|,?\d{3})\b/i],
  ['price', 4, /\b(price|cost|number|total) (is|was|seems|came|looks) (a |the )?/i],

  // yes
  [
    'yes',
    8,
    /\blet'?s (do (it|this)|go|go ahead|move forward|get (it |this )?(started|scheduled|going|done|booked|on the (calendar|schedule))|book|schedule|proceed)\b/i,
  ],
  [
    'yes',
    8,
    /\b(go ahead|move forward|moving forward|proceed|get started|good to go)\b(?!.{0,20}\b(with (another|someone|a different|the other))\b)/i,
  ],
  [
    'yes',
    7,
    /\b(when|how soon|how quickly|what day|how early) (can|could|would|will|are) (you|y'?all|your)( (guys|folks|crew|team))? (be )?(able to )?(start|begin|come|get|do|fit|available|free)\b/i,
  ],
  [
    'yes',
    7,
    /\b(earliest|soonest)\b.{0,30}\b(you|start|get|come|out)\b|\bpull the trigger\b|\b(i|we)('ll| will) take it\b/i,
  ],
  [
    'yes',
    7,
    /\b(you'?re|you are|you guys are) (hired|on|in)\b|\b(you'?ve got|you have|you got) the job\b|\bsign (me|us) up\b|\bwe (want|choose|picked|chose|decided on|are going with|'re going with|'d like to go with) you\b/i,
  ],
  [
    'yes',
    7,
    /\b(send|email|forward|get) (me |us |over )?(the |a |over the )?(contract|paperwork|agreement|invoice for the deposit|deposit)\b|\bwhere do (i|we) sign\b|\bready to (go|start|sign|move|book|schedule)\b/i,
  ],
  [
    'yes',
    7,
    /\b(i|we)('d| would)? (want|like|love|accept|approve)( to)? (accept|approve|hire|book|schedule|have you do|get (this|it) (done|scheduled|booked)|go with you|use you)\b/i,
  ],
  [
    'yes',
    6,
    /^\W*(yes|yep|yeah|yup|sure|ok|okay|sounds good|sounds great|perfect|great|absolutely|definitely|please do)\b[\s,.!]*(please|thanks?|thank you|do|that works|works for (me|us)|let'?s|go|we'?re in|i'?m in)?[\s,.!]*$/i,
  ],
  ['yes', 7, /\b(schedule|book|pencil|put|get) (us|me|it|this) (in|for|on|down)\b/i],
  [
    'yes',
    6,
    /^\W*((hi|hey|hello)\W+)?(sure|ok|okay|yes|great|perfect|sounds (good|great)|alright)\b.{0,30}\b(what('?s| is| do| are)|how do|where do)\b.{0,24}\b(next|need from|sign|start|first)\b/i,
  ],
  [
    'yes',
    5,
    /^\W*((hi|hey|hello)( \w+)?\W+)?(yes|yep|yeah|yup)\b(?!.{0,40}\b(got|done|had|already|but|still|we did|it did|it's done|received|reached)\b)/i,
  ],

  // wants to talk
  ['talk', 7, /\bkeep it( open)?\b/i],
  [
    'talk',
    6,
    /\b(still|very|definitely|yes,?) (interested|thinking about using you|planning (on|to)|want(ing)? (it|to|the))\b/i,
  ],
  [
    'talk',
    6,
    /\b(call|ring|phone|text) (me|us|my (wife|husband))\b|\bgive (me|us|him|her) a (call|ring|shout)\b|\b(can|could) (we|you|i) (talk|chat|call|speak|meet|come (by|back|out|over)|stop by)\b/i,
  ],
  ['talk', 5, /^\W*(yes|yeah|yep),? (but|only|if|as long)\b/i],
  ['talk', 6, /\b(still )?on (the|our|my) list\b(?!.{0,6}\bfor\b)/i],
  [
    'talk',
    6,
    /\bstill (leaking|leaks|dripping|drips|need|needs|needing|want|wants|have to)\b|\bplease (call|phone|ring)\b/i,
  ],
  ['talk', 5, /\b(come (by|back|out|over)|stop by|swing by|take another look|have another look)\b/i],

  // not yet
  ['later', 7, /\b(good|set|fine|ok|okay|enough) for now\b/i],
  [
    'later',
    7,
    /\b(not|isn'?t|aren'?t|can'?t|won'?t|not going to) (really )?(interested |do it |doing it |be doing (it |the \w+ )?|swing it )?(right now|just yet|yet|at (this|the) (time|moment)|today|ready|this (year|season|month|winter|spring|summer|fall))\b/i,
  ],
  [
    'later',
    7,
    /\b(check|circle|reach|get|come|touch|follow|write|try|call) ?(back|base|out|up|me|again)( with (me|us))?( again)? (in|after|next|around|later|once|when|towards?|toward|at the|early|mid|late)\b/i,
  ],
  [
    'later',
    7,
    /\b(hold(ing)? off|on (hold|pause)|out of town|travell?ing|hold (the|this|that|our|my|your|on to) (price|quote|spot|number|it)?|put (it|this|that) off|postpon\w+|delay\w*|push(ed|ing)? (it|this)? ?(back|off|out)|wait(ing)? (on|for|until|till|to hear|and see)|down the road|back burner)\b/i,
  ],
  [
    'later',
    6,
    /\b(in|after|until|till|around|this|next|by|come|early|late|mid|end of|start of|beginning of|middle of) (the )?(spring|summer|fall|autumn|winter|new year|holidays?|christmas|thanksgiving|easter|tax(es| season| refund| return)?|year|month|january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
  ],
  ['later', 6, /\b(a |in )?(few|couple|couple of|several|\d{1,2}|two|three|four|six) (more )?(weeks?|months?)\b/i],
  ['later', 5, /\b(insurance|adjuster|claim|refinanc\w+|home equity|heloc|loan)\b/i],
  [
    'later',
    6,
    /\b(getting|get|got|waiting (for|on)|have|expecting) .{0,14}\b(more|other) (bids?|quotes?|estimates?)\b(?!.{0,24}(\$|\d{4}|lower|less|cheaper))|\b(then|before) (i|we)('ll| will)? (decide|make (a|our|my|up))\b|\b(deciding|decide|decision|know more) (this|by|on|over|next|soon|tomorrow|after)\b|\bcheck with \w+/i,
  ],
  [
    'later',
    5,
    /\b(still|we'?re|i'?m|are|am) (deciding|thinking|considering|comparing|looking|getting (other|more|a few)|waiting|reviewing|weighing|mulling|undecided|shopping)\b|\b(haven'?t|have not|not) (decided|made (a|up|our|my)|had (a )?chance|looked|gotten to it|gotten around)\b/i,
  ],
  [
    'later',
    5,
    /\bneed (some |more |a (little|bit) (more )?)?time\b|\b(talk|discuss|run|check|go) (it |this |that )?(over )?(to|with|by|past) (my|the) (wife|husband|spouse|partner|board|landlord|son|daughter)\b|\b(get|getting) back to you\b|\blet you know\b|\bmaybe (later|some ?day|next)\b|\blater (on|this|in)\b/i,
  ],

  // only confirming that the quote arrived
  [
    'noted',
    5,
    /\b(got|received|have|seen|saw|found) (it|the (quote|estimate|email)|your (quote|estimate|email|note)|them|this)\b|\b(it )?(came|went) through\b|\bit (did|arrived|landed)\b/i,
  ],
  [
    'noted',
    4,
    /^\W*(ok(ay)?|great|perfect|got it|cool|alright|will do)?[\s,.!]*(thanks?( you)?|thank you|thx|ty|appreciate it|much appreciated)( so much| very much| a lot| again)?( dale)?\W*$/i,
  ],

  // a question
  ['question', 4, /\?/],
  ['question', 3, /^\W*(does|do|is|are|can|could|what|how|when|who|which|will|would|did|if)\b/i],
  [
    'question',
    3,
    /\b(wondering|curious|quick question|a question|not sure (what|if|how|whether)|confus|unclear|don'?t understand|explain|clarify)\b/i,
  ],
]

const AUTO =
  /\bauto(matic|mated)?[- ]?(reply|response|responder)\b|\bout of (the )?office\b|\b(i am|i'm|we are|we're) (currently )?(away|out|on (leave|vacation|holiday|pto))\b.{0,120}\b(will|i'll|we'll) (respond|reply|return|get back|be back|answer)\b|\bthis (mailbox|inbox|address) is not monitored\b|\bno longer (with|employed)\b/is

const YES =
  /^\W*(yes|yep|yeah|yup|ya|sure|ok|okay|correct|we did|i did|it did|it is|we have)\b[\s,.!]*((we|i|it) (did|have|has|is|are|do)|please|sir|dale)?[\s,.!]*(it'?s (all )?done)?[\s,.!]*(thanks?( you)?|thank you)?\W*$/i
const NO =
  /^\W*(no|nope|nah|not yet|never did|didn'?t|haven'?t|we (never did|didn'?t|haven'?t)|still (leaking|need|needs|have|haven'?t|waiting|bad|there|looks))\b/i

/** What a bare yes or no means, given the question it answers. */
const BARE: Record<string, [yes: Kind | null, no: Kind | null]> = {
  new0: ['noted', 'question'], // the quote reached you?
  new2: ['talk', 'no'], //        still on your list?
  wake0: ['other', 'talk'], //    did you ever get it done?
  wake1: ['yes', 'no'], //        want me to check the price?
  back0: ['yes', 'later'], //     good time to pick it up again?
}
const YES_THEN =
  /^\W*(yes|yep|yeah|yup)\b[\s,.!]*((we|i|it) (did|have|has|is|are|do)\b)?(,? (it )?(came|got|went) through\b)?/i

export function sort(raw: string, today: Day, days = [1, 2, 3, 4, 5], asked?: Asked): Sorted {
  const text = ownWords(raw)
  const flat = text.replace(/\s+/g, ' ').trim()
  if (!flat) return { kind: 'unsure', because: '', backOn: '' }
  if (AUTO.test(flat))
    return { kind: 'auto', because: (flat.match(AUTO) || [''])[0].slice(0, 60), backOn: when(flat, today, days, 3) }

  const score = {} as Record<Kind, number>,
    why = {} as Record<Kind, { w: number; m: string }>
  for (const [kind, w, re] of RULES) {
    const m = flat.match(re)
    if (!m || !m[0].trim()) continue
    score[kind] = Math.max(score[kind] || 0, w) + (score[kind] ? 1 : 0)
    if (!why[kind] || w > why[kind].w) why[kind] = { w, m: m[0].trim() }
  }
  const has = (k: Kind) => score[k] || 0
  const say = (kind: Kind): Sorted => {
    if (kind !== 'later') return { kind, because: tidy(why[kind]?.m || ''), backOn: '' }
    const t = timing(flat, today, days)
    return { kind, because: tidy(t.words || why.later?.m || ''), backOn: t.on }
  }

  // Someone who wants to be left alone always is, whatever else they wrote.
  if (has('stop') && !/\bstop by\b/i.test(flat)) return say('stop')
  const meant = asked && BARE[`${asked.track}${asked.step}`]
  if (meant) {
    const yes = YES.test(flat),
      no = !yes && NO.test(flat)
    // "Not yet! Insurance paid out, can you come by?" The rest of the message says more than the first two words.
    const lead = yes ? null : flat.match(no ? NO : YES_THEN),
      rest = lead ? flat.slice(lead[0].length).replace(/^[\s,.!-]+/, '') : ''
    if (rest.length > 3) {
      const r = sort(rest, today, days)
      if (r.kind !== 'unsure' && r.kind !== 'noted') return r
    }
    const kind =
      yes || (lead && !no && !/^(but|except|only|if)\b/i.test(rest))
        ? meant[0]
        : no && ((asked.track === 'wake' && !asked.step) || flat.length < 25)
          ? meant[1]
          : null
    if (kind) return { kind, because: tidy(flat), backOn: kind === 'later' ? when(flat, today, days) : '' }
  }
  // "Not interested right now, maybe in spring" is a later, not a no.
  if (has('no') && has('later') >= 6 && !has('other')) return say('later')
  if (
    has('other') >= 6 &&
    !/\b(not|haven'?t|didn'?t|hasn'?t|never) (yet )?(gone?|went|chosen?|picked|hired|signed|found|decided|been|gotten|got|had|done)\b/i.test(
      flat,
    )
  )
    return say('other')
  // A price in the message is what the owner needs to know, even next to a yes.
  if (has('price') >= 6 && has('no') < 7) return say('price')
  if (has('no') >= 5) return say('no')
  if (has('yes') >= 5 && (has('later') < 7 || has('yes') > has('later')) && !(has('noted') && has('yes') < 7))
    return say('yes')
  if (has('talk') >= 5 && has('later') < 6) return say('talk')
  if (has('later') >= 5) return say('later')
  if (has('noted') && !has('question')) return say('noted')
  if (has('talk')) return say('talk')
  if (has('question') >= 3) return say('question')
  if (has('price')) return say('price')
  return { kind: 'unsure', because: '', backOn: '' }
}

const tidy = (s: string) => (s === '?' ? 'the question mark' : s.replace(/^[\s,.!?"]+|[\s,.!"]+$/g, '').slice(0, 70))

const NUM: Record<string, number> = {
  a: 1,
  one: 1,
  couple: 2,
  'couple of': 2,
  two: 2,
  three: 3,
  few: 3,
  several: 4,
  four: 4,
  five: 5,
  six: 6,
}
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** The day to check back, worked out from what they wrote. Thirty days when they gave no hint. */
export const when = (text: string, today: Day, days = [1, 2, 3, 4, 5], fallback = 30): Day =>
  timing(text, today, days, fallback).on

function timing(text: string, today: Day, days: number[], fallback = 30): { on: Day; words: string } {
  const t = text.toLowerCase(),
    y = +today.slice(0, 4)
  const next = (m: number, d: number) => {
    const x = makeDay(y, m, d)
    return between(today, x) >= 5 ? x : makeDay(y + 1, m, d)
  }
  let m: RegExpMatchArray | null = null
  const phrase = () => {
    if (!m) return ''
    const i = m.index || 0,
      lead =
        t.slice(0, i).match(/\b(in|after|until|till|by|around|this|next|before|over|come)( the| my| our)? $/)?.[0]
          .length || 0
    return text.slice(i - lead, i + m[0].length)
  }
  const at = (d: Day, words = phrase()) => ({
    on: sendDay(between(today, d) < 3 ? addDays(today, 3) : d, { days }),
    words,
  })
  const has = (re: RegExp) => {
    m = t.match(re)
    return !!m
  }

  if (
    (m = t.match(
      /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.? (\d{1,2})(?:st|nd|rd|th)?\b/,
    ))
  )
    return at(next(MON.indexOf(m[1].slice(0, 3)) + 1, Math.min(28, +m[2])))
  if (
    (m = t.match(
      /\b(early|mid|middle of|late|end of|beginning of|start of)?[- ]?(january|february|march|april|june|july|august|september|october|november|december)\b/,
    )) ||
    (m = t.match(
      /\b(in|until|till|til|after|around|early|mid|late|by|next|come) (jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)\b/,
    ))
  ) {
    const how = m[1] || '',
      d = /mid/.test(how) ? 14 : /late|end|after/.test(how) ? 24 : 3
    return at(next(MON.indexOf(m[2].slice(0, 3)) + 1, d))
  }
  if (
    (m = t.match(/\b(?:until|till|after|on|by|the week of|around) the (\d{1,2})(?:st|nd|rd|th)\b/)) &&
    +m[1] >= 1 &&
    +m[1] <= 28
  ) {
    const mo = +today.slice(5, 7),
      x = makeDay(y, mo, +m[1])
    return at(
      addDays(
        between(today, x) >= 1 ? x : makeDay(mo === 12 ? y + 1 : y, (mo % 12) + 1, +m[1]),
        /until|till|after/.test(m[0]) ? 1 : 0,
      ),
    )
  }
  if (
    (m = t.match(
      /\b(couple of|couple|few|several|a|one|two|three|four|five|six|\d{1,2})(?: more| or (?:two|three|so))? (day|week|month)s?\b/,
    ))
  ) {
    const n = NUM[m[1]] || +m[1] || 1
    return at(addDays(today, m[2] === 'day' ? n : m[2] === 'week' ? n * 7 : n * 30))
  }
  if (has(/\bnext week\b/)) return at(addDays(today, 7))
  if (has(/\bnext month\b/)) return at(addDays(today, 30))
  if (has(/\bthanksgiving\b/)) return at(next(12, 1))
  if (has(/\b(holidays?|christmas|new year('?s)?)\b/)) return at(next(1, 6))
  if (has(/\btax(es)?\b/)) return at(next(/refund|return/.test(t) ? 3 : 4, 20))
  if (has(/\bspring\b|\bwarms? up\b|\bwarmer\b/)) return at(next(3, 15))
  if (has(/\bsummer\b/)) return at(next(/after/.test(t) ? 9 : 6, 8))
  if (has(/\b(in|this|next|until|the|come) (fall|autumn)\b/)) return at(next(9, 8))
  if (has(/\bwinter\b/)) return at(next(/after|over/.test(t) ? 3 : 12, 3))
  if (has(/\b(next|this) year\b/)) return at(makeDay(y + 1, 1, 12))
  if (has(/\b(insurance|adjuster|claim)\b/)) return at(addDays(today, 14))
  return at(addDays(today, fallback), '')
}

export const KINDS: Record<Kind, { is: string; does: string }> = {
  yes: { is: 'Wants to go ahead', does: 'Follow-ups stop. They go to the top of your list so you can call today.' },
  talk: { is: 'Wants to talk', does: 'Follow-ups stop and you get their number to call.' },
  question: {
    is: 'Asked a question',
    does: 'Follow-ups stop. The question waits for you, because only you should answer it.',
  },
  price: { is: 'Talking about price', does: 'Follow-ups stop. Headlap never haggles, so this one is yours.' },
  later: { is: 'Not yet', does: 'Follow-ups stop and one message goes out when they said to try again.' },
  noted: { is: 'Only confirming', does: 'They have the quote but have not decided, so the follow-ups carry on.' },
  other: { is: 'Went with someone else', does: 'The quote closes and the reason goes in your results.' },
  no: { is: 'Not doing it', does: 'The quote closes. Nothing more goes out.' },
  stop: { is: 'Asked you to stop', does: 'Nothing goes to this address again, even if you add them later by mistake.' },
  auto: { is: 'Automatic reply', does: 'It does not count as an answer. The next message waits until they are back.' },
  unsure: {
    is: 'Read this one yourself',
    does: 'The words were not clear enough to act on, so nothing happens until you read it.',
  },
}

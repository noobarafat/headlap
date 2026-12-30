import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ownWords, sort, when } from '../src/engine/sort.ts'
import type { Kind } from '../src/engine/types.ts'

const today = '2026-12-30'
const CORPUS: Record<Exclude<Kind, never>, string[]> = {
  yes: [
    "Let's do it. When can you start?",
    'Yes please go ahead',
    "Hi Dale, we'd like to move forward with the new roof.",
    'Sounds good',
    'Yes',
    'When can you guys start?',
    "You're hired! What's the next step?",
    'Please send over the contract and we will get the deposit to you.',
    'We are ready to schedule this.',
    "Ok let's get it on the calendar",
    "Hi Dale, sorry for the slow reply. We've decided on you. Can you send the paperwork?",
    'Good to go on our end',
    'We want to accept your quote.',
    'How soon could you fit us in?',
    "Yep, let's go",
  ],
  talk: [
    'Keep it',
    'keep it open please',
    'Still interested, just busy. Call me Thursday after 5.',
    'Can you give me a call when you get a minute',
    'Yes we are still interested',
    'Could you stop by again and take another look at the back side',
    'Please call my husband at 614 555 0188',
    'can we talk tomorrow',
  ],
  question: [
    'Does that include the gutters?',
    'What color options do we have',
    'Is the plywood included if some of it is rotten?',
    'How long is the warranty?',
    'Hi, quick question about the ridge vent. Is that extra?',
    'Do you need us to be home while you work?',
    'Will you haul away the old shingles?',
    "I don't understand the line about the ice shield",
  ],
  price: [
    "It's a bit high for us.",
    'Can you do it for under 10k?',
    'We got another quote for $14,200. Can you match it?',
    'Too expensive',
    "That's more than our budget",
    'Is there any wiggle room? We had a lower bid.',
    'We like you but your price is too high',
    'Do you offer financing?',
    'Could you come down a little?',
    "Yes we're still interested but it is too much money",
    'What is the best price you can do?',
    'Can you do it any cheaper?',
    'other guy is at 11,500',
  ],
  later: [
    'Not right now. Check back after the holidays.',
    'Probably in the spring',
    'We are waiting on the insurance adjuster',
    'Still thinking about it',
    "Haven't decided yet, will let you know",
    'Not interested right now, maybe next year',
    'Give us a couple of weeks',
    'Need to talk it over with my wife',
    "We're holding off until we get our tax refund",
    'Try me again in March',
    'Not yet',
    'we had to put it off, car trouble',
    "I'm still getting other quotes",
    'Can you reach out again in 3 months?',
    'No thanks, not at this time. Maybe in the summer.',
    'It slid for now, try early April',
    'Sorry, been swamped. Get back to you next week.',
  ],
  noted: [
    'Yes, got it. Thanks!',
    'Got it thank you',
    'Yes it did, thank you',
    'Yes I received it',
    'It came through fine',
    'Thanks!',
    'Thank you so much',
    'thx',
    'Yep, I have it',
  ],
  other: [
    'We went with another company, thanks',
    'Hi Dale, we decided to go with someone else.',
    'Already had it done last month',
    "It's done already",
    'We hired another roofer',
    'My brother in law did it. Used my brother in law actually',
    'We ended up going a different direction',
    'Thanks for following up. We went with a local guy who came in lower.',
    'Roof was replaced in October',
    'We signed with another contractor last week. Price was better.',
    'We already have a roofer',
    'gave the job to someone else sorry',
  ],
  no: [
    'Not interested',
    'No thanks',
    'We decided not to do it',
    "We're selling the house so no longer need it",
    'No thank you, we will pass',
    "I'll pass",
    "Don't need it anymore",
    'We sold the place',
    'We are not going ahead with it. Thanks anyway',
  ],
  stop: [
    'stop',
    'STOP',
    'Stop.',
    'Please stop emailing me',
    'Take me off your list',
    'unsubscribe',
    "Don't contact me again",
    'Remove me from this list please',
    'We went with someone else, stop writing to us',
    'no more emails',
    "please don't email us anymore",
  ],
  auto: [
    'Automatic reply: I am out of the office until January 5 with limited access to email.',
    "I'm currently away on vacation and will respond when I return on Monday, January 11.",
    'Out of Office: back 1/4',
    'This mailbox is not monitored.',
  ],
  unsure: ['Dana', 'ok so the thing with the thing', 'lol', 'Happy new year to you and the crew'],
}

for (const [kind, list] of Object.entries(CORPUS)) {
  test(`reads ${list.length} replies as ${kind}`, () => {
    const wrong = list.map((t) => [t, sort(t, today).kind] as const).filter(([, k]) => k !== kind)
    assert.deepEqual(wrong, [])
  })
}

// Written after the rules, to see how they hold up on wording they were not built around.
const FRESH: [string, Kind | Kind[]][] = [
  ["We're all set, thanks", 'no'],
  ["Thanks Dale, we're good for now.", ['later', 'no']],
  ["My husband lost his job so we can't right now", 'later'],
  ['The price is fine, when can you get here?', 'yes'],
  ["What's the total with the gutters?", 'question'],
  ['We want to wait until spring but we definitely want you to do it', 'later'],
  ['Yes we got it, thanks. Reviewing this week.', ['noted', 'later']],
  ['Sorry, went with my neighbor. He gave us a break on the price.', 'other'],
  ['Hey Dale, can you shave a thousand off?', ['price', 'question']],
  ["I'm getting two more bids then I'll decide", 'later'],
  ['Please hold the price for us until the end of January', 'later'],
  ['We ended up patching it ourselves', ['other', 'no', 'unsure']],
  ['We had someone else do the work in November', 'other'],
  ['Could you email me your license and insurance info?', ['question', 'later', 'unsure']],
  ['Whats the earliest you could be out here', ['yes', 'question']],
  ["Let's pull the trigger", ['yes', 'unsure']],
  ['I passed it on to the HOA board, they meet Feb 9', ['later', 'unsure']],
  ["We aren't going to be doing the roof this year", 'later'],
  ['No longer interested, we refinanced and are out of money', 'no'],
  ['Can I pay with a credit card?', ['question', 'price']],
  ["I'll take it", ['yes', 'unsure']],
  ['Come on by whenever, ready to sign', 'yes'],
  ['Your quote was the highest of the three', ['price', 'unsure']],
  ['Do not call me at work, evenings are better', ['talk', 'unsure', 'question']],
  ['Still leaking, please call', 'talk'],
  ['We are under contract to sell so the buyer will handle it', ['no', 'unsure']],
  ['Whoever is sending these please quit', ['stop', 'unsure']],
  ['yes!!! finally got the money together lets go', 'yes'],
  ['Hi, this is Dana. Did you mean the shed or the house?', 'question'],
  ['The adjuster came out yesterday and approved it. What do we do next?', ['yes', 'question', 'later']],
  ['Not sure we can swing it this year', ['later', 'price']],
  ['It is a no from us, thank you for your time', ['no', 'unsure']],
  ['Hey sorry for the delay, still want to do it but money is tight till Feb', 'later'],
  ['ok whats next', 'yes'],
  ['We loved you but went with the cheaper bid', 'other'],
  ['We got it fixed under warranty', 'other'],
  ['Hi yes please schedule us for the week of the 11th', 'yes'],
  ['No worries if not, but could you drop the price a bit', 'price'],
  ['nah', 'no'],
  ['My dad passed away so everything is on pause', 'later'],
  ['We will be out of town until the 14th, call after that', 'later'],
  ['Got three quotes and yours is in the middle, deciding this weekend', 'later'],
  ['Sure, sounds good to me. What do you need from us?', 'yes'],
  ['Can you send me the quote again? I cant find it', 'question'],
  ['We decided on metal instead, can you requote?', 'question'],
  ['wrong person', 'unsure'],
  ['I am the new owner, the old owner moved', ['unsure', 'no']],
]
test('holds up on wording it was not built around', () => {
  const wrong = FRESH.map(([t, want]) => [t, sort(t, today).kind, want] as const).filter(
    ([, got, want]) => ![want].flat().includes(got),
  )
  assert.deepEqual(wrong, [])
})

test('reads a bare yes or no by the question it answers', () => {
  const as = (t: string, track: 'new' | 'wake' | 'back', step: number) =>
    sort(t, today, undefined, { track, step }).kind
  // "Just making sure the quote reached you"
  assert.equal(as('Yes', 'new', 0), 'noted')
  assert.equal(as('Yep, thanks', 'new', 0), 'noted')
  assert.equal(as('No', 'new', 0), 'question')
  // "Is the new roof still on your list?"
  assert.equal(as('Yes it is', 'new', 2), 'talk')
  assert.equal(as('Nope', 'new', 2), 'no')
  // "Did you ever get it done?"
  assert.equal(as('We did, thanks', 'wake', 0), 'other')
  assert.equal(as('Yes', 'wake', 0), 'other')
  assert.equal(as('No', 'wake', 0), 'talk')
  assert.equal(as('Not yet', 'wake', 0), 'talk')
  assert.equal(as('No, still leaking over the back bedroom', 'wake', 0), 'talk')
  assert.equal(as('No, we went with someone cheaper', 'wake', 0), 'other')
  assert.equal(as('Not yet, waiting on insurance', 'wake', 0), 'later')
  // "Want me to check the price?"
  assert.equal(as('Sure', 'wake', 1), 'yes')
  assert.equal(as('No', 'wake', 1), 'no')
  // "Is this a good time to pick it up again?"
  assert.equal(as('Yes', 'back', 0), 'yes')
  assert.equal(as('No', 'back', 0), 'later')
  assert.equal(as('stop', 'wake', 0), 'stop')
  assert.equal(as('Yes, all done. Thanks for checking.', 'wake', 0), 'other')
  assert.equal(as('Yes but it leaks again', 'wake', 0), 'talk')
  assert.equal(as('Not yet! The claim paid out. Can you come take another look?', 'wake', 0), 'talk')
})

test('reads only their own words, not the message they are replying to', () => {
  const mail = `Not yet, sorry.\n\nSent from my iPhone\n\nOn Dec 28, 2026, at 9:12 AM, Dale <dale@example.com> wrote:\n> Hi Dana, if you went with someone else, reply "stop".`
  assert.equal(ownWords(mail), 'Not yet, sorry.')
  assert.equal(sort(mail, today).kind, 'later')
  const outlook = `We went with another roofer.\n\nFrom: Dale Mercer\nSent: Monday\nTo: Dana\nSubject: Your quote\n\nHi Dana, let's do it`
  assert.equal(sort(outlook, today).kind, 'other')
  const split = `Sounds good\n\nOn Mon, Dec 28, 2026 at 9:12 AM Dale Mercer <dale@example.com>\nwrote:\nIf you are not interested reply stop`
  assert.equal(sort(split, today).kind, 'yes')
})

test('a wish to be left alone beats everything else', () => {
  assert.equal(sort("Yes it's a great price but stop emailing me", today).kind, 'stop')
})

test('works out when to check back', () => {
  const on = (t: string) => when(t, today)
  assert.equal(on('after the holidays'), '2027-01-06')
  assert.equal(on('probably in the spring'), '2027-03-15')
  assert.equal(on('try me in March'), '2027-03-03')
  assert.equal(on('late April maybe'), '2027-04-26')
  assert.equal(on('give us two weeks'), '2027-01-13')
  assert.equal(on('in 3 months'), '2027-03-30')
  assert.equal(on('next week'), '2027-01-06')
  assert.equal(on('waiting on the adjuster'), '2027-01-13')
  assert.equal(on('back on January 11'), '2027-01-11')
  assert.equal(on('money is tight till Feb'), '2027-02-03')
  assert.equal(on('out of town until the 14th'), '2027-01-15')
  assert.equal(on('not this year'), '2027-01-12')
  assert.equal(on('dunno'), '2027-01-29')
  // "may" as a verb is not the month
  assert.equal(on('we may do it'), '2027-01-29')
  // a month that has passed means next year, and weekends move to Monday
  assert.equal(when('in march', '2026-04-10'), '2027-03-03')
  assert.equal(when('in a few days', '2026-12-30'), '2027-01-04')
})

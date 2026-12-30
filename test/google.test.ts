import { test } from 'node:test'
import assert from 'node:assert/strict'
import { google, ME } from './fake-google.ts'

const MON = '2026-11-02',
  DANA = 'dana@example.com'
type G = ReturnType<typeof google>
const row = (more = {}) => ({
  Customer: 'Dana Whitlock',
  Email: DANA,
  Phone: '(614) 555-0110',
  Job: 'New roof',
  Address: '418 Alder Street',
  Amount: 18400,
  'Quoted on': new Date('2026-10-29T16:00:00Z'),
  ...more,
})
/** A sheet that is set up, signed and has one quote typed in by hand. */
function office({
  live = true,
  rows = [row()],
  replyAll,
}: { live?: boolean; rows?: object[]; replyAll?: 'both' | 'right' | 'self' } = {}) {
  const o = google({ replyAll })
  o.at(MON)
  o.run('setUp')
  rows.forEach((r) => o.tab('Quotes').type(r as any))
  o.api({
    do: 'rules',
    rules: {
      owner: 'Dale',
      company: 'Two Ladders Roofing',
      phone: '(614) 555-0142',
      address: '18 Sample Street, Columbus',
    },
  })
  if (live) o.api({ do: 'golive', on: true })
  o.api({ do: 'load' })
  return o
}
const quote = (o: G, i = 0) => o.api({ do: 'load' }).state.quotes[i]
const sendAll = (o: G) => {
  o.api({ do: 'approveAll' })
  o.run('sweep')
}

test('setting up twice makes one of everything', () => {
  const o = google()
  o.run('setUp')
  o.run('setUp')
  assert.deepEqual(
    ['Quotes', 'Messages', 'History', 'Do not contact'].map((n) => o.tab(n).data.length),
    [1, 1, 1, 1],
  )
  assert.deepEqual(o.triggers.map((t: any) => t.fn).sort(), ['morning', 'sweep'])
  assert.match(o.g.alerts[0], /every message goes to dale@twoladders\.example/)
})

test('setting up takes away the blank tab, but never one the owner is using', () => {
  const o = google()
  o.run('setUp')
  assert.equal(o.tab('Sheet1'), undefined)
  const p = google()
  p.tab('Sheet1').put(1, 1, 'my own notes')
  p.run('setUp')
  assert.equal(p.tab('Sheet1').data[0][0], 'my own notes')
})

test('messages can be approved from the menu, after reading them', () => {
  const o = office({ rows: [row(), row({ Customer: 'Luis Ortega', Email: 'luis@example.com' })] })
  o.at(MON, '10:00')
  o.run('approveToday')
  assert.match(o.g.alerts.at(-1)!, /Send these 2 messages\?.*To Dana Whitlock\nHi Dana,[^]*To Luis Ortega\nHi Luis,/)
  o.run('sweep')
  assert.equal(o.g.outbox.length, 0)
  o.g.press = 'YES'
  o.run('approveToday')
  o.run('sweep')
  assert.deepEqual(o.g.outbox.map((m) => m.to).sort(), [DANA, 'luis@example.com'])
  o.run('approveToday')
  assert.match(o.g.alerts.at(-1)!, /No message is waiting/)
})

test('a row typed into the Sheet becomes a quote with a message waiting', () => {
  const o = office(),
    v = o.tab('Quotes').view()[0],
    m = o.tab('Messages').view()[0]
  assert.deepEqual([v.ID, v['Where it stands'], v.Amount], ['Q1001', 'Ready for you to approve', 18400])
  assert.deepEqual([m.Customer, m.Message, m.State], ['Dana Whitlock', '1 of 4', 'waiting'])
  assert.equal(o.g.outbox.length, 0)
})

test('nothing goes out until it is approved, and then only to that customer', () => {
  const o = office()
  o.at(MON, '10:00')
  o.run('sweep')
  assert.equal(o.g.outbox.length, 0)
  sendAll(o)
  const m = o.g.outbox[0]
  assert.deepEqual([o.g.outbox.length, m.to, m.cc, m.subject], [1, DANA, '', 'Your quote for the new roof'])
  assert.match(m.body, /reached you on Thursday/)
  assert.match(
    m.body,
    /Two Ladders Roofing, 18 Sample Street, Columbus\nRather not hear .*Reply "stop" and I won't write again/,
  )
  assert.match(m.html, /18 Sample Street, Columbus<br>Rather not hear/)
  assert.equal(m.name, 'Dale, Two Ladders Roofing')
  assert.equal(o.tab('Quotes').view()[0]['Where it stands'], 'Message 2 goes on Thursday')
  o.run('sweep')
  o.run('sweep')
  assert.equal(o.g.outbox.length, 1)
})

test('while testing, everything goes to the owner and customers get nothing', () => {
  const o = office({ live: false })
  o.at(MON, '10:00')
  sendAll(o)
  assert.deepEqual([o.g.outbox[0].to, o.g.outbox[0].subject], [ME, '[Test] Your quote for the new roof'])
  o.api({ do: 'testTo', to: 'second@example.com' })
  o.at('2026-11-05')
  o.run('morning')
  o.at('2026-11-05', '10:00')
  sendAll(o)
  assert.equal(o.g.outbox[1].to, 'second@example.com')
  assert.ok(!o.g.outbox.some((m) => m.to.includes(DANA)))
})

test('a stop received while testing is forgotten when it goes live, and the real sequence starts from the first message', () => {
  const o = office({ live: false })
  o.api({ do: 'testTo', to: 'second@example.com' })
  o.at(MON, '10:00')
  sendAll(o)
  o.receive('Me Too <second@example.com>', 'stop', { thread: quote(o).thread })
  o.run('sweep')
  assert.equal(quote(o).status, 'stopped')
  assert.deepEqual(o.tab('Do not contact').view(), [{ Email: DANA }])
  const s = o.api({ do: 'golive', on: true })
  assert.deepEqual(
    [s.info.test, s.state.quotes[0].status, s.state.quotes[0].sent, s.state.never, s.state.messages.length],
    [false, 'open', 0, [], 1],
  )
  sendAll(o)
  assert.equal(o.g.outbox.at(-1).to, DANA)
  assert.match(o.g.outbox.at(-1).body, /Just making sure/)
})

for (const replyAll of ['both', 'right', 'self'] as const)
  test(`the second message stays with the customer when Gmail replies to "${replyAll}"`, () => {
    const o = office({ replyAll })
    o.at(MON, '10:00')
    sendAll(o)
    o.at('2026-11-05')
    o.run('morning')
    o.at('2026-11-05', '10:00')
    sendAll(o)
    assert.equal(o.g.outbox.length, 2)
    assert.equal(o.g.outbox[1].to, DANA)
    assert.equal(
      [...o.threads.values()].filter((t) => t.messages.some((m: any) => !m.raw.gone && !m.raw.draft)).length,
      1,
    )
  })

test('an answer in the thread stops everything and reaches the owner at once', () => {
  const o = office()
  o.at(MON, '10:00')
  sendAll(o)
  o.at('2026-11-05')
  o.run('morning')
  o.api({ do: 'approveAll' })
  o.at('2026-11-05', '09:58')
  o.receive(
    'Dana Whitlock <Dana@Example.com>',
    "Let's do it. When can you start?\n\nOn Mon, Nov 2, 2026 at 10:00 AM Dale <dale@twoladders.example> wrote:\n> Reply stop",
    { thread: quote(o).thread },
  )
  o.run('sweep')
  assert.equal(o.g.outbox.length, 1, 'the approved second message was held back')
  const v = o.tab('Quotes').view()[0]
  assert.deepEqual(
    [v['Where it stands'], v['What they wrote']],
    ['Wants to go ahead', "Let's do it. When can you start?"],
  )
  assert.equal(o.g.notes.at(-1).subject, 'Dana Whitlock: wants to go ahead')
  assert.equal(o.g.notes.at(-1).to, ME)
  assert.match(o.g.notes.at(-1).body, /\(614\) 555-0110/)
  const before = o.g.notes.length
  o.run('sweep')
  assert.equal(o.g.notes.length, before, 'told once')
})

test('an answer sent as a new email is recognised by the address', () => {
  const o = office()
  o.at(MON, '10:00')
  sendAll(o)
  o.receive(DANA, 'Hi, we went with another roofer, sorry', { subject: 'roof' })
  o.run('sweep')
  assert.equal(o.tab('Quotes').view()[0]['Where it stands'], 'Went with someone else')
})

test('mail from before the first message is not taken for an answer', () => {
  const o = office()
  o.at(MON, '09:00')
  o.receive(DANA, 'Looking forward to the quote!', { subject: 'hello' })
  o.at(MON, '10:00')
  sendAll(o)
  o.run('sweep')
  assert.equal(quote(o).status, 'open')
})

test('stop is kept in the Sheet and respected when the customer is typed in again', () => {
  const o = office()
  o.at(MON, '10:00')
  sendAll(o)
  o.receive(DANA, 'Please take me off your list', { thread: quote(o).thread })
  o.run('sweep')
  assert.deepEqual(o.tab('Do not contact').view(), [{ Email: DANA }])
  o.tab('Quotes').type(row({ Job: 'Gutters', Amount: 900 }))
  for (const d of ['2026-11-03', '2026-11-05', '2026-11-12']) {
    o.at(d)
    o.run('morning')
    o.at(d, '10:00')
    sendAll(o)
  }
  assert.equal(o.g.outbox.length, 1)
  assert.equal(o.tab('Quotes').view()[1]['Where it stands'], 'Follow-ups stopped')
})

test('a bounced address turns the quote into a call', () => {
  const o = office()
  o.at(MON, '10:00')
  sendAll(o)
  o.receive('Mail Delivery Subsystem <mailer-daemon@googlemail.com>', 'Address not found', {
    thread: quote(o).thread,
    subject: 'Delivery Status Notification (Failure)',
  })
  o.run('sweep')
  assert.deepEqual([quote(o).email, quote(o).status], ['', 'open'])
  o.at('2026-11-05')
  o.run('morning')
  assert.equal(o.tab('Messages').view().at(-1)!.Message, 'Call')
})

test('answering a customer from Gmail takes them off the list, and follow-ups pick up later', () => {
  const o = office()
  o.at(MON, '10:00')
  sendAll(o)
  const t = quote(o).thread
  o.receive(DANA, 'Does that include the gutters?', { thread: t })
  o.run('sweep')
  assert.equal(quote(o).status, 'answered')
  o.write(DANA, 'Re: your quote', 'Yes it does.', { thread: t })
  o.run('sweep')
  assert.equal(quote(o).status, 'open')
  o.at('2026-11-04')
  o.run('morning')
  assert.equal(o.api({ do: 'load' }).state.messages.filter((m: any) => m.state === 'waiting').length, 0)
  o.at('2026-11-05')
  o.run('morning')
  assert.equal(o.api({ do: 'load' }).state.messages.filter((m: any) => m.state === 'waiting').length, 1)
})

test('quotes the owner emails are picked up and followed up in the same thread', () => {
  const o = office({ rows: [] })
  o.at(MON, '10:00')
  const t = o.write('Luis Ortega <luis@example.com>', 'Your estimate for the metal roof', 'Hi Luis,\nTotal: $26,300', {
    files: ['estimate.pdf'],
  })
  o.write('supplier@example.com', 'Lunch?', 'Thursday')
  o.run('sweep')
  o.run('sweep')
  assert.deepEqual(
    o
      .tab('Quotes')
      .view()
      .map((v) => [v.Customer, v.Email, v.Amount, v.Job]),
    [['Luis Ortega', 'luis@example.com', 26300, 'metal roof']],
  )
  o.at('2026-11-04')
  o.run('morning')
  o.at('2026-11-04', '10:00')
  sendAll(o)
  assert.equal(quote(o).thread, t)
  assert.equal(o.threads.get(t).messages.filter((m: any) => !m.raw.gone).length, 2)
  o.at('2026-11-04', '11:00')
  o.run('sweep')
  assert.equal(o.tab('Quotes').view().length, 1, 'its own follow-up is not mistaken for a new quote')
})

test('approved at night waits for the morning, approved on Friday evening waits for Monday', () => {
  const o = office()
  o.at(MON, '21:00')
  sendAll(o)
  assert.equal(o.g.outbox.length, 0)
  o.at('2026-11-03', '06:00')
  o.run('sweep')
  assert.equal(o.g.outbox.length, 0)
  o.at('2026-11-03', '08:45')
  o.run('sweep')
  assert.equal(o.g.outbox.length, 1)
  o.at('2026-11-06')
  o.run('morning')
  o.at('2026-11-06', '20:00')
  o.api({ do: 'approveAll' })
  for (const d of ['2026-11-07', '2026-11-08']) {
    o.at(d, '10:00')
    o.run('sweep')
  }
  assert.equal(o.g.outbox.length, 1)
  o.at('2026-11-09', '09:00')
  o.run('sweep')
  assert.equal(o.g.outbox.length, 2)
})

test('a send that fails is tried again and never sent twice', () => {
  const o = office()
  o.at(MON, '10:00')
  o.g.failSend = 1
  sendAll(o)
  assert.equal(o.g.outbox.length, 0)
  assert.equal(o.tab('Messages').view()[0].State, 'approved')
  assert.match(o.tab('History').view().at(-1)!['What happened'], /could not be sent and will be tried again/)
  o.run('sweep')
  o.run('sweep')
  assert.equal(o.g.outbox.length, 1)
})

test('stops ten short of the daily limit so the owner can still use his own mail', () => {
  const o = office({
    rows: Array.from({ length: 12 }, (_, i) =>
      row({ Customer: `Person ${i}`, Email: `p${i}@example.com`, Amount: 5000 + i }),
    ),
  })
  o.api({ do: 'rules', rules: { perDay: 60 } })
  o.at('2026-11-03')
  o.run('morning')
  o.at('2026-11-03', '10:00')
  o.g.quota = 15
  sendAll(o)
  assert.equal(o.g.outbox.length, 5)
  o.g.quota = 100
  o.run('sweep')
  assert.equal(o.g.outbox.length, 12)
})

test('what the owner changes in the Sheet wins', () => {
  const o = office(),
    s = o.tab('Quotes')
  s.set(2, 'Amount', '$19,250')
  s.set(2, 'Email', 'New@Example.com')
  s.set(2, 'Private note', 'Skylight leaks')
  assert.deepEqual([quote(o).value, quote(o).email, quote(o).note], [19250, 'new@example.com', 'Skylight leaks'])
  s.set(2, 'Change to', 'Signed')
  assert.equal(quote(o).status, 'won')
  assert.deepEqual([s.view()[0]['Where it stands'], s.view()[0]['Change to']], ['Signed today', ''])
})

test('columns can be moved, and a missing one is named', () => {
  const o = office(),
    s = o.tab('Quotes')
  s.data = s.data.map((r) => [...r].reverse())
  assert.equal(quote(o).name, 'Dana Whitlock')
  sendAll((o.at(MON, '10:00'), o))
  assert.equal(s.view()[0].Customer, 'Dana Whitlock')
  assert.equal(o.g.outbox.length, 1)
  s.data[0][s.data[0].indexOf('Email')] = 'Mail'
  assert.throws(() => o.api({ do: 'load' }), /The column "Email" is missing from the Quotes tab/)
})

test('text from outside can never become a formula or markup', () => {
  const o = office({ rows: [row({ Customer: 'Dana <b>Whitlock</b>' })] })
  o.at(MON, '10:00')
  sendAll(o)
  o.receive(DANA, '=IMPORTXML("http://bad.example","//a") call me', { thread: quote(o).thread })
  o.run('sweep')
  assert.deepEqual(o.g.formulas, [])
  assert.match(o.tab('Quotes').view()[0]['What they wrote'], /^=IMPORTXML/)
  assert.ok(!o.g.outbox[0].html.includes('<b>'))
  assert.ok(!o.g.notes.at(-1).htmlBody.includes('<b>'))
})

test('the same quote twice is pointed out instead of followed up twice', () => {
  const o = office({ rows: [row(), row()] })
  assert.equal(o.api({ do: 'load' }).state.quotes.length, 1)
  assert.equal(o.tab('Quotes').view()[1]['Where it stands'], 'Already on the list')
})

test('quotes added during the day are ready to approve straight away', () => {
  const o = office({ rows: [] })
  o.at(MON, '11:00')
  const s = o.api({
    do: 'add',
    quotes: [{ name: 'Luis Ortega', email: 'luis@example.com', job: 'Metal roof', value: 9000, sentOn: '2026-08-03' }],
    source: 'pasted',
  }).state
  assert.match(s.messages[0].body, /back in August\. Did you ever get it done\?/)
  o.tab('Quotes').type(row())
  assert.equal(o.api({ do: 'load' }).state.messages.length, 2)
  assert.equal(o.api({ do: 'load' }).state.messages.length, 2)
})

test('pasting quotes, taking them back, and undoing', () => {
  const o = office()
  const s = o.api({
    do: 'add',
    quotes: [
      { name: 'Luis Ortega', email: 'luis@example.com', value: 9000 },
      { name: 'Bev Abbott', value: 800 },
    ],
    source: 'pasted',
  }).state
  assert.equal(o.tab('Quotes').view().length, 3)
  o.api({ do: 'remove', quotes: [s.quotes[1].id] })
  assert.deepEqual(
    o
      .tab('Quotes')
      .view()
      .map((v) => v.Customer),
    ['Dana Whitlock', 'Bev Abbott'],
  )
  const was = quote(o),
    messages = o.api({ do: 'load' }).state.messages
  o.api({ do: 'stop', quote: was.id })
  assert.equal(quote(o).status, 'stopped')
  o.api({ do: 'restore', quotes: [was], messages })
  assert.deepEqual([quote(o).status, o.tab('Messages').view()[0].State], ['open', 'waiting'])
})

test('the morning email comes when there is something to do and on Mondays, not otherwise', () => {
  const o = office()
  o.at('2026-11-03')
  o.run('morning')
  assert.equal(o.g.notes.at(-1).subject, '1 message to approve')
  o.at('2026-11-03', '10:00')
  sendAll(o)
  const n = o.g.notes.length
  o.at('2026-11-04')
  o.run('morning')
  o.at('2026-11-07')
  o.run('morning')
  assert.equal(o.g.notes.length, n)
  o.at('2026-11-09')
  o.run('morning')
  assert.match(o.g.notes.at(-1).body, /1 message went out and nobody wrote back/)
})

test('works without AI, uses it when there is a key, and throws away wording that breaks a rule', () => {
  const o = google()
  o.at(MON)
  o.run('setUp')
  o.api({ do: 'rules', rules: { owner: 'Dale' } })
  const add = (name: string) => {
    o.tab('Quotes').type(
      row({
        Customer: name,
        Email: `${name.split(' ')[0].toLowerCase()}@example.com`,
        'Private note': 'Skylight over the stairs leaks',
      }),
    )
    o.run('morning')
    return o.tab('Messages').view().at(-1)!.Text as string
  }
  assert.match(add('Dana Whitlock'), /Just making sure/)
  assert.equal(o.g.fetches.length, 0)
  o.script.setProperty('GEMINI_KEY', 'k')
  o.g.ai = () => ({ message: 'Hi Luis, did the roof quote land all right? I had that leaking skylight in mind.' })
  assert.match(add('Luis Ortega'), /^Hi Luis, did the roof quote land.*\n\nDale$/s)
  assert.match(o.g.fetches[0].url, /gemini-flash-latest:generateContent$/)
  assert.equal(o.g.fetches[0].key, 'k')
  for (const bad of [
    'Hi Bev, I can do 10% off this week.',
    'Hi Bev, it comes to $9,000.',
    'Hi [name], any news on the quote?',
    'Hi there, any news on the roof quote?',
  ]) {
    o.g.ai = () => ({ message: bad })
    assert.match(add(`Bev Abbott${bad.length}`), /Just making sure/, bad)
  }
  o.g.ai = () => null
  assert.match(add('Pat Gallagher'), /Just making sure/)
})

test('AI is only asked about answers the rules cannot read, and never decides a stop', () => {
  const o = office()
  o.at(MON, '10:00')
  sendAll(o)
  o.script.setProperty('GEMINI_KEY', 'k')
  let asked = 0
  o.g.ai = () => {
    asked++
    return { kind: 'talk' }
  }
  o.receive(DANA, 'ok so the thing with the back corner', { thread: quote(o).thread })
  o.run('sweep')
  assert.deepEqual([asked, quote(o).reply.kind], [1, 'talk'])
  o.receive(DANA, 'stop', { thread: quote(o).thread })
  o.run('sweep')
  assert.deepEqual([asked, quote(o).status], [1, 'stopped'])
})

test('errors come back as something a person can read', () => {
  const o = office()
  o.g.lockBusy = true
  assert.throws(() => o.api({ do: 'load' }), /busy with something else/)
  o.g.lockBusy = false
  assert.throws(() => o.api({ do: 'testTo', to: 'nope' }), /does not look like an email address/)
  const p = google()
  p.run('setUp')
  assert.throws(() => p.api({ do: 'golive', on: true }), /Put your name in Rules first/)
  p.api({ do: 'rules', rules: { owner: 'Dale' } })
  assert.throws(() => p.api({ do: 'golive', on: true }), /Put your postal address in Rules first/)
  p.api({ do: 'rules', rules: { address: '  18 Sample Street,\n Columbus ' } })
  const s = p.api({ do: 'golive', on: true })
  assert.deepEqual([s.info.test, s.state.rules.address], [false, '18 Sample Street, Columbus'])
})

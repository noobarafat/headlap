import { test } from 'node:test'
import assert from 'node:assert/strict'
import { amount, fromSentMail, read, readDay } from '../src/engine/read.ts'

const today = '2026-12-30'
const first = (t: string) => read(t, today).rows[0]?.draft

test('reads a CRM export with quoted cells and extra columns', () => {
  const csv = `Estimate #,Client Name,Email Address,Mobile Phone,Property Address,Job Title,Total ($),Created Date,Status\n1042,"Whitlock, Dana",dana@example.com,(614) 555-0110,"418 Alder St, Columbus, OH 43004",Roof replacement,"$18,400.00",12/12/2026,Sent\n1043,Luis Ortega,luis@example.com,,22 Birch Ln,Gutters,"3,150.00",12/1/2026,Won\n,,,,,,,,\nTotal,,,,,,"21,550.00",,`
  const r = read(csv, today)
  assert.equal(r.rows.length, 1)
  assert.deepEqual(r.rows[0].draft, {
    name: 'Dana Whitlock',
    email: 'dana@example.com',
    value: 18400,
    phone: '(614) 555-0110',
    job: 'Roof replacement',
    street: '418 Alder St',
    extra: '',
    note: '',
    sentOn: '2026-12-12',
  })
  assert.deepEqual(
    r.left.map((l) => l.why),
    ['Already won', 'No customer name'],
  )
})

test('reads a paste from a spreadsheet with no header row', () => {
  const r = read(
    `Dana Whitlock\t$18,400\tDec 12\tdana@example.com\tNew roof\nLuis Ortega\t$9,250\tNov 3\tluis@example.com\tMetal roof`,
    today,
  )
  assert.equal(r.hasHeader, false)
  assert.deepEqual(r.columns, ['name', 'value', 'sentOn', 'email', 'job'])
  assert.deepEqual(
    [r.rows[1].draft.name, r.rows[1].draft.value, r.rows[1].draft.sentOn, r.rows[1].draft.job],
    ['Luis Ortega', 9250, '2026-11-03', 'Metal roof'],
  )
})

test('reads what people type by hand', () => {
  assert.deepEqual(
    [first('Dana Whitlock, $18,400, 12/12')?.value, first('Dana Whitlock, $18,400, 12/12')?.sentOn],
    [18400, '2026-12-12'],
  )
  assert.equal(first('Dana Whitlock, 18400, 12/12/26')?.value, 18400)
  assert.equal(first('Dana Whitlock, 12.5k, Dec 1')?.value, 12500)
  assert.equal(first('Dana Whitlock')?.name, 'Dana Whitlock')
})

test('joins first and last name columns and flags what is missing', () => {
  const r = read('First Name,Last Name,Amount\nDana,Whitlock,18400\nLuis,Ortega,', today)
  assert.equal(r.rows[0].draft.name, 'Dana Whitlock')
  assert.deepEqual(r.rows[0].missing, ['email', 'sentOn'])
  assert.deepEqual(r.rows[1].missing, ['email', 'value', 'sentOn'])
})

test('reads dates the way they were meant', () => {
  const on = (s: string, uk = false) => readDay(s, today, uk)
  assert.equal(on('2026-11-03'), '2026-11-03')
  assert.equal(on('11/3/26'), '2026-11-03')
  assert.equal(on('3/11/2026', true), '2026-11-03')
  assert.equal(on('30/11/2026'), '2026-11-30')
  assert.equal(on('Nov 3, 2026'), '2026-11-03')
  assert.equal(on('3 November 2026'), '2026-11-03')
  assert.equal(on('Nov 3rd'), '2026-11-03')
  assert.equal(on('46329'), '2026-11-03')
  assert.equal(on('2/31/2026'), '')
  assert.equal(on('soon'), '')
  // no year, and it has not happened yet this year: it was last year
  assert.equal(readDay('Dec 12', '2027-01-04'), '2026-12-12')
  // one day over 12 anywhere in the column settles the order for all of them
  assert.deepEqual(
    read('Name,Date\nA B,03/11/2026\nC D,25/11/2026', today).rows.map((r) => r.draft.sentOn),
    ['2026-11-03', '2026-11-25'],
  )
})

test('turns filed names around but leaves companies alone', () => {
  const name = (n: string) => read(`Name\tAmount\n${n}\t$900`, today).rows[0].draft.name
  assert.deepEqual(['Whitlock, Dana', "O'Brien, Sean", 'Grace Church, Inc', 'Dana Whitlock'].map(name), [
    'Dana Whitlock',
    "Sean O'Brien",
    'Grace Church, Inc',
    'Dana Whitlock',
  ])
})

test('reads amounts', () => {
  assert.deepEqual(
    ['$18,400.00', '18400', '£9,250', '12.5k', '1.250,00', 'TBD', ''].map(amount),
    [18400, 18400, 9250, 12500, 1250, 0, 0],
  )
})

test('survives junk', () => {
  for (const t of ['', '\n\n', ',,,', '"unclosed', '\t\t\n\t', 'a|b|c', '=SUM(A1:A4)'])
    assert.doesNotThrow(() => read(t, today))
})

test('picks quotes out of the Sent folder', () => {
  const q = fromSentMail({
    to: '"Dana Whitlock" <dana@example.com>',
    subject: 'Your estimate for the new roof',
    body: 'Hi Dana,\n\nTear off $4,000\nTotal: $18,400\n\nDale',
    on: '2026-12-12',
    files: ['estimate-1042.pdf'],
    thread: 't1',
  })
  assert.deepEqual(q, {
    name: 'Dana Whitlock',
    email: 'dana@example.com',
    value: 18400,
    job: 'new roof',
    sentOn: '2026-12-12',
    thread: 't1',
  })
  assert.equal(
    fromSentMail({ to: 'luis@example.com', subject: 'Quote', body: 'Hi Luis,\nIt comes to $9,250.', on: today })?.name,
    'Luis',
  )
  const none = [
    { to: 'a@example.com', subject: 'Lunch', body: '$20 each', on: today },
    { to: 'a@example.com', subject: 'Re: Quote', body: '$9,000', on: today },
    { to: 'a@example.com', subject: 'Quote coming soon', body: 'I will get it to you tomorrow', on: today },
    { to: 'no-reply@example.com', subject: 'Quote', body: '$900', on: today },
  ]
  assert.deepEqual(none.map(fromSentMail), [null, null, null, null])
})

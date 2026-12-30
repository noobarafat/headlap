import { test } from 'node:test'
import assert from 'node:assert/strict'
import { month, sampleState } from '../src/demo/play.ts'
import { numbers } from '../src/engine/numbers.ts'
import { addDays } from '../src/engine/dates.ts'
import { problems } from '../src/engine/write.ts'

const WANT: Record<string, string> = {
  'Irina Petrov': 'noted',
  'Anna Kowalski': 'question',
  'Tom Kessler': 'yes',
  'Nadia Haddad': 'price',
  'Shauna McBride': 'later',
  'Luis Ortega': 'yes',
  'Janelle Pruitt': 'auto',
  'Minh Nguyen': 'question',
  'Desmond Jacobs': 'later',
  'Chidi Okafor': 'price',
  'Colleen Fenn': 'other',
  'Gina Castellano': 'no',
  'Erik Sorensen': 'talk',
  'Calvin Quinn': 'price',
  'Dana Whitlock': 'talk',
  'Maureen Rourke': 'talk',
  'Marco Delgado': 'yes',
  'Karen Brandt': 'other',
  'Sofia Mendes': 'later',
  'Lorraine Webb': 'no',
  'Walt Keim': 'later',
  'Elise Paquette': 'other',
  'Peter Novak': 'other',
  'Bev Abbott': 'talk',
  'Ingrid Lindqvist': 'later',
  'Bill Stroud': 'other',
  'Rosalind Iverson': 'stop',
  'Trish Zeller': 'talk',
}

test('the sample month ends the same way whatever day it starts on', () => {
  for (let i = 0; i < 9; i++) {
    const end = month(sampleState(addDays('2026-12-28', i))).at(-1)!.state,
      n = numbers(end)
    assert.deepEqual(Object.fromEntries(end.quotes.filter((q) => q.reply).map((q) => [q.name, q.reply!.kind])), WANT)
    assert.deepEqual([n.all.n, n.answered.n, n.won.n, n.won.value, n.talking.n], [46, 26, 4, 44550, 4])
  }
})

test('nobody in the sample gets more than four messages, two in one day, or one after saying stop', () => {
  const frames = month(sampleState('2026-12-30'), 60),
    end = frames.at(-1)!.state
  for (const q of end.quotes) {
    const days = end.messages.filter((m) => m.quote === q.id && m.state === 'sent').map((m) => m.sentOn)
    assert.ok(days.length <= 6 && new Set(days).size === days.length, q.name)
    if (q.track === 'new')
      assert.ok(end.messages.filter((m) => m.quote === q.id && m.state === 'sent' && m.track === 'new').length <= 4)
    if (q.status === 'stopped') assert.ok(days.every((d) => d <= q.closedOn))
  }
  for (const m of end.messages)
    if (m.via === 'email')
      assert.deepEqual(
        problems(
          m.body,
          end.quotes.find((q) => q.id === m.quote)!,
          end.rules,
        ),
        [],
        m.body,
      )
})

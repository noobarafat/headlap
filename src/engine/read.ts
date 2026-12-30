/** Turns whatever an owner can copy out of a spreadsheet or CRM into quotes. Works without a header row. */
import type { Day, Draft } from './types.ts'
import { MONTHS, isDay, makeDay } from './dates.ts'

export type Field =
  | 'name'
  | 'first'
  | 'last'
  | 'email'
  | 'phone'
  | 'job'
  | 'street'
  | 'value'
  | 'sentOn'
  | 'lastOn'
  | 'extra'
  | 'note'
  | 'status'
export const FIELDS: Record<Exclude<Field, 'first' | 'last' | 'status'>, string> = {
  name: 'Customer',
  value: 'Amount',
  sentOn: 'Date sent',
  email: 'Email',
  phone: 'Phone',
  job: 'Job',
  street: 'Address',
  lastOn: 'Last contact',
  extra: 'What the price includes',
  note: 'Private note',
}

const HEAD: [Field, RegExp][] = [
  ['first', /^first( ?name)?$|^given name$/],
  ['last', /^last( ?name)?$|^surname$|^family name$/],
  ['email', /e-?mail/],
  ['phone', /phone|mobile|cell|^tel/],
  ['lastOn', /last (contact|touch|follow|activity|call|reply)|followed up|^contacted/],
  ['extra', /includes?|extras?|inclusions/],
  ['note', /notes?|comments?|remarks/],
  ['status', /status|stage|outcome|result/],
  ['sentOn', /date|sent|created|quoted on|estimate on|issued/],
  ['value', /amount|total|price|value|cost|\$|quote ?(amt|total)|^quote$|^estimate$|^bid$|subtotal/],
  ['street', /address|street|site|location|property/],
  ['job', /job|work|project|title|description|service|scope|type|line item|^for$/],
  ['name', /name|customer|client|contact|homeowner|lead|^who$|company/],
]

export function cells(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const first = t.split('\n').find((l) => l.trim()) || ''
  const count = (d: string) => first.split(d).length - 1
  const sep = count('\t') ? '\t' : count(';') > count(',') ? ';' : count('|') > count(',') ? '|' : ','
  const rows: string[][] = []
  let row: string[] = [],
    cell = '',
    quoted = false
  const push = () => {
    row.push(cell.trim())
    cell = ''
  }
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (quoted) {
      if (c === '"' && t[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"' && !cell.trim()) {
      quoted = true
      cell = ''
    }
    // "$12,400" typed without quotes: a comma between digits is part of the number
    else if (
      c === sep &&
      !(sep === ',' && /\$\s?\d{1,3}(,\d{3})*$/.test(cell) && /^\d{3}(\D|$)/.test(t.slice(i + 1, i + 5)))
    )
      push()
    else if (c === '\n') {
      push()
      rows.push(row)
      row = []
    } else cell += c
  }
  push()
  rows.push(row)
  return rows.filter((r) => r.some(Boolean))
}

export function amount(s: string): number {
  const m = s.replace(/\s/g, '').match(/\(?-?[$£€]?(\d[\d,.]*)(k)?/i)
  if (!m) return 0
  let n = m[1]
  if (/,\d{2}$/.test(n) && !/\.\d/.test(n.slice(-4))) n = n.replace(/\./g, '').replace(/,(\d{2})$/, '.$1')
  const v = parseFloat(n.replace(/,/g, ''))
  return Math.round(m[2] ? v * 1000 : v) || 0
}

/** Reads the date formats people really have: 2026-12-30, 12/30/26, 30/12/2026, Dec 30, 30 Dec 2026, Excel day numbers. */
export function readDay(raw: string, today: Day, dayFirst = false): Day | '' {
  const s = raw.trim().replace(/(\d)(st|nd|rd|th)\b/gi, '$1')
  let m: RegExpMatchArray | null
  const y = +today.slice(0, 4)
  const year = (t?: string) => (!t ? 0 : t.length <= 2 ? 2000 + +t : +t)
  const past = (mo: number, d: number, yr: number): Day | '' => {
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return ''
    const x = makeDay(yr || y, mo, d)
    const fixed = !yr && x > today ? makeDay(y - 1, mo, d) : x
    return isDay(fixed) && +fixed.slice(5, 7) === mo ? fixed : ''
  }
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return past(+m[2], +m[3], +m[1])
  if (
    (m =
      s.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?(?=\D|$)/) ||
      s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})(?=\D|$)/))
  ) {
    const [a, b] = [+m[1], +m[2]],
      flip = a > 12 || (dayFirst && b <= 12)
    return flip ? past(b, a, year(m[3])) : past(a, b, year(m[3]))
  }
  const mon = (t: string) => MONTHS.findIndex((x) => x.toLowerCase().startsWith(t.toLowerCase().slice(0, 3))) + 1
  if ((m = s.match(/(?:^|\s|,)([a-z]{3,9})\.? (\d{1,2})(?!\d)(?:,? (\d{4}))?/i)) && mon(m[1]))
    return past(mon(m[1]), +m[2], year(m[3]))
  if ((m = s.match(/^(\d{1,2})[ -]([a-z]{3,9})\.?(?:[ -](\d{2,4}))?/i)) && mon(m[2]))
    return past(mon(m[2]), +m[1], year(m[3]))
  if (/^\d{5}(\.\d+)?$/.test(s) && +s > 40000 && +s < 60000) return makeDay(1899, 12, 30 + Math.floor(+s))
  return ''
}

export interface ReadRow {
  line: number
  draft: Draft
  missing: ('email' | 'value' | 'sentOn')[]
}
export interface Read {
  rows: ReadRow[]
  /** Lines left out, with the reason. */
  left: { line: number; text: string; why: string }[]
  columns: (Field | null)[]
  headers: string[]
  table: string[][]
  hasHeader: boolean
}

const looks = {
  email: (s: string) => /^\S+@\S+\.\S+$/.test(s),
  phone: (s: string) => /^[+()\d][\d\s().+-]{8,18}$/.test(s) && s.replace(/\D/g, '').length >= 10,
  money: (s: string) =>
    /^[$£€]\s?\d/.test(s) ||
    /^\d{1,3}(,\d{3})+(\.\d\d)?$/.test(s) ||
    /^\d{3,6}(\.\d\d)?$/.test(s) ||
    /^\d+(\.\d+)?k$/i.test(s),
  street: (s: string) => /^\d+\s+\S+/.test(s) && /[a-z]{3}/i.test(s) && !/^\d+\s*(ft|sq|square|k)\b/i.test(s),
}

function guess(table: string[][], today: Day): (Field | null)[] {
  const width = Math.max(...table.map((r) => r.length))
  const share = (i: number, f: (s: string) => boolean) => {
    const c = table.map((r) => r[i] || '').filter(Boolean)
    return c.length ? c.filter(f).length / c.length : 0
  }
  const out: (Field | null)[] = Array(width).fill(null),
    used = new Set<Field>()
  const take = (field: Field, f: (s: string) => boolean, min = 0.6) => {
    if (used.has(field)) return
    let best = -1,
      top = min
    for (let i = 0; i < width; i++)
      if (!out[i]) {
        const v = share(i, f)
        if (v >= top && (best < 0 || v > top)) {
          best = i
          top = v
        }
      }
    if (best >= 0) {
      out[best] = field
      used.add(field)
    }
  }
  take('email', looks.email)
  take('phone', looks.phone)
  take('sentOn', (s) => !!readDay(s, today) && !/^\d{3,6}$/.test(s))
  take('value', looks.money)
  take('street', looks.street)
  const words = (s: string) => /[a-z]{2}/i.test(s)
  take('name', words)
  take('job', words)
  take('note', words)
  return out
}

const DONE =
  /\b(won|sold|signed|approved|accepted|complete|completed|paid|invoiced|lost|declined|rejected|cancel\w*|dead|closed|archived)\b/i

export function read(text: string, today: Day, choose?: (Field | null)[]): Read {
  const all = cells(text)
  if (!all.length) return { rows: [], left: [], columns: [], headers: [], table: [], hasHeader: false }
  const head = all[0].map((h) => {
    const k = h
      .toLowerCase()
      .replace(/[_*:]+/g, ' ')
      .trim()
    return k && k.length < 40 && !looks.email(k) && !looks.money(h)
      ? HEAD.find(([, re]) => re.test(k))?.[0] || null
      : null
  })
  const hasHeader =
    all.length > 1 &&
    head.filter(Boolean).length >= Math.min(2, all[0].filter(Boolean).length) &&
    !all[0].some((c) => looks.email(c) || /^\$?\d/.test(c) || looks.phone(c))
  const table = hasHeader ? all.slice(1) : all
  const seen = new Set<Field>()
  const columns =
    choose || (hasHeader ? head.map((f) => (f && !seen.has(f) ? (seen.add(f), f) : null)) : guess(table, today))
  if (hasHeader && !choose) {
    const g = guess(table, today)
    const need: Field[] = ['name', 'value', 'sentOn', 'email', 'phone', 'job']
    if (!seen.has('first'))
      for (const f of need)
        if (!seen.has(f)) {
          const i = g.indexOf(f)
          if (i >= 0 && !columns[i] && f !== 'job') {
            columns[i] = f
            seen.add(f)
          }
        }
  }
  const at = (r: string[], f: Field) => {
    const i = columns.indexOf(f)
    return i >= 0 ? (r[i] || '').trim() : ''
  }
  const dates = table.map((r) => at(r, 'sentOn'))
  const dayFirst =
    dates.some((d) => {
      const m = d.match(/^(\d{1,2})[/.-](\d{1,2})[/.-]/)
      return !!m && +m[1] > 12
    }) &&
    !dates.some((d) => {
      const m = d.match(/^(\d{1,2})[/.-](\d{1,2})[/.-]/)
      return !!m && +m[2] > 12
    })

  const rows: ReadRow[] = [],
    left: Read['left'] = []
  table.forEach((r, i) => {
    const line = i + (hasHeader ? 2 : 1)
    const typed = at(r, 'name') || [at(r, 'first'), at(r, 'last')].filter(Boolean).join(' ')
    // "Whitlock, Dana" is how a CRM files it, not what anyone is called.
    const name = typed
      .replace(/^([\p{L}'’ .-]+),\s*([\p{L}'’ .&-]+)$/u, (all, a, b) =>
        /^(llc|inc|ltd|corp|co)\b/i.test(b) ? all : `${b} ${a}`,
      )
      .slice(0, 80)
    const text = r.filter(Boolean).join(', ').slice(0, 80)
    if (!name) return void left.push({ line, text, why: 'No customer name' })
    if (/^(sub)?total\b/i.test(name)) return void left.push({ line, text, why: 'Looks like a total' })
    if (DONE.test(at(r, 'status')))
      return void left.push({ line, text, why: `Already ${at(r, 'status').toLowerCase()}` })
    const sentOn = readDay(at(r, 'sentOn'), today, dayFirst),
      lastOn = readDay(at(r, 'lastOn'), today, dayFirst)
    const email = looks.email(at(r, 'email')) ? at(r, 'email').toLowerCase() : ''
    const value = amount(at(r, 'value'))
    const draft: Draft = {
      name,
      email,
      value,
      phone: at(r, 'phone').slice(0, 30),
      job: at(r, 'job').slice(0, 60),
      street: at(r, 'street').split(/,|\n/)[0].slice(0, 60),
      extra: at(r, 'extra').slice(0, 120),
      note: at(r, 'note').slice(0, 300),
      ...(sentOn ? { sentOn } : {}),
      ...(lastOn ? { lastOn } : {}),
    }
    rows.push({
      line,
      draft,
      missing: [
        ...(!email ? ['email' as const] : []),
        ...(!value ? ['value' as const] : []),
        ...(!sentOn ? ['sentOn' as const] : []),
      ],
    })
  })
  return { rows, left, columns, headers: hasHeader ? all[0] : [], table, hasHeader }
}

/**
 * Spots a quote in the owner's Sent folder, so nobody has to type it in.
 * It has to be called a quote (or estimate, proposal, bid) and either carry a file or name a price.
 */
export function fromSentMail(m: {
  to: string
  subject: string
  body: string
  on: Day
  files?: string[]
  thread?: string
}): Draft | null {
  const to = m.to.split(',')[0].trim()
  const at = to.match(/^"?([^"<]*?)"?\s*<([^>]+)>$/) || [null, '', to]
  const email = String(at[2]).toLowerCase().trim()
  if (!looks.email(email) || /no-?reply|noreply|support@|info@google|notifications?@/.test(email)) return null
  if (/^(re|fwd?|aw):/i.test(m.subject.trim())) return null
  const QUOTE = /\b(quote|quotation|estimate|proposal|bid)\b/i
  const files = (m.files || []).join(' ')
  if (!QUOTE.test(m.subject) && !QUOTE.test(files.replace(/[_-]/g, ' '))) return null
  const prices = [...m.body.matchAll(/\$\s?(\d{1,3}(?:,\d{3})+|\d{3,6})(?:\.\d\d)?/g)].map((x) => amount(x[0]))
  const total = m.body.match(/\btotal\b[^$\d]{0,20}\$?\s?(\d{1,3}(?:,\d{3})+|\d{3,6})/i)
  const value = total ? amount(total[1]) : prices.length ? Math.max(...prices) : 0
  if (!value && !/\.pdf\b/i.test(files)) return null
  const job = m.subject
    .replace(/\b(your|our|the|a|an)\b/gi, ' ')
    .replace(QUOTE, ' ')
    .replace(/\b(for|from|re|regarding|on|#?\d+|roofing|company|llc|inc)\b/gi, ' ')
    .replace(/[^\p{L}\d\s&/'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const hello = m.body.match(/^\s*(?:hi|hello|hey|dear)\s+([\p{L}'’.& -]{2,40}?)\s*[,!\n-]/iu)
  const name =
    String(at[1] || '').trim() ||
    (hello ? hello[1].trim() : '') ||
    email
      .split('@')[0]
      .replace(/[._\d]+/g, ' ')
      .trim()
  return {
    name,
    email,
    value,
    job: /[a-z]{3}/i.test(job) ? job.slice(0, 60) : '',
    sentOn: m.on,
    thread: m.thread || '',
  }
}

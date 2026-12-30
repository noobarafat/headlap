/** A small stand-in for Sheets, Gmail and the rest, close enough to run the real Code.js against. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import vm from 'node:vm'

const HOUR = 3_600_000
export const ME = 'dale@twoladders.example'

export function google({ replyAll = 'both' }: { replyAll?: 'both' | 'right' | 'self' } = {}) {
  const clock = { now: Date.UTC(2026, 10, 2, 12, 0) } // Monday November 2, 7:00 in New York
  class Clock extends Date {
    constructor(...a: unknown[]) {
      super(...((a.length ? a : [clock.now]) as [number]))
    }
    static now() {
      return clock.now
    }
  }
  const g = {
    clock,
    outbox: [] as any[],
    notes: [] as any[],
    fetches: [] as any[],
    quota: 100,
    failSend: 0,
    lockBusy: false,
    ai: null as null | ((prompt: string) => unknown),
    alerts: [] as string[],
    /** What the owner presses when a question comes up. */
    press: 'NO',
    formulas: [] as string[],
  }

  // ---- Sheets
  class Sheet {
    data: any[][] = []
    rows = 1000
    cols = 26
    name: string
    hidden: number[] = []
    constructor(name: string) {
      this.name = name
    }
    getName() {
      return this.name
    }
    getLastRow() {
      let n = this.data.length
      while (n && !(this.data[n - 1] || []).some((c) => c !== '' && c !== undefined)) n--
      return n
    }
    getLastColumn() {
      return Math.max(
        0,
        ...this.data.map((r) => {
          let n = r.length
          while (n && (r[n - 1] === '' || r[n - 1] === undefined)) n--
          return n
        }),
      )
    }
    getMaxRows() {
      return this.rows
    }
    getMaxColumns() {
      return this.cols
    }
    insertColumnsAfter(_: number, n: number) {
      this.cols += n
    }
    insertRowsAfter(_: number, n: number) {
      this.rows += n
    }
    setFrozenRows() {}
    setColumnWidth() {}
    hideColumns(c: number) {
      this.hidden.push(c)
    }
    setConditionalFormatRules() {}
    deleteRow(r: number) {
      this.data.splice(r - 1, 1)
      this.rows--
    }
    getRange(r: number, c: number, nr = 1, nc = 1) {
      if (r < 1 || c < 1 || nr < 1 || nc < 1 || r + nr - 1 > this.rows || c + nc - 1 > this.cols)
        throw new Error(`Range out of bounds on ${this.name}: ${r},${c},${nr},${nc}`)
      const self = this,
        chain: any = {
          getValues: () =>
            Array.from({ length: nr }, (_, i) =>
              Array.from({ length: nc }, (_, j) => self.data[r - 1 + i]?.[c - 1 + j] ?? ''),
            ),
          setValues: (v: any[][]) => {
            if (v.length !== nr || v.some((x) => x.length !== nc))
              throw new Error(`Wrong size for ${self.name}: ${v.length}x${v[0]?.length}, wanted ${nr}x${nc}`)
            v.forEach((row, i) => row.forEach((x, j) => self.put(r + i, c + j, x)))
            return chain
          },
          setValue: (x: any) => {
            self.put(r, c, x)
            return chain
          },
          clearContent: () => {
            for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) self.put(r + i, c + j, '')
            return chain
          },
        }
      for (const k of ['setNumberFormat', 'setDataValidation', 'setFontWeight', 'setBackground', 'setFontColor'])
        chain[k] = () => chain
      return chain
    }
    put(r: number, c: number, x: any) {
      if (typeof x === 'string' && x.startsWith("'")) x = x.slice(1)
      else if (typeof x === 'string' && x.startsWith('=')) g.formulas.push(x)
      while (this.data.length < r) this.data.push([])
      const row = this.data[r - 1]
      while (row.length < c) row.push('')
      row[c - 1] = x ?? ''
    }
    /** What a person sees: rows as objects by column title. */
    view() {
      const [h, ...rows] = this.data
      return rows
        .filter((r) => r.some((c) => c !== ''))
        .map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] ?? ''])))
    }
    type(row: Record<string, any>) {
      const h = this.data[0],
        at = this.getLastRow() + 1
      h.forEach((k, i) => this.put(at, i + 1, row[k] ?? ''))
      return at
    }
    set(row: number, title: string, x: any) {
      this.put(row, this.data[0].indexOf(title) + 1, x)
    }
  }
  // Like Google, which gives every new spreadsheet one blank tab.
  const sheets: Sheet[] = [new Sheet('Sheet1')]
  const book = {
    getSheets: () => [...sheets],
    deleteSheet: (s: Sheet) => {
      sheets.splice(sheets.indexOf(s), 1)
    },
    getSheetByName: (n: string) => sheets.find((s) => s.name === n) || null,
    insertSheet: (n: string) => {
      const s = new Sheet(n)
      sheets.push(s)
      return s
    },
    setActiveSheet() {},
    getSpreadsheetTimeZone: () => 'America/New_York',
    getUrl: () => 'https://docs.google.com/spreadsheets/d/x',
    toast() {},
  }
  const menu: any = { addItem: () => menu, addSeparator: () => menu, addToUi() {} }
  const rule: any = new Proxy({}, { get: (_, k) => (k === 'build' ? () => ({}) : () => rule) })
  const SpreadsheetApp = {
    getActive: () => book,
    flush() {},
    newDataValidation: () => rule,
    newConditionalFormatRule: () => rule,
    getUi: () => ({
      createMenu: () => menu,
      alert: (...a: string[]) => {
        g.alerts.push(a.join(' '))
        return g.press
      },
      ButtonSet: { OK: 1, YES_NO: 2 },
      Button: { YES: 'YES', NO: 'NO' },
      showModalDialog() {},
    }),
  }

  // ---- Gmail
  let n = 0
  const threads = new Map<string, any>()
  const bare = (s: string) => (s.match(/<([^>]+)>/)?.[1] || s).trim().toLowerCase()
  const message = (thread: any, m: any) => {
    const x = { id: `m${++n}`, at: clock.now, cc: '', bcc: '', files: [], draft: false, ...m }
    const api: any = {
      raw: x,
      getId: () => x.id,
      getFrom: () => x.from,
      getTo: () => x.to,
      getCc: () => x.cc,
      getBcc: () => x.bcc,
      getSubject: () => x.subject,
      getPlainBody: () => x.body,
      getDate: () => new Clock(x.at),
      isDraft: () => x.draft,
      getThread: () => thread,
      getAttachments: () => x.files.map((f: string) => ({ getName: () => f })),
    }
    return api
  }
  const newThread = () => {
    const t: any = {
      id: `t${++n}`,
      messages: [],
      getId: () => t.id,
      getMessages: () => t.messages.filter((m: any) => !m.raw.gone),
      createDraftReplyAll: (body: string, o: any) => {
        const last = t.messages.filter((m: any) => !m.raw.draft && !m.raw.gone).at(-1)
        const people =
          replyAll === 'self'
            ? [ME]
            : bare(last.getFrom()) === ME
              ? replyAll === 'both'
                ? [ME, last.getTo()]
                : [last.getTo()]
              : [last.getFrom()]
        return draft(t, people.join(', '), last.getSubject(), body, o)
      },
    }
    threads.set(t.id, t)
    return t
  }
  const draft = (t: any, to: string, subject: string, body: string, o: any = {}): any => {
    const m = message(t, { from: `Dale <${ME}>`, to, subject, body, html: o.htmlBody, name: o.name, draft: true })
    t.messages.push(m)
    return {
      ...draftOf(m),
      update: (to2: string, s2: string, b2: string, o2: any) => {
        Object.assign(m.raw, { to: to2, subject: s2, body: b2, html: o2?.htmlBody })
        return draftOf(m)
      },
    }
  }
  const draftOf = (m: any) => ({
    getMessage: () => m,
    deleteDraft: () => {
      m.raw.gone = true
    },
    send: () => {
      if (g.failSend > 0) {
        g.failSend--
        m.raw.gone = true
        throw new Error('Service invoked too many times')
      }
      if (g.quota <= 0) throw new Error('Limit exceeded')
      g.quota--
      m.raw.draft = false
      m.raw.at = clock.now
      g.outbox.push(m.raw)
      return m
    },
  })
  const recent = (m: any, days: number) => clock.now - m.raw.at < days * 24 * HOUR && !m.raw.gone
  const GmailApp = {
    getThreadById: (id: string) => threads.get(id) || null,
    createDraft: (to: string, s: string, b: string, o: any) => draft(newThread(), to, s, b, o),
    search: (q: string, from = 0, max = 50) => {
      const days = +(q.match(/newer_than:(\d+)d/)?.[1] || 1),
        who = q.match(/from:\(([^)]*)\)/)?.[1].split(' OR ')
      const hit = (t: any) =>
        t.messages.some(
          (m: any) =>
            recent(m, days) &&
            !m.raw.draft &&
            (who
              ? who.some((w) => bare(m.getFrom()).includes(w))
              : q.startsWith('in:sent')
                ? bare(m.getFrom()) === ME &&
                  (/quote|quotation|estimate|proposal|bid/i.test(m.getSubject()) ||
                    m.raw.files.some((f: string) => /\.pdf$/i.test(f)))
                : true),
        )
      return [...threads.values()].filter(hit).slice(from, from + max)
    },
  }

  // ---- everything else
  const store = () => {
    const p: Record<string, string> = {}
    return {
      getProperty: (k: string) => p[k] ?? null,
      setProperty: (k: string, v: string) => {
        p[k] = v
      },
      all: p,
    }
  }
  const doc = store(),
    script = store(),
    triggers: any[] = []
  const parts = (d: Date, tz: string) =>
    Object.fromEntries(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
        .formatToParts(d)
        .map((p) => [p.type, p.value]),
    )
  const trig: any = (fn: string) => {
    const t: any = {
      fn,
      getHandlerFunction: () => fn,
      timeBased: () => t,
      everyDays: () => t,
      atHour: (h: number) => {
        t.hour = h
        return t
      },
      everyMinutes: (m: number) => {
        t.minutes = m
        return t
      },
      create: () => {
        triggers.push(t)
        return t
      },
    }
    return t
  }
  const env = {
    console: { error: () => {}, warn: () => {}, log: () => {} },
    Date: Clock,
    SpreadsheetApp,
    GmailApp,
    MailApp: {
      getRemainingDailyQuota: () => g.quota,
      sendEmail: (m: any) => {
        g.quota--
        g.notes.push(m)
      },
    },
    Session: { getEffectiveUser: () => ({ getEmail: () => ME }) },
    PropertiesService: { getDocumentProperties: () => doc, getScriptProperties: () => script },
    LockService: { getDocumentLock: () => ({ tryLock: () => !g.lockBusy, releaseLock() {} }) },
    ScriptApp: {
      getProjectTriggers: () => [...triggers],
      deleteTrigger: (t: any) => {
        triggers.splice(triggers.indexOf(t), 1)
      },
      newTrigger: trig,
      getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/x/exec' }),
    },
    HtmlService: { createHtmlOutputFromFile: () => rule },
    Utilities: {
      formatDate: (d: Date, tz: string, f: string) => {
        const p = parts(d, tz)
        return f === 'HH:mm' ? `${p.hour}:${p.minute}` : `${p.year}-${p.month}-${p.day}`
      },
      parseDate: (s: string) => new Clock(`${s.slice(0, 10)}T17:00:00Z`),
    },
    UrlFetchApp: {
      fetch: (url: string, o: any) => {
        g.fetches.push({ url, body: JSON.parse(o.payload), key: o.headers['x-goog-api-key'] })
        const r = g.ai!(JSON.parse(o.payload).contents[0].parts[0].text)
        return r === null
          ? { getResponseCode: () => 500, getContentText: () => 'broken' }
          : {
              getResponseCode: () => 200,
              getContentText: () =>
                JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(r) }] } }] }),
            }
      },
    },
  }
  const ctx = vm.createContext(env),
    dir = join(import.meta.dirname, '../google')
  for (const f of ['Engine.js', 'Code.js']) vm.runInContext(readFileSync(join(dir, f), 'utf8'), ctx, { filename: f })
  const run = (fn: string, ...a: unknown[]) => {
    ;(ctx as any).__a = a
    return vm.runInContext(`${fn}(...__a)`, ctx)
  }

  return {
    ...g,
    g,
    script,
    doc,
    triggers,
    threads,
    run,
    tab: (name: string) => sheets.find((s) => s.name === name)!,
    /** Moves the clock to a New York time on a day in November or later (UTC-5). */
    at(day: string, time = '07:00') {
      clock.now = Date.parse(`${day}T${time}:00-05:00`)
    },
    api(a: object) {
      const r = JSON.parse(run('api', JSON.stringify(a)))
      if (r.error) throw new Error(r.error)
      return r
    },
    /** Somebody else's mail arriving. */
    receive(
      from: string,
      body: string,
      { thread, subject = 'Re: your quote' }: { thread?: string; subject?: string } = {},
    ) {
      clock.now += 60_000
      const t = thread ? threads.get(thread) : newThread()
      t.messages.push(message(t, { from, to: ME, subject, body }))
      return t.id as string
    },
    /** The owner writing from Gmail himself. */
    write(
      to: string,
      subject: string,
      body: string,
      { thread, files = [] as string[] }: { thread?: string; files?: string[] } = {},
    ) {
      clock.now += 60_000
      const t = thread ? threads.get(thread) : newThread()
      t.messages.push(message(t, { from: `Dale <${ME}>`, to, subject, body, files }))
      return t.id as string
    },
  }
}

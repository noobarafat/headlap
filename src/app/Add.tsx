import { useMemo, useRef, useState } from 'react'
import {
  FIELDS,
  between,
  dated,
  makeQuote,
  money,
  read,
  start,
  twin,
  type Draft,
  type Field,
  type State,
} from '../engine/index.ts'
import { Roof } from '../ui/Roof.tsx'
import { SAMPLE_RULES, YOUR_ADDRESS } from '../demo/sample.ts'
import { demoToday } from '../ui/today.ts'
import type { Store } from './store.ts'

const EXAMPLE = `Customer\tEmail\tJob\tAmount\tDate sent
Whitlock, Dana\tdana@example.com\tNew roof\t$18,400\t{26}
Luis Ortega\tluis@example.com\tMetal roof\t$26,300\t{9}
Erik Sorensen\terik@example.com\tSkylight leak\t$2,650\t{23}
Bev Abbott\t\tNew roof\t$12,300\t{44}
Marco Delgado\tmarco@example.com\tNew roof and gutters\t$21,600\t{31}
Anna Kowalski\tanna@example.com\tFlat roof over kitchen\t$7,700\t{4}
Pat Gallagher\tpat@example.com\tNew roof\t$14,950\t{61}`

export function Add({ store, state, go }: { store: Store; state: State; go: (page: string) => void }) {
  // In the demo their quotes start today, whatever day the sample company has reached.
  const today = store.live ? state.today : demoToday()
  const [text, setText] = useState(''),
    [cols, setCols] = useState<(Field | null)[] | undefined>(),
    [drag, setDrag] = useState(false),
    [bad, setBad] = useState('')
  const pick = useRef<HTMLInputElement>(null)
  // Their quotes should never go out under the sample company's name.
  const mine = state.quotes.every((q) => q.source !== 'sample') || state.rules.company !== SAMPLE_RULES.company
  const [owner, setOwner] = useState(mine && state.rules.owner !== SAMPLE_RULES.owner ? state.rules.owner : ''),
    [company, setCompany] = useState(mine ? state.rules.company : '')
  const r = useMemo(() => read(text, today, cols), [text, cols, today])
  const known = r.rows.filter((x) =>
      twin(state, {
        name: x.draft.name,
        email: x.draft.email || '',
        job: x.draft.job || '',
        value: x.draft.value || 0,
      }),
    ),
    fresh = store.live ? r.rows.filter((x) => !known.includes(x)) : r.rows
  const sample = state.quotes.some((q) => q.source === 'sample'),
    drafts: Draft[] = fresh.map((x) => x.draft)
  const view = useMemo(() => {
    const s = start(today, state.rules)
    for (const d of drafts) s.quotes.push(makeQuote(d, s, 'pasted'))
    return s
  }, [r, today, state.rules]) // eslint-disable-line react-hooks/exhaustive-deps
  const worth = view.quotes.reduce((a, q) => a + q.value, 0),
    cold = view.quotes.filter((q) => between(q.lastOn, today) >= 14),
    calls = view.quotes.filter((q) => !q.email).length,
    undated = r.rows.filter((x) => x.missing.includes('sentOn')).length
  const put = (t: string) => {
    setCols(undefined)
    setBad('')
    setText(t.slice(0, 400_000))
  }
  const file = async (f?: File) => {
    if (!f) return
    if (/\.(xlsx?|numbers|pdf|docx?)$/i.test(f.name))
      return setBad(`${f.name} cannot be read here. Open it, copy the rows and paste them below, or save it as CSV.`)
    if (f.size > 2_000_000) return setBad(`${f.name} is too big. Keep only the quotes nobody has answered.`)
    put(await f.text())
  }
  const save = () => {
    if (store.live) {
      store.run(
        { do: 'add', quotes: drafts, source: 'pasted' },
        `${drafts.length} ${drafts.length === 1 ? 'quote' : 'quotes'} added.`,
      )
    } else
      store.own(drafts, {
        owner: owner.trim(),
        company: company.trim(),
        phone: mine ? state.rules.phone : '',
        address: mine && state.rules.address !== YOUR_ADDRESS ? state.rules.address : '',
      })
    go('today')
  }
  const used = new Set(r.columns)
  return (
    <div className="page add">
      <h1>{store.live ? 'Add quotes' : 'Try it with your own quotes'}</h1>
      <p className="lead">
        Copy the rows from your spreadsheet or CRM and paste them here. A name is enough. An amount, a date and an email
        make it better.
      </p>
      <div
        className={`drop${drag ? ' on' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          const f = e.dataTransfer.files[0]
          f ? file(f) : put(e.dataTransfer.getData('text'))
        }}
      >
        <textarea
          aria-label="Your quotes"
          value={text}
          rows={text ? 6 : 9}
          spellCheck={false}
          wrap="off"
          onChange={(e) => put(e.target.value)}
          placeholder={
            'Dana Whitlock, $18,400, December 4, dana@example.com, new roof\nLuis Ortega, $26,300, December 21, luis@example.com, metal roof'
          }
        />
        <div className="under">
          <span>
            {store.live ? 'Goes into your own Google Sheet.' : 'Read in this browser and never sent anywhere.'}
          </span>
          <button className="link" onClick={() => pick.current?.click()}>
            Choose a CSV file
          </button>
          <input
            ref={pick}
            type="file"
            accept=".csv,.tsv,.txt,text/csv,text/plain"
            hidden
            onChange={(e) => {
              file(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          {text ? (
            <button className="link" onClick={() => put('')}>
              Clear
            </button>
          ) : (
            <button
              className="link"
              onClick={() =>
                put(
                  EXAMPLE.replace(/\{(\d+)\}/g, (_, n) => {
                    const d = new Date(`${today}T12:00:00`)
                    d.setDate(d.getDate() - +n)
                    return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`
                  }),
                )
              }
            >
              Use an example
            </button>
          )}
        </div>
      </div>
      {!text && !store.live && (
        <ul className="gets">
          <li>
            <h3>See which ones went cold</h3>
            <p>Every quote becomes a slate, sized by what it is worth and faded by how long it has been quiet.</p>
          </li>
          <li>
            <h3>Read what it would send</h3>
            <p>You get the message for each customer, in your name, with the reason it would go out now.</p>
          </li>
          <li>
            <h3>Keep the messages</h3>
            <p>Copy the ones you like and send them yourself. You do not need an account or an email address here.</p>
          </li>
        </ul>
      )}
      {bad && (
        <p className="warn" role="alert">
          {bad}
        </p>
      )}
      {text.trim() !== '' && !r.rows.length && (
        <p className="warn" role="alert">
          No customers found in that. Each line needs at least a name.
        </p>
      )}
      {fresh.length > 0 && (
        <>
          <h2 className="found" aria-live="polite">
            {fresh.length} {fresh.length === 1 ? 'quote' : 'quotes'}
            {worth ? ` worth ${money(worth)}` : ''}.
            {cold.length
              ? ` ${cold.length === fresh.length ? (cold.length === 1 ? 'It has' : 'All of them have') : `${cold.length} ${cold.length === 1 ? 'has' : 'have'}`} been quiet for two weeks or more.`
              : ''}
          </h2>
          <div className="mine">
            <Roof state={view} />
          </div>
          {!store.live && (
            <div className="signas">
              <label className="field">
                Your first name
                <input
                  value={owner}
                  maxLength={40}
                  autoComplete="given-name"
                  onChange={(e) => setOwner(e.target.value)}
                />
              </label>
              <label className="field">
                Your company
                <input
                  value={company}
                  maxLength={60}
                  autoComplete="organization"
                  onChange={(e) => setCompany(e.target.value)}
                />
              </label>
            </div>
          )}
          <div className="acts">
            <button className="btn go" onClick={save}>
              {store.live
                ? `Follow up on ${fresh.length === 1 ? 'it' : `these ${fresh.length}`}`
                : 'Show me what it would send'}
            </button>
            {!store.live && sample && (
              <span className="hint">Takes the place of the sample company until you start over.</span>
            )}
          </div>
          <ul className="notes">
            {calls > 0 && (
              <li>
                {calls} {calls === 1 ? 'has' : 'have'} no email and will show up as {calls === 1 ? 'a call' : 'calls'}{' '}
                to make.
              </li>
            )}
            {undated > 0 && (
              <li>
                {undated} {undated === 1 ? 'has' : 'have'} no date and will count as quoted today.
              </li>
            )}
            {store.live && known.length > 0 && <li>{known.length} already on your list, left out.</li>}
            {r.left.slice(0, 4).map((l) => (
              <li key={l.line}>
                Line {l.line} left out. {l.why}
                {l.text ? `: ${l.text}` : ''}.
              </li>
            ))}
            {r.left.length > 4 && <li>{r.left.length - 4} more lines left out.</li>}
          </ul>
          <h3>Check the columns</h3>
          <div className="scroll">
            <table className="check">
              <thead>
                <tr>
                  {r.columns.map((c, i) => (
                    <th key={i} scope="col">
                      <select
                        aria-label={`Column ${i + 1}${r.headers[i] ? `, ${r.headers[i]}` : ''}`}
                        value={c && c in FIELDS ? c : c || ''}
                        onChange={(e) => {
                          const n = [...r.columns]
                          const v = (e.target.value || null) as Field | null
                          if (v)
                            n.forEach((x, j) => {
                              if (x === v) n[j] = null
                            })
                          n[i] = v
                          setCols(n)
                        }}
                      >
                        <option value="">Leave out</option>
                        {c && !(c in FIELDS) && (
                          <option value={c}>
                            {c === 'first' ? 'First name' : c === 'last' ? 'Last name' : 'Status'}
                          </option>
                        )}
                        {Object.entries(FIELDS).map(([k, l]) => (
                          <option key={k} value={k} disabled={used.has(k as Field) && k !== c}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {r.table.slice(0, 5).map((row, i) => (
                  <tr key={i}>
                    {r.columns.map((c, j) => (
                      <td key={j} className={c ? '' : 'off'}>
                        {row[j]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {r.table.length > 5 && (
            <p className="hint">
              The first five of {r.table.length} lines.{' '}
              {view.quotes[0] && r.columns.includes('sentOn')
                ? `The first quote reads as ${dated(view.quotes[0].sentOn)}.`
                : ''}
            </p>
          )}
        </>
      )}
    </div>
  )
}

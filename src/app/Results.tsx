import type { CSSProperties } from 'react'
import { money, numbers, weekly, type State } from '../engine/index.ts'
import { Icon } from '../ui/bits.tsx'
import type { Store } from './store.ts'

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function Results({ store, state }: { store: Store; state: State }) {
  const n = numbers(state),
    w = weekly(state),
    total = n.byStep.reduce((a, b) => a + b, 0),
    later = total - n.byStep[0]
  const rows: [string, { n: number; value: number }, string][] = [
    ['Signed', n.won, 'won'],
    ['Waiting for you', n.talking, 'needs'],
    ['Coming back later', n.later, 'done'],
    ['Went with someone else', n.elsewhere, 'done'],
    ['Not doing it, or price', n.no, 'done'],
    ['Asked you to stop', n.stopped, 'done'],
    ['Still being followed up', n.open, '1'],
    ['Never answered', n.quiet, '3'],
  ]
  const top = Math.max(1, ...rows.map((r) => r[1].n)),
    best = Math.max(1, ...n.byStep)
  if (!n.sent && !n.answered.n)
    return (
      <div className="page">
        <h1>No results yet</h1>
        <p className="lead">
          They start with the first message that goes out.
          {store.live
            ? ''
            : ' Play the month to see what this page looks like when the sample company has been at it for thirty days.'}
        </p>
        <div className="acts">
          {store.live ? (
            <a className="btn go" href="#today">
              Go to today
            </a>
          ) : (
            <button className="btn go" onClick={store.play}>
              {store.playing ? Icon.pause : Icon.play}
              {store.playing ? 'Pause' : 'Play the month'}
            </button>
          )}
        </div>
      </div>
    )
  return (
    <div className="page results">
      <h1>
        {n.answered.n} of {plural(n.all.n, 'quote')} got an answer
        {n.won.n ? `, and ${n.won.n} signed for ${money(n.won.value)}` : ''}
      </h1>
      <p className="lead">
        {plural(n.sent, 'message')} went out. Reading and approving them took about{' '}
        {plural(Math.max(1, n.minutes), 'minute')}.
      </p>
      <div className="two">
        <section>
          <h2>Where every quote stands</h2>
          <table className="bars">
            <thead className="sr">
              <tr>
                <th>Outcome</th>
                <th>Quotes</th>
                <th>Worth</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, v, k]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td className="bar">
                    <i data-look={k} style={{ width: `${(v.n / top) * 100}%`, minWidth: v.n ? 3 : 0 }} />
                    <b className="num">{v.n}</b>
                  </td>
                  <td className="num r">{v.n ? money(v.value) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section>
          <h2>Which message got the answer</h2>
          <div className="cols" role="img" aria-label={n.byStep.map((v, i) => `Message ${i + 1}: ${v}`).join(', ')}>
            {n.byStep.map((v, i) => (
              <div key={i}>
                <p>
                  <b className="num">{v}</b>
                  <i style={{ '--v': v / best } as CSSProperties} />
                </p>
                <span>{['First', 'Second', 'Third', 'Fourth'][i]}</span>
              </div>
            ))}
          </div>
          {total > 0 && (
            <p>
              {later
                ? `${plural(later, 'answer')} came after the first message. Anyone who follows up once would have missed ${later === 1 ? 'it' : 'them'}.`
                : 'So far every answer came from the first message.'}
            </p>
          )}
        </section>
      </div>
      <section className="monday">
        <h2>What lands in your inbox on Monday</h2>
        <article>
          <h3>{w.subject}</h3>
          {w.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
          {w.list.length > 0 && (
            <>
              <p>
                <b>Waiting for you</b>
              </p>
              <ul>
                {w.list.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </>
          )}
        </article>
      </section>
    </div>
  )
}

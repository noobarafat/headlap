import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { between, long, pending, soon, standing, theJob, type Day, type Quote, type State } from '../engine/index.ts'

export type Look = '0' | '1' | '2' | '3' | '4' | '5' | 'needs' | 'won' | 'done'

/** How a quote looks on the roof: what the homeowner said, or how long it has been quiet. */
export function look(q: Quote, s: State): Look {
  if (q.status === 'answered') return 'needs'
  if (q.status === 'won') return 'won'
  if (q.status === 'lost' || q.status === 'stopped' || q.status === 'later') return 'done'
  if (pending(s, q.id)?.state === 'approved') return '0'
  const d = between(q.lastOn, s.today)
  return d < 3 ? '0' : d < 7 ? '1' : d < 14 ? '2' : d < 21 ? '3' : d < 35 ? '4' : '5'
}

export const kilo = (n: number) => (n >= 1000 ? `$${(Math.round(n / 100) / 10).toString()}k` : `$${n}`)
const surname = (n: string) => (n.includes(',') ? n.split(',')[0] : n.split(' ').at(-1) || n).trim()

function under(q: Quote, s: State): string {
  if (q.status === 'answered' && q.reply)
    return (
      {
        yes: 'Says yes',
        talk: 'Wants to talk',
        price: 'Talking price',
        question: 'Has a question',
        unsure: 'Wrote back',
      }[q.reply.kind as string] || 'Wrote back'
    )
  if (q.status === 'won') return 'Signed'
  if (q.status === 'later') return `Back ${soon(q.backOn as Day, s.today)}`
  if (q.status === 'lost') return q.why === 'Went with someone else' ? 'Went elsewhere' : q.why || 'Closed'
  if (q.status === 'stopped') return 'Asked to stop'
  if (q.status === 'quiet') return 'No answer'
  return surname(q.name)
}

/** Splits the quotes into rows of nearly equal worth, so a dollar is as wide on one row as on the next. */
export function courses<T extends { value: number }>(items: T[], rows: number): T[][] {
  const n = items.length,
    k = Math.max(1, Math.min(rows, n))
  if (k === 1 || !n) return n ? [items] : []
  const v = items.map((x) => Math.max(x.value, 1)),
    pre = [0]
  v.forEach((x) => pre.push(pre[pre.length - 1] + x))
  const goal = pre[n] / k,
    cost = Array.from({ length: k + 1 }, () => Array(n + 1).fill(Infinity)),
    cut = Array.from({ length: k + 1 }, () => Array(n + 1).fill(0))
  cost[0][0] = 0
  for (let r = 1; r <= k; r++)
    for (let j = r; j <= n; j++)
      for (let i = r - 1; i < j; i++) {
        const c = cost[r - 1][i] + (pre[j] - pre[i] - goal) ** 2
        if (c < cost[r][j]) {
          cost[r][j] = c
          cut[r][j] = i
        }
      }
  const out: T[][] = []
  for (let r = k, j = n; r > 0; r--) {
    out.unshift(items.slice(cut[r][j], j))
    j = cut[r][j]
  }
  return out
}

/** Small, fixed irregularities per quote: a chipped edge, a patch of grain and which way it slips. */
function shape(id: string) {
  let h = 7
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 2147483647
  const r = () => (h = (h * 16807) % 2147483647) / 2147483647
  r()
  r()
  const edge = [100, 83, 66, 48, 31, 15, 0].map(
    (x, i) => `${x}% calc(100% - ${(r() * (i === 0 || i === 6 ? 4.5 : 2.6)).toFixed(1)}px)`,
  )
  return {
    cut: `polygon(0 0, 100% 0, ${edge.join(', ')})`,
    at: `${-Math.round(r() * 460)}px ${-Math.round(r() * 230)}px`,
    tilt: (r() - 0.5) * 2,
    drop: r(),
  }
}

const Slate = memo(function Slate({
  q,
  name,
  text,
  state,
  small,
  picked,
  stop,
  onPick,
  onOver,
}: {
  q: Quote
  name: string
  text: string
  state: Look
  small: boolean
  picked: boolean
  stop: boolean
  onPick?: (id: string) => void
  onOver: (id: string | null, el: HTMLElement | null) => void
}) {
  const f = useMemo(() => shape(q.id + q.name), [q.id, q.name])
  // Past the third week a slate starts to work loose. By the fifth it has slipped further than the overlap, and daylight shows.
  const k = small ? 0.45 : 1
  const slip =
    q.status === 'quiet' || (state !== '4' && state !== '5')
      ? undefined
      : state === '4'
        ? f.drop > 0.45
          ? `translateY(${(f.drop * 6 * k).toFixed(1)}px)`
          : undefined
        : `translateY(${((10 + f.drop * 11) * k).toFixed(1)}px) rotate(${(Math.sign(f.tilt || 1) * (0.5 + Math.abs(f.tilt) * 1.7) * (q.value > 20000 ? 0.5 : 1)).toFixed(2)}deg)`
  return (
    <button
      type="button"
      className="slate"
      tabIndex={stop ? 0 : -1}
      data-look={state}
      aria-pressed={onPick ? picked : undefined}
      aria-label={name}
      data-id={q.id}
      style={{ '--v': Math.max(q.value, 1), '--cut': f.cut, '--at': f.at, '--slip': slip } as React.CSSProperties}
      onClick={(e) => (onPick ? onPick(q.id) : onOver(q.id, e.currentTarget))}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onOver(q.id, e.currentTarget)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && onOver(null, null)}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && onOver(q.id, e.currentTarget)}
      onBlur={() => onOver(null, null)}
    >
      <span className="face" />
      <span className="in" aria-hidden="true">
        <b>{kilo(q.value)}</b> <span>{text}</span>
      </span>
    </button>
  )
})

export function Roof({
  state,
  quotes,
  picked,
  onPick,
  small = false,
  rows,
  children,
}: {
  state: State
  quotes?: Quote[]
  picked?: string
  onPick?: (id: string) => void
  small?: boolean
  rows?: number
  children?: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(() => (typeof innerWidth === 'number' ? innerWidth : 1200))
  const [tip, setTip] = useState<{ id: string; x: number; y: number } | null>(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  const list = quotes || state.quotes
  // The order never changes while time passes, so a slate stays where you last saw it.
  const order = list.map((q) => q.id + q.value).join()
  const grid = useMemo(() => {
    const sorted = [...list].sort((a, b) => (a.sentOn < b.sentOn ? 1 : a.sentOn > b.sentOn ? -1 : 0))
    const want = small ? (w < 640 ? 34 : 62) : w < 640 ? 82 : w < 1100 ? 118 : 156
    return courses(
      sorted,
      rows ??
        Math.max(
          sorted.length > 5 ? 2 : 1,
          Math.min(small ? 3 : w < 640 ? 12 : 8, Math.round((sorted.length * want) / w)),
        ),
    ).map((r) => r.map((q) => q.id))
  }, [order, w, rows, small])
  const by = new Map(list.map((q) => [q.id, q]))
  // One stop for the Tab key, arrows from slate to slate. Forty-six stops would be a wall.
  const [stop, setStop] = useState('')
  const first = by.has(stop) ? stop : grid[0]?.[0]
  const walk = (e: React.KeyboardEvent) => {
    const here = (e.target as HTMLElement).closest('.slate'),
      row = here?.parentElement
    if (!here || !row) return
    const go = (el?: Element | null) => {
      if (el instanceof HTMLElement && el.classList.contains('slate')) {
        e.preventDefault()
        e.stopPropagation()
        setStop(el.dataset.id || '')
        el.focus()
      }
    }
    const near = (r?: Element | null) => {
      const x = here.getBoundingClientRect(),
        m = x.left + x.width / 2
      return r?.classList.contains('course') ? [...r.children].find((c) => c.getBoundingClientRect().right >= m) : null
    }
    if (e.key === 'ArrowRight') go(here.nextElementSibling || row.nextElementSibling?.firstElementChild)
    else if (e.key === 'ArrowLeft') go(here.previousElementSibling || row.previousElementSibling?.lastElementChild)
    else if (e.key === 'ArrowDown') go(near(row.nextElementSibling))
    else if (e.key === 'ArrowUp') go(near(row.previousElementSibling))
    else if (e.key === 'Escape') setTip(null)
  }
  // Tapping anywhere else puts the note away. Phones do not send a blur for that.
  useEffect(() => {
    if (!tip) return
    const f = (e: Event) => {
      if (!(e.target as HTMLElement).closest?.('.slate')) setTip(null)
    }
    document.addEventListener('pointerdown', f)
    return () => document.removeEventListener('pointerdown', f)
  }, [tip])
  const over = useRef((id: string | null, el: HTMLElement | null) => {
    if (!id || !el || !box.current) return setTip(null)
    const a = el.getBoundingClientRect(),
      b = box.current.getBoundingClientRect(),
      x = a.left - b.left + a.width / 2 - 132
    setTip({ id, x: Math.max(8, Math.min(b.width - 272, x)), y: a.bottom - b.top + 6 })
  }).current
  const t = tip && by.get(tip.id)
  return (
    <div
      className={`roof${small ? ' small' : ''}`}
      ref={box}
      onKeyDown={walk}
      role="group"
      aria-label={`${list.length} quotes as slates. Use the arrow keys to move between them.`}
    >
      {children || <div className="ridge" />}
      {grid.map((row, i) => (
        <div className="course" key={i} style={{ zIndex: 50 - i }}>
          {row.map((id) => {
            const q = by.get(id)
            return (
              q && (
                <Slate
                  key={id}
                  q={q}
                  small={small}
                  stop={id === first}
                  picked={picked === id}
                  state={look(q, state)}
                  text={under(q, state)}
                  name={`${kilo(q.value)} ${under(q, state)}. ${q.name}, ${theJob(q.job).replace(/^the /, '')}. ${standing(q, state)}.`}
                  onPick={onPick}
                  onOver={over}
                />
              )
            )
          })}
        </div>
      ))}
      {t && tip && (
        <div className="tip" style={{ left: tip.x, top: tip.y }} role="status">
          <b>
            <span>{t.name}</span>
            <span className="num">${t.value.toLocaleString('en-US')}</span>
          </b>
          <p>
            {cap(theJob(t.job).replace(/^the /, ''))}, quoted {long(t.sentOn)}
          </p>
          {t.reply && t.reply.kind !== 'auto' ? (
            <p className="say">“{t.reply.text.length > 110 ? `${t.reply.text.slice(0, 108)}…` : t.reply.text}”</p>
          ) : (
            <p className="say">
              {t.status === 'open' && t.sent === 0
                ? between(t.lastOn, state.today) < 2
                  ? 'Just quoted.'
                  : `Nobody has been in touch for ${between(t.lastOn, state.today)} days.`
                : `${standing(t, state)}.`}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

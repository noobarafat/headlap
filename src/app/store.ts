import { useCallback, useEffect, useRef, useState } from 'react'
import { act, plan, start, tidyRules, type Action, type Draft, type Rules, type State } from '../engine/index.ts'
import { autoDay, nextDay, sampleState, sendApproved } from '../demo/play.ts'
import { ending, tell, type Line } from '../demo/story.ts'
import { demoToday, localToday } from '../ui/today.ts'

export interface Info {
  live: boolean
  test: boolean
  testTo: string
  from: string
  sheet: string
  ai: boolean
  pickUp: boolean
  left: number
}
export interface Toast {
  id: number
  text: string
  undo?: () => void
  bad?: boolean
}

interface Runner {
  withSuccessHandler(f: (r: string) => void): Runner
  withFailureHandler(f: (e: Error) => void): Runner
  api(json: string): void
}
declare global {
  interface Window {
    google?: { script?: { run?: Runner } }
    /** Whose Sheet this is. Written into the page by Code.js. */
    headlapAccount?: string
  }
}
const runner = () => (typeof window === 'object' ? window.google?.script?.run : undefined)
export const isLive = () => !!runner()

/** Talks to the installed system. It answers with the whole state, so the screen is never out of step for long. */
const call = (body: object) =>
  new Promise<{ state: State; info: Info }>((ok, no) => {
    runner()!
      .withSuccessHandler((r) => {
        const x = JSON.parse(r)
        x.error ? no(new Error(x.error)) : ok(x)
      })
      .withFailureHandler(no)
      .api(JSON.stringify(body))
  })

/** What Google says when the browser is signed in to several accounts and this Sheet is not the first one's. */
export const manyAccounts = (text: string) => /PERMISSION_DENIED|reading from storage/i.test(text)

const KEY = 'headlap-demo-2'
const DEMO: Info = { live: false, test: false, testTo: '', from: '', sheet: '', ai: false, pickUp: true, left: 100 }
function saved(): State | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null') as State | null
    return s?.v === 1 && s.quotes?.length && s.today >= localToday() ? { ...s, rules: tidyRules(s.rules) } : null
  } catch {
    return null
  }
}
const keep = (s: State | null) => {
  try {
    s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY)
  } catch {
    /* private window: the demo simply starts fresh next time */
  }
}

export function useStore(guest: Partial<Rules>) {
  const live = isLive()
  const fresh = useCallback(() => plan(sampleState(demoToday(), guest)), [guest])
  const [state, setState] = useState<State | null>(() => (live ? null : (guest.company ? null : saved()) || fresh()))
  const [info, setInfo] = useState<Info>(DEMO),
    [toast, setToast] = useState<Toast | null>(null),
    [playing, setPlaying] = useState(false),
    [story, setStory] = useState<Line | null>(null),
    [failed, setFailed] = useState('')
  const now = useRef(state)
  now.current = state
  const timer = useRef(0),
    sending = useRef(0),
    busy = useRef(0)

  const say = useCallback((text: string, undo?: () => void, bad?: boolean) => {
    clearTimeout(timer.current)
    const id = Date.now() + Math.random()
    setToast({ id, text, undo, bad })
    timer.current = window.setTimeout(() => setToast((t) => (t?.id === id ? null : t)), bad ? 9000 : 6000)
  }, [])
  const put = useCallback(
    (s: State) => {
      now.current = s
      setState(s)
      if (!live) keep(s)
    },
    [live],
  )

  const load = useCallback(async () => {
    if (busy.current) return
    try {
      const r = await call({ do: 'load' })
      if (!busy.current) {
        now.current = r.state
        setState(r.state)
        setInfo(r.info)
        setFailed('')
      }
    } catch (e) {
      if (!now.current) setFailed(String((e as Error).message || e))
    }
  }, [])
  useEffect(() => {
    if (!live) return
    load()
    const id = setInterval(() => document.visibilityState === 'visible' && load(), 60_000),
      f = () => load()
    window.addEventListener('focus', f)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', f)
    }
  }, [live, load])

  const push = useCallback(
    async (a: Action | { do: string; [k: string]: unknown }, back: State) => {
      busy.current++
      try {
        const r = await call(a)
        busy.current--
        if (!busy.current) {
          now.current = r.state
          setState(r.state)
          setInfo(r.info)
        }
      } catch (e) {
        busy.current--
        now.current = back
        setState(back)
        say(`That was not saved. ${(e as Error).message || 'Check your connection and try again.'}`, undefined, true)
      }
    },
    [say],
  )

  /** Does something, says so and offers to take it back. */
  const run = useCallback(
    (a: Action, text?: string) => {
      const before = now.current
      if (!before) return
      const after = act(before, a)
      if (after === before) return
      put(after)
      if (live) push(a, before)
      else if (a.do === 'approve' || a.do === 'approveAll') {
        clearTimeout(sending.current)
        sending.current = window.setTimeout(() => now.current && put(sendApproved(now.current)), 6200)
      }
      if (!text) return
      const ids = new Set(
        before.quotes
          .filter((q) => {
            const x = after.quotes.find((y) => y.id === q.id)
            return !x || JSON.stringify(x) !== JSON.stringify(q)
          })
          .map((q) => q.id),
      )
      for (const m of after.messages) {
        const o = before.messages.find((y) => y.id === m.id)
        if (o && JSON.stringify(o) !== JSON.stringify(m)) ids.add(m.quote)
      }
      const back: Action =
        a.do === 'rules'
          ? { do: 'rules', rules: before.rules }
          : a.do === 'add'
            ? {
                do: 'remove',
                quotes: after.quotes.filter((q) => !before.quotes.some((x) => x.id === q.id)).map((q) => q.id),
              }
            : {
                do: 'restore',
                quotes: before.quotes.filter((q) => ids.has(q.id)),
                messages: before.messages.filter((m) => ids.has(m.quote)),
              }
      say(
        text,
        a.do === 'remove' || a.do === 'hear'
          ? undefined
          : () => {
              const s = now.current!
              put(act(s, back))
              setToast(null)
              if (live) push(back, s)
            },
      )
    },
    [live, push, put, say],
  )

  // The rest only exists in the demo, where time is ours to move.
  const tomorrow = useCallback(() => {
    const s = now.current
    if (!s) return
    const n = nextDay(s)
    setStory(tell(s, n))
    put(n)
    setToast(null)
  }, [put])
  const steps = useRef(0)
  const play = useCallback(() => {
    steps.current = 0
    setToast(null)
    setPlaying((p) => !p)
  }, [])
  useEffect(() => {
    if (!playing) return
    const s = now.current
    if (!s) return
    if (steps.current >= 30) {
      setPlaying(false)
      setStory(ending(s))
      return
    }
    const n = autoDay(s),
      l = tell(s, n)
    const id = window.setTimeout(
      () => {
        steps.current++
        setStory(l)
        put(n)
      },
      steps.current ? (story?.big ? 1250 : 420) : 60,
    )
    return () => clearTimeout(id)
  }, [playing, state, put]) // eslint-disable-line react-hooks/exhaustive-deps
  const reset = useCallback(() => {
    keep(null)
    setPlaying(false)
    setStory(null)
    setToast(null)
    const s = fresh()
    now.current = s
    setState(s)
  }, [fresh])
  const own = useCallback(
    (quotes: Draft[], from: Partial<Rules>) => {
      // Everything at once, so they can read the message for every quote they pasted.
      const s = plan(
        act(start(demoToday(), { ...now.current!.rules, ...from, perDay: 60 }), {
          do: 'add',
          quotes,
          source: 'pasted',
        }),
      )
      setStory(null)
      put(s)
      return s
    },
    [put],
  )
  const system = useCallback(
    async (a: { do: string; [k: string]: unknown }, text: string) => {
      const s = now.current!
      await push(a, s)
      say(text)
    },
    [push, say],
  )

  return {
    state,
    info,
    toast,
    playing,
    story,
    failed,
    live,
    run,
    say,
    tomorrow,
    play,
    reset,
    own,
    system,
    load,
    hush: () => setToast(null),
  }
}
export type Store = ReturnType<typeof useStore>

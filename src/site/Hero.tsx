import { useEffect, useMemo, useRef, useState } from 'react'
import { money, numbers, type Rules } from '../engine/index.ts'
import { month, sampleState } from '../demo/play.ts'
import { ending, opening, tell } from '../demo/story.ts'
import { Roof } from '../ui/Roof.tsx'
import { Icon, Mark, keepGuest, useStill } from '../ui/bits.tsx'
import { demoToday } from '../ui/today.ts'

const LAST = 30

export function Hero({ rules, guest }: { rules: Partial<Rules>; guest: string }) {
  const frames = useMemo(() => month(sampleState(demoToday(), rules), LAST), [rules])
  const lines = useMemo(
    () =>
      frames.map(({ state }, i) =>
        !i ? opening(state) : i === LAST ? ending(state) : tell(frames[i - 1].state, state),
      ),
    [frames],
  )
  const [day, setDay] = useState(0)
  const [play, setPlay] = useState(false)
  const touched = useRef(false),
    top = useRef<HTMLDivElement>(null),
    still = useStill()
  const { state } = frames[day],
    n = numbers(state)

  // It starts by itself once, after there has been time to read what the slates are.
  useEffect(() => {
    if (still) return
    const id = setTimeout(() => {
      if (
        !touched.current &&
        document.visibilityState === 'visible' &&
        (top.current?.getBoundingClientRect().bottom || 0) > 120
      )
        setPlay(true)
    }, 5200)
    return () => clearTimeout(id)
  }, [still])
  useEffect(() => {
    if (!play) return
    if (day >= LAST) return setPlay(false)
    const l = lines[day],
      id = setTimeout(() => setDay(day + 1), day === 0 ? 300 : l.big ? 950 + l.text.length * 11 : 380)
    return () => clearTimeout(id)
  }, [play, day, lines])
  const toggle = () => {
    touched.current = true
    if (!play && day >= LAST) setDay(0)
    setPlay(!play)
  }
  const l = lines[day]

  return (
    <div className="hero" ref={top}>
      <header>
        <a className="brand" href="#top" aria-label="Headlap, top of page">
          <Mark />
          <span className="wide">Headlap</span>
        </a>
        {guest && <p className="for">Made for {guest}</p>}
        <a className="btn plain" href={`app.html${keepGuest()}`}>
          Open the demo
        </a>
      </header>
      <div className="pitch" id="top">
        <h1>
          <span>You climbed up, measured it, </span>
          <span>priced it. Then it went quiet.</span>
        </h1>
        <div>
          <p>
            Headlap follows up on every roofing quote you send, from your own email, until the homeowner says yes, no or
            not yet. You approve each message with one tap.
          </p>
          <a className="btn" href={`app.html${keepGuest()}#add`}>
            Try it with your own quotes
          </a>
        </div>
      </div>
      <div className="show">
        <button className="btn go" onClick={toggle}>
          {play ? Icon.pause : Icon.play}
          {play ? 'Pause' : day >= LAST ? 'Play again' : day ? 'Carry on' : 'Play the next 30 days'}
        </button>
        <p className="line" aria-live={play ? 'off' : 'polite'}>
          {l.when && <b>{l.when} </b>}
          {l.text}
        </p>
        <dl>
          <div>
            <dt>answered</dt>
            <dd className="wide num">
              {n.answered.n}
              <small> of {n.all.n}</small>
            </dd>
          </div>
          <div>
            <dt>signed</dt>
            <dd className="wide num">{money(n.won.value)}</dd>
          </div>
        </dl>
      </div>
      <Roof state={state}>
        <div className="ridge walk">
          <input
            type="range"
            min={0}
            max={LAST}
            value={day}
            aria-label="Day"
            aria-valuetext={`Day ${day}. ${l.text}`}
            onChange={(e) => {
              touched.current = true
              setPlay(false)
              setDay(+e.target.value)
            }}
          />
          <span
            className="stop num"
            style={{ left: `calc(var(--in) + (100% - 2 * var(--in)) * ${day / LAST})` }}
            aria-hidden="true"
          >
            Day {day}
          </span>
        </div>
      </Roof>
      <ul className="key" aria-label="What the colours mean">
        <li>
          <i className="k s0" />
          <i className="k s3" />
          <i className="k s5" />
          In touch lately, to nobody for over a month
        </li>
        <li>
          <i className="k needs" />
          Waiting for you
        </li>
        <li>
          <i className="k won" />
          Signed
        </li>
        <li>
          <i className="k done" />
          Answered
        </li>
        <li className="note">
          A wider slate is a bigger job. {guest ? 'The customers are' : 'The company and its customers are'} invented.
        </li>
      </ul>
    </div>
  )
}

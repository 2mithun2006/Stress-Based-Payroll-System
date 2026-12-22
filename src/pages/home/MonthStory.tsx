import { useEffect, useRef, useState } from 'react'
import { LoadDisc } from '../../components/LoadDisc'
import { DEFAULT_POLICY } from '../../engine/payroll'
import { allowanceRate, stressScore, type Score } from '../../engine/score'
import { money, percentOf } from '../../lib/money'
import { prefersStill } from '../../lib/motion'
import { useWidth } from '../../lib/useSize'
import s from './MonthStory.module.css'

/** One support lead's month, day by day. The relief plan starts on the 18th. */
const OVERTIME = [
  1, 1.5, 0, 2, 0, 0, 2, 2.5, 2, 3, 2.5, 4, 0, 3, 2.5, 2, 3, 1, 0, 0, 1, 0, 0.5, 0, 0, 0, 0, 0, 1, 0, 0,
]
const NIGHTS = [3, 8, 10, 15, 17]
const CHECKINS: Record<number, number> = { 4: 3, 11: 4, 18: 5, 25: 3 }
const WORKLOAD_BY_WEEK = [112, 126, 138, 118, 108]
const DAYS = OVERTIME.length
const BASE_PAY = 72_000_00

/** The score as it stood at the end of a day, from everything entered so far. */
function scoreOn(day: number): Score {
  const checkins = Object.entries(CHECKINS).filter(([on]) => Number(on) <= day)
  const weeks = WORKLOAD_BY_WEEK.slice(0, Math.ceil((day + 1) / 7))
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length
  return stressScore(
    {
      overtime: OVERTIME.slice(0, day).reduce((a, b) => a + b, 0),
      nights: NIGHTS.filter((night) => night <= day).length,
      workload: mean(weeks),
      checkin: checkins.length ? mean(checkins.map(([, value]) => value)) : null,
    },
    DEFAULT_POLICY,
  )
}

const { threshold } = DEFAULT_POLICY
const scores: Score[] = [{ score: 0, parts: [] }, ...OVERTIME.map((_, i) => scoreOn(i + 1))]
const crossing = scores.findIndex(({ score }) => score > threshold)
const last = scores[DAYS].score
const rate = allowanceRate(last, DEFAULT_POLICY)

const STEPS = [
  { day: 0, title: 'Every month starts at zero', text: 'Nothing carries over from the last one.' },
  {
    day: 3,
    title: 'Hours, nights and check-ins add up',
    text: 'Each one counts as soon as it is entered, so the score is never a month behind.',
  },
  {
    day: crossing,
    title: `On day ${crossing} the score passes ${threshold}`,
    text: 'HR sees it that day, not on payday, and starts a relief plan.',
  },
  {
    day: 18,
    title: 'Overtime is capped and two nights move',
    text: 'From here the line goes flat. The allowance pays for the load, and the plan takes it away.',
  },
  {
    day: DAYS,
    title: `The month closes at ${last}`,
    text: `That adds ${rate}% of base pay: ${money(percentOf(BASE_PAY, rate), 'INR')} on a salary of ${money(BASE_PAY, 'INR')}.`,
  },
]

export function MonthStory() {
  const section = useRef<HTMLElement>(null)
  const [still] = useState(prefersStill)
  const [day, setDay] = useState(still ? DAYS : 0)

  useEffect(() => {
    if (still) return
    let frame = 0
    const measure = () => {
      frame = 0
      const bounds = section.current!.getBoundingClientRect()
      const along = -bounds.top / (bounds.height - window.innerHeight)
      // The last stretch of scrolling holds on the finished month.
      setDay(Math.min(1, Math.max(0, along / 0.92)) * DAYS)
    }
    const onScroll = () => {
      frame ||= requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [still])

  const step = STEPS.findLastIndex((entry) => entry.day <= day + 0.01)

  return (
    <section ref={section} className={s.section} data-still={still} aria-labelledby="month-title">
      <div className={s.pane}>
        <div className={s.words}>
          <h2 id="month-title">One month, as it happens</h2>
          <ol>
            {STEPS.map((entry, i) => (
              <li key={entry.title} data-now={still || i === step}>
                <h3>{entry.title}</h3>
                <p>{entry.text}</p>
              </li>
            ))}
          </ol>
        </div>
        <Chart day={day} />
      </div>
    </section>
  )
}

function Chart({ day }: { day: number }) {
  const box = useRef<HTMLDivElement>(null)
  const width = useWidth(box)
  const narrow = width < 560
  const screen = document.documentElement.clientHeight
  const height = narrow
    ? Math.min(440, Math.max(340, screen - 330))
    : Math.min(520, Math.max(330, width * 0.62))
  const left = narrow ? 24 : 104
  const right = width - (narrow ? 24 : 40)
  const plotTop = 30
  // Labels sit beside their row, or above it where there is no room beside.
  const rows = narrow
    ? { plot: 205, bars: 108, nights: 62, checkins: 12, above: { bars: 54, nights: 18, checkins: 22 } }
    : { plot: 166, bars: 72, nights: 47, checkins: 16, above: { bars: 0, nights: -5, checkins: 0 } }
  const plotBottom = height - rows.plot
  const barBase = height - rows.bars
  const x = (d: number) => left + (d / DAYS) * (right - left)
  const y = (score: number) => plotBottom - (score / 80) * (plotBottom - plotTop)

  const whole = Math.floor(day)
  const between = day - whole
  const from = scores[whole]
  const to = scores[Math.min(DAYS, whole + 1)]
  const scoreNow = from.score + (to.score - from.score) * between
  const points = scores.map(({ score }, d) => `${x(d).toFixed(1)} ${y(score).toFixed(1)}`)
  const line = `M${points.join('L')}`
  const area = `M${x(0)} ${plotBottom}L${points.join('L')}L${x(DAYS)} ${plotBottom}Z`
  const discSize = narrow ? 48 : 76
  const column = (right - left) / DAYS

  return (
    <div className={s.chart} ref={box} style={{ height }}>
      {width > 0 && (
        <>
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={`Stress score by day. It passes ${threshold} on day ${crossing} and ends the month at ${last}.`}
          >
            <defs>
              <clipPath id="month-so-far">
                <rect x="0" y="0" width={x(day)} height={height} />
              </clipPath>
              <clipPath id="month-paid">
                <rect x="0" y="0" width={x(day)} height={y(threshold)} />
              </clipPath>
              <linearGradient id="month-load" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={y(threshold)} y2={y(80)}>
                <stop offset="0" stopColor="var(--loaded)" />
                <stop offset="0.6" stopColor="var(--strained)" />
              </linearGradient>
            </defs>
            <path className={s.paid} d={area} fill="url(#month-load)" clipPath="url(#month-paid)" />
            <line className={s.threshold} x1={left} x2={right} y1={y(threshold)} y2={y(threshold)} />
            <text x={right} y={y(threshold) + 20} textAnchor="end">
              Allowance starts at {threshold}
            </text>
            <line className={s.base} x1={left} x2={right} y1={plotBottom} y2={plotBottom} />
            {[1, 11, 21, 31].map((d) => (
              <text key={d} x={x(d - 0.5)} y={plotBottom + 21} textAnchor="middle">
                {d}
              </text>
            ))}
            <path className={s.ahead} d={line} />
            <g clipPath="url(#month-so-far)">
              <path className={s.line} d={line} />
            </g>

            {OVERTIME.map((hours, i) => (
              <rect
                key={i}
                className={s.bar}
                data-in={day >= i + 0.6}
                x={x(i + 0.5) - Math.min(7, column * 0.36)}
                width={Math.min(14, column * 0.72)}
                y={barBase - hours * 11}
                height={hours * 11}
                rx={hours ? 2 : 0}
                style={{ transformOrigin: `0 ${barBase}px` }}
              />
            ))}
            {NIGHTS.map((night) => (
              <path
                key={night}
                className={s.night}
                data-in={day >= night - 0.4}
                d="M5.6 2.1A6 6 0 11-2.1-5.6 5 5 0 005.6 2.1z"
                style={{ translate: `${x(night - 0.5)}px ${height - rows.nights}px` }}
              />
            ))}
            {Object.entries(CHECKINS).map(([on, value]) => (
              <text
                key={on}
                className={s.checkin}
                data-in={day >= Number(on) - 0.4}
                x={x(Number(on) - 0.5)}
                y={height - rows.checkins}
                textAnchor="middle"
              >
                {value}
              </text>
            ))}
            {!narrow && (
              <>
                <text y={plotBottom}>Score</text>
                <text y={plotBottom + 21}>Day</text>
              </>
            )}
            <text y={barBase - rows.above.bars}>Overtime</text>
            <text y={height - rows.nights - rows.above.nights}>Night shifts</text>
            <text y={height - rows.checkins - rows.above.checkins}>Check-ins</text>
          </svg>
          <div
            className={s.rider}
            style={{ translate: `${x(day) - discSize / 2}px ${y(scoreNow) - discSize / 2}px` }}
          >
            <LoadDisc parts={(between > 0.5 ? to : from).parts} size={discSize} />
            <strong>{Math.round(scoreNow)}</strong>
          </div>
        </>
      )}
    </div>
  )
}

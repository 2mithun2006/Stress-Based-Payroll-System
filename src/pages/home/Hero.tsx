import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ButtonLink } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { DEFAULT_POLICY } from '../../engine/payroll'
import { allowanceRate } from '../../engine/score'
import { useField } from '../../lib/field'
import { money, percentOf } from '../../lib/money'
import { randomFrom } from '../../lib/random'
import { Scene, type Frame } from '../../polariscope/scene'
import s from './Hero.module.css'

/** Everyone in the picture earns the same, so only the load tells them apart. */
const BASE_PAY = 60_000_00
/** The push on a disc that counts as a score of 100. */
const FULL_PUSH = 420
/** Room for the plate to move, and for the top row to be seen under it. */
const BLEED = 70

const OPENING_LOAD = 0.52

function buildTeam(width: number, height: number) {
  const random = randomFrom(11)
  const scale = Math.min(1, Math.max(0.62, width / 1500))
  const radii: number[] = []
  let filled = 0
  while (filled < 0.84 * width * height) {
    const r = (30 + random() ** 1.3 * 34) * scale
    radii.push(r)
    filled += Math.PI * r * r
  }
  return { width, height, radii, plateRest: 14, seed: 11 }
}

export function Hero() {
  const field = useField()
  const scene = useRef<Scene | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const above = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const plate = useRef<HTMLDivElement>(null)
  const paid = useRef<HTMLSpanElement>(null)
  const people = useRef<HTMLSpanElement>(null)
  const [load, setLoad] = useState(OPENING_LOAD)

  useEffect(() => {
    const onFrame = ({ packing, load: now }: Frame) => {
      const drop = packing.plateY - 14
      const move = `translateY(${drop.toFixed(2)}px)`
      above.current!.style.transform = move
      plate.current!.style.transform = move
      title.current!.style.fontWeight = String(Math.round(240 + 600 * now))

      let added = 0
      let count = 0
      for (let i = 0; i < packing.count; i++) {
        const score = Math.min(100, Math.round((packing.carried[i] / FULL_PUSH) * 100))
        const rate = allowanceRate(score, DEFAULT_POLICY)
        if (rate > 0) count++
        added += percentOf(BASE_PAY, rate)
      }
      paid.current!.textContent = money(added, 'INR')
      people.current!.textContent = `${count} of ${packing.count}`
    }

    let created: Scene
    try {
      created = new Scene(stage.current!, { build: buildTeam, optics: 950, bleed: BLEED, onFrame })
    } catch {
      return
    }
    scene.current = created
    created.setLight(document.documentElement.dataset.field === 'light')
    const box = stage.current!
    const watch = new ResizeObserver(() => created.resize(box.clientWidth, box.clientHeight))
    watch.observe(box)
    created.setLoad(OPENING_LOAD)
    return () => {
      watch.disconnect()
      created.dispose()
      scene.current = null
    }
  }, [])

  useLayoutEffect(() => {
    scene.current?.setLight(field === 'light')
  }, [field])

  const changeLoad = (next: number) => {
    const value = Math.min(1, Math.max(0, next))
    setLoad(value)
    scene.current?.setLoad(value)
  }

  return (
    <section className={s.hero}>
      <div className={s.above} ref={above}>
        <h1 ref={title} className={s.title}>
          Some people <br className={s.narrow} />
          carry <br className={s.wide} />
          more <br className={s.narrow} />
          of the load. <br />
          Pay them for it.
        </h1>
        <div className={s.aside}>
          <p>
            Overtime, night shifts, workload and weekly check-ins become one stress score per person.
            When it runs high, an allowance goes on their payslip.
          </p>
          <div className={s.actions}>
            <ButtonLink kind="primary" to="/app">
              Open the dashboard
            </ButtonLink>
          </div>
        </div>
        <div className={s.readout}>
          <p>
            Load on the team <strong>{Math.round(load * 100)}%</strong>
          </p>
          <p>
            <span ref={people} /> people earn an allowance <strong ref={paid} />
          </p>
        </div>
      </div>
      <div className={s.stage} ref={stage}>
        <div className={s.plate} ref={plate}>
          <Handle load={load} onChange={changeLoad} />
        </div>
      </div>
    </section>
  )
}

/** Pulls the plate down onto the discs. Works as a vertical slider. */
function Handle({ load, onChange }: { load: number; onChange: (load: number) => void }) {
  const drag = useRef<{ y: number; load: number } | null>(null)
  const travel = 220
  return (
    <div
      className={s.handle}
      role="slider"
      tabIndex={0}
      aria-label="Load on the team"
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(load * 100)}
      aria-valuetext={`${Math.round(load * 100)}%`}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { y: event.clientY, load }
      }}
      onPointerMove={(event) => {
        if (drag.current) onChange(drag.current.load + (event.clientY - drag.current.y) / travel)
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(event) => {
        const steps: Record<string, number> = {
          ArrowDown: load + 0.05,
          ArrowRight: load + 0.05,
          ArrowUp: load - 0.05,
          ArrowLeft: load - 0.05,
          PageDown: load + 0.2,
          PageUp: load - 0.2,
          Home: 0,
          End: 1,
        }
        if (!(event.key in steps)) return
        event.preventDefault()
        onChange(steps[event.key])
      }}
    >
      <Icon name="updown" />
      <span>Pull down to add work</span>
    </div>
  )
}

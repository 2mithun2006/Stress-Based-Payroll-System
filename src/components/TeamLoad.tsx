import { useEffect, useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router'
import type { Payslip } from '../engine/types'
import { getField, useField } from '../lib/field'
import { useWidth } from '../lib/useSize'
import { DISC_OPTICS, pressesOn } from '../polariscope/disc'
import { SLOTS, type Packing } from '../polariscope/packing'
import { Scene } from '../polariscope/scene'
import s from './TeamLoad.module.css'

/** The discs fall in once per visit. After that they are already in place. */
let hasDropped = false

/** Tallest the tray should get. Past it the discs shrink instead. */
const TALLEST = 440

/** Picks how many rows to stack, so discs are big enough to name while there is room. */
function arrange(count: number, width: number) {
  const fits = 0.88 * Math.sqrt((width * TALLEST) / (4 * count))
  const wanted = Math.min(width < 700 ? 37 : 56, fits)
  for (let rows = 1; ; rows++) {
    const perRow = Math.ceil(count / rows)
    const across = 2 * perRow + (rows > 1 ? 1 : 0)
    const r = Math.min(74, width / across)
    if (r >= wanted || perRow === 1) return { r, rows, box: Math.min(width, across * r + 2) }
  }
}

/** The team as discs in a tray, each showing that person's own load. */
export function TeamLoad({ payslips }: { payslips: Payslip[] }) {
  const tray = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const width = useWidth(tray)
  const field = useField()
  const scene = useRef<Scene | null>(null)
  const tags = useRef<(HTMLLIElement | null)[]>([])
  const people = useRef(payslips)
  const count = payslips.length
  const { r, rows, box } = arrange(count, width || 1)
  const height = Math.ceil(r * 2 * rows) + 6

  useLayoutEffect(() => {
    people.current = payslips
    scene.current?.refresh()
  }, [payslips])

  useEffect(() => {
    if (width === 0) return
    const contacts = new Float32Array(count * SLOTS * 4)
    const place = (packing: Packing) => {
      for (let i = 0; i < packing.count; i++) {
        const tag = tags.current[i]
        if (tag) tag.style.transform = `translate(${packing.x[i]}px, ${packing.y[i]}px)`
      }
    }
    const created = new Scene(stage.current!, {
      build: (w, h) => ({
        width: w,
        height: h - 1,
        radii: Array.from({ length: count }, () => r),
        plateRest: -1e5,
        seed: 5,
      }),
      optics: DISC_OPTICS,
      contacts: () => {
        people.current.forEach((payslip, i) => {
          if (i < count) contacts.set(pressesOn(payslip.parts, r), i * SLOTS * 4)
        })
        return contacts
      },
      onFrame: ({ packing }) => place(packing),
    })
    scene.current = created
    created.setLight(getField() === 'light')
    created.resize(box, height, !hasDropped)
    hasDropped = true
    return () => {
      created.dispose()
      scene.current = null
    }
  }, [count, width, height, box, r])

  useLayoutEffect(() => {
    scene.current?.setLight(field === 'light')
  }, [field])

  return (
    <div className={s.tray} ref={tray}>
      <div className={s.stage} ref={stage} style={{ width: box, height }}>
        <ul data-show={r >= 34 ? 'name' : r >= 15 ? 'score' : 'none'}>
          {payslips.map((payslip, i) => (
            <li
              key={payslip.personId}
              ref={(element) => {
                tags.current[i] = element
              }}
            >
              <Link
                to={`/app/people/${payslip.personId}`}
                style={{ width: r * 2, height: r * 2 }}
                aria-label={`${payslip.name}, score ${payslip.score}`}
                title={r >= 34 ? undefined : `${payslip.name}, ${payslip.score}`}
              >
                <span>
                  <span>{payslip.name.split(' ')[0]}</span>
                  <strong>{payslip.score}</strong>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

import { useRef } from 'react'
import { SIGNAL_INFO } from '../engine/score'
import type { Signal } from '../engine/signals'
import type { ScorePart } from '../engine/types'
import { useWidth } from '../lib/useSize'
import { LoadDisc, SameDisc } from './LoadDisc'
import s from './PressedDisc.module.css'

const CORNER: Record<Signal, string> = {
  overtime: 'top left',
  nights: 'top right',
  workload: 'bottom left',
  checkin: 'bottom right',
}

/** A person's disc with each signal named at the corner it presses from. */
export function PressedDisc({ parts, of }: { parts: ScorePart[]; of?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const width = useWidth(box)
  return (
    <div className={s.pressed}>
      <SameDisc of={of}>
        <div className={s.disc} ref={box}>
          {width > 0 && <LoadDisc parts={parts} size={width} />}
        </div>
      </SameDisc>
      {parts.map((part) => (
        <p key={part.signal} className={s.label} data-corner={CORNER[part.signal]}>
          {SIGNAL_INFO[part.signal].label}
          <strong>
            {part.points}
            <span className="visually-hidden"> of {Math.round(part.most)} points</span>
          </strong>
        </p>
      ))}
    </div>
  )
}

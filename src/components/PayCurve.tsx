import { useId, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { allowanceRate, bandStarts } from '../engine/score'
import { useWidth } from '../lib/useSize'
import s from './PayCurve.module.css'

const PAD = { top: 34, right: 18, bottom: 44, left: 44 }

export interface PayCurveProps {
  threshold: number
  ceiling: number
  /** Marks one person's score on the line. */
  score?: number
  height?: number
  /** Give these to let people drag the two ends of the line. */
  onThreshold?: (value: number) => void
  onCeiling?: (value: number) => void
}

/** The allowance against the score: flat, then climbing from the threshold to the ceiling. */
export function PayCurve({ threshold, ceiling, score, height = 300, onThreshold, onCeiling }: PayCurveProps) {
  const box = useRef<HTMLDivElement>(null)
  const width = useWidth(box)
  const gradient = useId()
  // Room above the ceiling, in steps, so dragging it doesn't rescale the chart each time.
  const top = Math.max(10, Math.ceil((ceiling * 1.15) / 10) * 10)
  const right = width - PAD.right
  const bottom = height - PAD.bottom
  const x = (value: number) => PAD.left + (value / 100) * (right - PAD.left)
  const y = (percent: number) => bottom - (percent / top) * (bottom - PAD.top)
  const starts = bandStarts(threshold)
  const rate = score === undefined ? 0 : allowanceRate(score, { threshold, ceiling })

  const fromPointer = (event: PointerEvent) => {
    const bounds = box.current!.getBoundingClientRect()
    return {
      score: ((event.clientX - bounds.left - PAD.left) / (right - PAD.left)) * 100,
      percent: ((bottom - (event.clientY - bounds.top)) / (bottom - PAD.top)) * top,
    }
  }

  return (
    <div className={s.curve} ref={box} style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} aria-hidden="true">
          <defs>
            <linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1={x(threshold)} x2={x(100)}>
              <stop offset="0" stopColor="var(--loaded)" />
              <stop offset="0.5" stopColor="var(--strained)" />
              <stop offset="1" stopColor="var(--overloaded)" />
            </linearGradient>
          </defs>
          <g className={s.axis}>
            <line x1={PAD.left} x2={right} y1={bottom} y2={bottom} />
            {[0, 20, 40, 60, 80, 100].map((tick) => (
              <text key={tick} x={x(tick)} y={bottom + 20} textAnchor="middle">
                {tick}
              </text>
            ))}
            <text x={(PAD.left + right) / 2} y={height - 4} textAnchor="middle">
              Stress score
            </text>
            <text x={PAD.left - 10} y={bottom + 4} textAnchor="end">
              0%
            </text>
            <text x={PAD.left - 10} y={y(ceiling) + 4} textAnchor="end">
              {ceiling}%
            </text>
          </g>
          <line className={s.limit} x1={PAD.left} x2={x(100)} y1={y(ceiling)} y2={y(ceiling)} />
          <text className={s.note} x={PAD.left + 6} y={y(ceiling) - 9}>
            Never more than {ceiling}% of base pay
          </text>
          <path className={s.flat} d={`M${x(0)} ${y(0)}H${x(threshold)}`} />
          <path
            className={s.climb}
            stroke={`url(#${gradient})`}
            d={`M${x(threshold)} ${y(0)}L${x(100)} ${y(ceiling)}`}
          />
          {score !== undefined && (
            <g>
              <line className={s.drop} x1={x(score)} x2={x(score)} y1={y(rate)} y2={bottom} />
              <circle
                className={s.marker}
                cx={x(score)}
                cy={y(rate)}
                r="7"
                fill={
                  score <= threshold
                    ? 'var(--steady)'
                    : score <= starts.strained
                      ? 'var(--loaded)'
                      : score <= starts.overloaded
                        ? 'var(--strained)'
                        : 'var(--overloaded)'
                }
              />
              <text
                className={s.reading}
                x={x(score) + (score < 20 ? -4 : -10)}
                y={y(rate) - 14}
                textAnchor={score < 20 ? 'start' : 'end'}
              >
                {rate}% at {score}
              </text>
            </g>
          )}
        </svg>
      )}
      {width > 0 && onThreshold && (
        <Grip
          label="Score where the allowance starts"
          value={threshold}
          max={95}
          left={x(threshold)}
          top={y(0)}
          axis="x"
          unit=""
          onDrag={(event) => onThreshold(clamp(fromPointer(event).score, 95))}
          onValue={(value) => onThreshold(clamp(value, 95))}
        />
      )}
      {width > 0 && onCeiling && (
        <Grip
          label="Most the allowance can add, as a percentage of base pay"
          value={ceiling}
          max={60}
          left={x(100)}
          top={y(ceiling)}
          axis="y"
          unit="%"
          onDrag={(event) => onCeiling(clamp(fromPointer(event).percent, 60))}
          onValue={(value) => onCeiling(clamp(value, 60))}
        />
      )}
    </div>
  )
}

const clamp = (value: number, max: number) => Math.min(max, Math.max(0, Math.round(value)))

function Grip(props: {
  label: string
  value: number
  max: number
  left: number
  top: number
  axis: 'x' | 'y'
  unit: string
  onDrag: (event: PointerEvent) => void
  onValue: (value: number) => void
}) {
  const { label, value, max, left, top, axis, unit, onDrag, onValue } = props
  const onKeyDown = (event: KeyboardEvent) => {
    const next: Record<string, number> = {
      ArrowRight: value + 1,
      ArrowUp: value + 1,
      ArrowLeft: value - 1,
      ArrowDown: value - 1,
      PageUp: value + 10,
      PageDown: value - 10,
      Home: 0,
      End: max,
    }
    if (!(event.key in next)) return
    event.preventDefault()
    onValue(next[event.key])
  }
  return (
    <div
      className={s.grip}
      data-axis={axis}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation={axis === 'x' ? 'horizontal' : 'vertical'}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${value}${unit}`}
      style={{ left, top }}
      onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) onDrag(event)
      }}
      onKeyDown={onKeyDown}
    />
  )
}

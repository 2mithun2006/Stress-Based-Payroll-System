import { useRef, useState } from 'react'
import { useTween } from '../lib/motion'
import { monthLabel, monthShort, type MonthKey } from '../lib/months'
import { useWidth } from '../lib/useSize'
import s from './MonthChart.module.css'

const PAD = { top: 26, right: 8, bottom: 26, left: 48 }

export interface MonthChartProps {
  title: string
  kind: 'line' | 'bars'
  points: { month: MonthKey; value: number }[]
  /** The month in focus. The others step back. */
  selected?: MonthKey
  format: (value: number) => string
  /** Shorter form for the axis. */
  tick?: (value: number) => string
  /** The top of the axis. Worked out from the values when left out. */
  max?: number
  reference?: { value: number; label: string }
  /** Colour of a mark, for values that are stress scores. */
  colour?: (value: number) => string
  height?: number
  /** Leave the numbers out when a table beside the chart already has them. */
  numbers?: boolean
}

/** A round number at or above the largest value, that halves cleanly. */
function niceMax(value: number): number {
  if (value <= 0) return 1
  const power = 10 ** Math.floor(Math.log10(value))
  return [1, 2, 4, 6, 8, 10].find((step) => step * power >= value)! * power
}

/** One value a month, as a line or as bars, with the numbers behind it. */
export function MonthChart({
  title,
  kind,
  points,
  selected,
  format,
  tick = format,
  max,
  reference,
  colour,
  height = 220,
  numbers = true,
}: MonthChartProps) {
  const box = useRef<HTMLDivElement>(null)
  const width = useWidth(box)
  const [hovered, setHovered] = useState<number | null>(null)
  const values = useTween(points.map((point) => point.value))
  const top = max ?? niceMax(Math.max(...points.map((point) => point.value), reference?.value ?? 0))

  const right = width - PAD.right
  const bottom = height - PAD.bottom
  const slot = (right - PAD.left) / points.length
  const x = (i: number) => PAD.left + slot * (i + 0.5)
  const y = (value: number) => bottom - (value / top) * (bottom - PAD.top)
  const focus = points.findIndex((point) => point.month === selected)
  const labelled = hovered ?? (focus >= 0 ? focus : points.length - 1)
  const barWidth = Math.min(24, slot * 0.5)

  return (
    <figure className={s.chart}>
      <figcaption>{title}</figcaption>
      <div ref={box} style={{ height }}>
        {width > 0 && (
          <svg width={width} height={height} onPointerLeave={() => setHovered(null)}>
            <g className={s.grid} aria-hidden="true">
              {[0, reference?.value ?? top / 2, top].map((value) => (
                <g key={value}>
                  {value !== reference?.value && (
                    <line x1={PAD.left} x2={right} y1={y(value)} y2={y(value)} data-base={value === 0} />
                  )}
                  <text x={PAD.left - 10} y={y(value) + 4} textAnchor="end">
                    {tick(value)}
                  </text>
                </g>
              ))}
              {points.map((point, i) => (
                <text key={point.month} x={x(i)} y={height - 4} textAnchor="middle" data-strong={i === labelled}>
                  {monthShort(point.month)}
                </text>
              ))}
            </g>

            {kind === 'bars' &&
              points.map((point, i) => {
                const value = values[i] ?? point.value
                const tall = bottom - y(value)
                const r = Math.min(4, tall)
                return (
                  <path
                    key={point.month}
                    className={s.bar}
                    data-strong={i === labelled}
                    d={`M${x(i) - barWidth / 2} ${bottom}v${r - tall}q0 ${-r} ${r} ${-r}h${barWidth - 2 * r}q${r} 0 ${r} ${r}v${tall - r}z`}
                  />
                )
              })}

            {reference && (
              <g aria-hidden="true">
                <line className={s.reference} x1={PAD.left} x2={right} y1={y(reference.value)} y2={y(reference.value)} />
                <text x={PAD.left + 4} y={y(reference.value) - 7}>
                  {reference.label}
                </text>
              </g>
            )}

            {kind === 'line' && (
              <>
                <path
                  className={s.line}
                  d={`M${points.map((point, i) => `${x(i)} ${y(values[i] ?? point.value)}`).join('L')}`}
                />
                {points.map((point, i) => (
                  <circle
                    key={point.month}
                    className={s.dot}
                    cx={x(i)}
                    cy={y(values[i] ?? point.value)}
                    r={i === labelled ? 6 : 4}
                    fill={colour?.(point.value) ?? 'var(--ink)'}
                  />
                ))}
              </>
            )}

            {points[labelled] && (
              <text
                className={s.value}
                x={Math.min(right, Math.max(PAD.left, x(labelled)))}
                y={y(values[labelled] ?? points[labelled].value) - 13}
                textAnchor={labelled === points.length - 1 && slot < 64 ? 'end' : 'middle'}
              >
                {format(points[labelled].value)}
              </text>
            )}

            {points.map((point, i) => (
              <rect
                key={point.month}
                className={s.hit}
                x={x(i) - slot / 2}
                y={0}
                width={slot}
                height={height}
                tabIndex={0}
                role="img"
                aria-label={`${monthLabel(point.month)}: ${format(point.value)}`}
                onPointerEnter={() => setHovered(i)}
                onFocus={() => setHovered(i)}
                onBlur={() => setHovered(null)}
              />
            ))}
          </svg>
        )}
      </div>
      {numbers && (
        <details>
          <summary>Show the numbers</summary>
          <table>
            <tbody>
              {points.map((point) => (
                <tr key={point.month}>
                  <th scope="row">{monthLabel(point.month)}</th>
                  <td>{format(point.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </figure>
  )
}

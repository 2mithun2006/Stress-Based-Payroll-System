import { bandOf } from '../engine/score'

/** Scores over recent months, small enough for a table row. The latest is the dot. */
export function Sparkline({ scores, threshold }: { scores: number[]; threshold: number }) {
  const width = 104
  const height = 32
  const x = (i: number) => (scores.length === 1 ? width - 5 : 2 + (i / (scores.length - 1)) * (width - 7))
  const y = (score: number) => height - 4 - (score / 100) * (height - 8)
  const last = scores.length - 1
  if (last < 0) return null
  return (
    <svg
      width={width}
      height={height}
      role="img"
      aria-label={`Scores so far: ${scores.join(', ')}`}
      style={{ display: 'block', overflow: 'visible' }}
    >
      <line x1="0" x2={width} y1={y(threshold)} y2={y(threshold)} stroke="var(--rule-strong)" strokeDasharray="3 3" />
      <polyline
        points={scores.map((score, i) => `${x(i)},${y(score)}`).join(' ')}
        fill="none"
        stroke="var(--ink-2)"
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle
        cx={x(last)}
        cy={y(scores[last])}
        r="4"
        fill={`var(--${bandOf(scores[last], threshold)})`}
        stroke="var(--field)"
        strokeWidth="1.5"
      />
    </svg>
  )
}

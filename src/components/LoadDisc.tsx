import { useLayoutEffect, useRef } from 'react'
import type { ScorePart } from '../engine/types'
import { useField } from '../lib/field'
import { useTween } from '../lib/motion'
import { drawDisc } from '../polariscope/disc'

/** A person's disc. The score is always given in text beside it. */
export function LoadDisc({
  parts,
  size,
  className,
}: {
  parts: Pick<ScorePart, 'signal' | 'points'>[]
  size: number
  className?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const light = useField() === 'light'
  const points = useTween(parts.map((part) => part.points))

  useLayoutEffect(() => {
    drawDisc(
      canvas.current!,
      size,
      parts.map(({ signal }, i) => ({ signal, points: points[i] ?? 0 })),
      light,
    )
  })

  return (
    <canvas
      ref={canvas}
      className={className}
      style={{ width: size, height: size, flex: 'none' }}
      aria-hidden="true"
    />
  )
}

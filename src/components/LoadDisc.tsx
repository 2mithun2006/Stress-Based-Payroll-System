import { useLayoutEffect, useRef, ViewTransition, type ReactNode } from 'react'
import type { ScorePart } from '../engine/types'
import { useField } from '../lib/field'
import { useTween } from '../lib/motion'
import { drawDisc, useDrawing } from '../polariscope/disc'

/** A person's disc. The score is always given in text beside it. */
export function LoadDisc({
  parts,
  size,
  onPaper = false,
  className,
}: {
  parts: Pick<ScorePart, 'signal' | 'points'>[]
  size: number
  /** For a disc on a payslip, which is white on either field. */
  onPaper?: boolean
  className?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const light = useField() === 'light' || onPaper
  const points = useTween(parts.map((part) => part.points))
  useDrawing()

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

/** Wraps a person's disc, so it travels to where the next page shows the same person. */
export function SameDisc({ of, children }: { of?: string; children: ReactNode }) {
  if (!of) return children
  return (
    <ViewTransition name={`disc-${of}`} default="none" share="auto">
      {children}
    </ViewTransition>
  )
}

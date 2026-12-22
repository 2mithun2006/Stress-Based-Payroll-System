import { useEffect, useRef, useState } from 'react'

export const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const easeOut = (t: number) => 1 - (1 - t) ** 3

/**
 * Moves numbers to new values over a moment instead of jumping, so a change on
 * screen can be followed. A new target mid-way carries on from where it is.
 */
export function useTween(target: number[], ms = 450): number[] {
  const [shown, setShown] = useState(target)
  const now = useRef(target)
  const key = target.join(',')

  useEffect(() => {
    const to = key === '' ? [] : key.split(',').map(Number)
    const from = to.map((value, i) => now.current[i] ?? value)
    const show = (values: number[]) => {
      now.current = values
      setShown(values)
    }
    if (prefersStill() || from.every((value, i) => value === to[i])) {
      show(to)
      return
    }
    const start = performance.now()
    let frame = requestAnimationFrame(function step(time) {
      const t = Math.min(1, Math.max(0, (time - start) / ms))
      const along = easeOut(t)
      show(t === 1 ? to : to.map((value, i) => from[i] + (value - from[i]) * along))
      if (t < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [key, ms])

  return shown
}

export function useTweened(target: number, ms?: number): number {
  return useTween([target], ms)[0]
}

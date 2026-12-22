import type { Signal } from '../engine/signals'
import type { ScorePart } from '../engine/types'
import { createAtom } from '../lib/atom'
import { SLOTS } from './packing'
import { createRenderer, type DiscRenderer } from './renderer'

/**
 * One person as a disc. Each part of the score presses on it from its own
 * corner, as hard as the points it adds. The biggest bloom is what weighs on
 * them most, and the more of the disc that is lit, the higher the score.
 */

/** Where each signal presses, in degrees clockwise from the right. */
export const PRESSES_FROM: Record<Signal, number> = {
  overtime: 225,
  nights: 315,
  workload: 135,
  checkin: 45,
}

export const DISC_OPTICS = 950
/** Push for one point of score on a disc of radius 1. */
const PUSH_PER_POINT = 0.0155

let shared: DiscRenderer | undefined

/** Goes up when every disc needs drawing again. */
const drawing = createAtom(0)
export const useDrawing = drawing.use

/** All single discs are drawn by one renderer and copied to where they show. */
function renderer(): DiscRenderer {
  shared ??= createRenderer(() => drawing.set(drawing.get() + 1))
  return shared
}

export function drawDisc(
  target: HTMLCanvasElement,
  size: number,
  parts: Pick<ScorePart, 'signal' | 'points'>[],
  light: boolean,
): void {
  const context = target.getContext('2d')!
  const pixelRatio = Math.min(3, window.devicePixelRatio || 1)
  const pixels = Math.round(size * pixelRatio)
  if (target.width !== pixels || target.height !== pixels) {
    target.width = pixels
    target.height = pixels
  }
  context.clearRect(0, 0, pixels, pixels)

  const radius = size / 2 - 1
  const source = renderer()
  source.draw({
    width: size,
    height: size,
    pixelRatio,
    discs: new Float32Array([size / 2, size / 2, radius, 0]),
    contacts: pressesOn(parts, radius),
    light: light ? 1 : 0,
    optics: DISC_OPTICS,
    additive: true,
  })
  context.drawImage(source.canvas, 0, 0, pixels, pixels)
}

/** The pushes on one disc, in the renderer's layout. */
export function pressesOn(
  parts: Pick<ScorePart, 'signal' | 'points'>[],
  radius: number,
): Float32Array {
  const contacts = new Float32Array(SLOTS * 4)
  let slot = 0
  for (const { signal, points } of parts) {
    if (points < 0.05) continue
    const angle = (PRESSES_FROM[signal] * Math.PI) / 180
    const push = points * PUSH_PER_POINT * radius
    contacts.set([Math.cos(angle), Math.sin(angle), push, 0], slot * 4)
    slot++
  }
  return contacts
}

import type { ScorePart, Signal } from '../engine/types'
import { SLOTS } from './packing'
import { Renderer } from './renderer'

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

const OPTICS = 950
/** Push for one point of score on a disc of radius 1. */
const PUSH_PER_POINT = 0.0155

let shared: Renderer | null | undefined

/** All single discs are drawn by one renderer and copied to where they show. */
function renderer(): Renderer | null {
  if (shared === undefined) {
    try {
      shared = new Renderer(document.createElement('canvas'))
    } catch {
      shared = null
    }
  }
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
  if (target.width !== pixels) {
    target.width = pixels
    target.height = pixels
  }
  context.clearRect(0, 0, pixels, pixels)

  const radius = size / 2 - 1
  const draw = renderer()
  if (!draw) {
    drawPlain(context, pixels, parts, light)
    return
  }

  draw.draw({
    width: size,
    height: size,
    pixelRatio,
    discs: new Float32Array([size / 2, size / 2, radius, 0]),
    contacts: contactsFor(parts, radius),
    light: light ? 1 : 0,
    optics: OPTICS,
    additive: true,
  })
  context.drawImage(draw.canvas, 0, 0, pixels, pixels)
}

function contactsFor(parts: Pick<ScorePart, 'signal' | 'points'>[], radius: number): Float32Array {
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

/** Without WebGL, a plain disc that fills in as the score rises. */
function drawPlain(
  context: CanvasRenderingContext2D,
  pixels: number,
  parts: Pick<ScorePart, 'points'>[],
  light: boolean,
) {
  const score = parts.reduce((sum, part) => sum + part.points, 0)
  const ink = light ? '10 12 15' : '243 245 247'
  context.beginPath()
  context.arc(pixels / 2, pixels / 2, pixels / 2 - 2, 0, Math.PI * 2)
  context.fillStyle = `rgb(${ink} / ${score / 125})`
  context.fill()
  context.strokeStyle = `rgb(${ink} / 0.5)`
  context.stroke()
}

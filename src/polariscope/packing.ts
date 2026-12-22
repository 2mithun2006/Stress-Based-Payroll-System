/**
 * A box of discs under a plate, solved as a discrete element model: every disc
 * is stiff, touches its neighbours, and passes force on through the contacts.
 *
 * Load on a packing never spreads evenly. It runs through a few discs in chains
 * and leaves others almost untouched, which is the point the home page makes
 * about teams. The renderer reads `contacts` to draw the stress inside each disc.
 */

import { randomFrom } from '../lib/random'

/** Contacts kept per disc. Six is the most that equal discs can have. */
export const SLOTS = 8

export interface PackingOptions {
  width: number
  height: number
  /** Disc radii in pixels, one per disc. */
  radii: number[]
  /** Highest position of the plate, measured from the top of the box. */
  plateRest: number
  /** Repeatable layout for the same number. */
  seed?: number
}

const GRAVITY = 900
const STIFFNESS = 60_000
const SHEAR_STIFFNESS = 0.7 * STIFFNESS
const DAMPING = 0.35
const FRICTION = 0.45
const STEP = 1 / 600
/** The plate at full load, as a multiple of the weight of all the discs. */
const FULL_LOAD = 9
/** How quickly the forces on show follow the solved ones, in seconds. */
const SETTLE_TIME = 0.09

// Contact partners that are not discs, stored after the discs.
const FLOOR = 0
const LEFT = 1
const RIGHT = 2
const PLATE = 3
const POINTER = 4
const EXTRAS = 5

export class Packing {
  readonly count: number
  readonly x: Float64Array
  readonly y: Float64Array
  readonly r: Float64Array
  /** Four numbers per slot: direction x, direction y, push, shear. */
  readonly contacts: Float32Array
  /** Total push on each disc, in disc weights. */
  readonly carried: Float32Array

  width: number
  height: number
  plateY: number
  /** Load on the plate, from 0 to 1. */
  load = 0

  private readonly vx: Float64Array
  private readonly vy: Float64Array
  private readonly spin: Float64Array
  private readonly mass: Float64Array
  private readonly fx: Float64Array
  private readonly fy: Float64Array
  private readonly torque: Float64Array
  private readonly partners: number
  private readonly slip: Float64Array
  private readonly push: Float64Array
  private readonly shear: Float64Array
  private readonly shownPush: Float64Array
  private readonly shownShear: Float64Array
  private readonly unit: number
  private readonly weight: number
  private plateRest: number
  private plateSpeed = 0
  private plateForce = 0
  private pointer: { x: number; y: number; r: number } | null = null

  constructor({ width, height, radii, plateRest, seed = 1 }: PackingOptions) {
    const n = radii.length
    this.count = n
    this.width = width
    this.height = height
    this.plateRest = plateRest
    this.plateY = plateRest
    this.partners = n + EXTRAS
    this.x = new Float64Array(n)
    this.y = new Float64Array(n)
    this.r = Float64Array.from(radii)
    this.vx = new Float64Array(n)
    this.vy = new Float64Array(n)
    this.spin = new Float64Array(n)
    this.fx = new Float64Array(n)
    this.fy = new Float64Array(n)
    this.torque = new Float64Array(n)
    this.carried = new Float32Array(n)
    this.contacts = new Float32Array(n * SLOTS * 4)
    this.slip = new Float64Array(n * this.partners)
    this.push = new Float64Array(n * this.partners)
    this.shear = new Float64Array(n * this.partners)
    this.shownPush = new Float64Array(n * this.partners)
    this.shownShear = new Float64Array(n * this.partners)

    this.unit = radii.reduce((sum, r) => sum + r, 0) / n
    this.mass = this.r.map((r) => (r / this.unit) ** 2)
    this.weight = this.mass.reduce((sum, m) => sum + m, 0) * GRAVITY

    this.scatter(seed)
  }

  /** Lays the discs out loosely from the floor up, ready to settle. */
  private scatter(seed: number) {
    const random = randomFrom(seed)
    const cell = Math.max(...this.r) * 2.04
    const columns = Math.max(1, Math.floor(this.width / cell))
    const gap = this.width / columns
    for (let i = 0; i < this.count; i++) {
      const row = Math.floor(i / columns)
      const column = i % columns
      const slack = Math.max(0, gap / 2 - this.r[i])
      this.x[i] = gap * (column + 0.5) + (random() * 2 - 1) * slack
      this.y[i] = this.height - cell * (row + 0.5) - random() * 4
    }
  }

  /** Raises every disc, higher ones by more, so they fall in one after another. */
  lift(by: number) {
    for (let i = 0; i < this.count; i++) {
      this.y[i] = this.y[i] * 1.5 - by * 1.25
    }
  }

  /** Runs the model without showing it. */
  settle(seconds: number) {
    for (let t = 0; t < seconds; t += STEP) this.step()
    this.publish(1)
  }

  /** Moves the whole packing, so its highest disc sits just under the plate. */
  alignTop(gap: number) {
    let top = Infinity
    for (let i = 0; i < this.count; i++) top = Math.min(top, this.y[i] - this.r[i])
    const shift = this.plateRest + gap - top
    for (let i = 0; i < this.count; i++) this.y[i] += shift
    this.height += shift
  }

  setPointer(pointer: { x: number; y: number; r: number } | null) {
    this.pointer = pointer
  }

  /** True once nothing moves enough to see. */
  isStill(): boolean {
    if (this.pointer || Math.abs(this.plateSpeed) > 0.6) return false
    for (let i = 0; i < this.count; i++) {
      if (Math.abs(this.vx[i]) + Math.abs(this.vy[i]) > 1.2) return false
    }
    return true
  }

  advance(seconds: number) {
    const steps = Math.min(20, Math.max(1, Math.round(seconds / STEP)))
    for (let i = 0; i < steps; i++) this.step()
    this.publish(1 - Math.exp(-(steps * STEP) / SETTLE_TIME))
  }

  private step() {
    const { count, x, y, r, vx, vy, spin, fx, fy, torque, mass } = this
    this.push.fill(0)
    this.shear.fill(0)
    this.plateForce = 0
    for (let i = 0; i < count; i++) {
      fx[i] = 0
      fy[i] = mass[i] * GRAVITY
      torque[i] = 0
    }

    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const dx = x[j] - x[i]
        const reach = r[i] + r[j]
        if (dx > reach || dx < -reach) continue
        const dy = y[j] - y[i]
        const distance2 = dx * dx + dy * dy
        if (distance2 >= reach * reach || distance2 === 0) {
          this.slip[i * this.partners + j] = 0
          continue
        }
        const distance = Math.sqrt(distance2)
        this.touch(i, j, dx / distance, dy / distance, reach - distance)
      }
      this.meet(i, FLOOR, 0, 1, y[i] + r[i] - this.height, 0)
      this.meet(i, LEFT, -1, 0, r[i] - x[i], 0)
      this.meet(i, RIGHT, 1, 0, x[i] + r[i] - this.width, 0)
      this.meet(i, PLATE, 0, -1, this.plateY - (y[i] - r[i]), this.plateSpeed)
      if (this.pointer) this.nudge(i, this.pointer)
    }

    const drag = Math.exp(-1.6 * STEP)
    for (let i = 0; i < count; i++) {
      vx[i] = (vx[i] + (fx[i] / mass[i]) * STEP) * drag
      vy[i] = (vy[i] + (fy[i] / mass[i]) * STEP) * drag
      spin[i] = (spin[i] + (torque[i] / (0.5 * mass[i] * r[i] * r[i])) * STEP) * drag
      x[i] += vx[i] * STEP
      y[i] += vy[i] * STEP
    }
    this.movePlate()
  }

  /**
   * The plate hangs on a soft spring at its resting height. Load has to stretch
   * the spring before the plate reaches the discs, and presses on them after.
   */
  private movePlate() {
    const plateMass = 0.08 * (this.weight / GRAVITY)
    const spring = this.weight * 0.012
    const down = this.load * FULL_LOAD * this.weight - spring * (this.plateY - this.plateRest)
    const damping = 14 * plateMass
    const force = down - this.plateForce - damping * this.plateSpeed
    this.plateSpeed += (force / plateMass) * STEP
    this.plateSpeed = Math.max(-420, Math.min(420, this.plateSpeed))
    this.plateY += this.plateSpeed * STEP
  }

  private touch(i: number, j: number, nx: number, ny: number, overlap: number) {
    const { r, vx, vy, spin, mass, fx, fy, torque, partners } = this
    const shared = (mass[i] * mass[j]) / (mass[i] + mass[j])
    const damp = 2 * DAMPING * Math.sqrt(STIFFNESS * shared)
    const dvx = vx[j] - vx[i]
    const dvy = vy[j] - vy[i]
    const push = Math.max(0, STIFFNESS * overlap - damp * (dvx * nx + dvy * ny))
    const sliding = -dvx * ny + dvy * nx - spin[i] * r[i] - spin[j] * r[j]
    const at = i * partners + j
    const shear = this.grip(at, sliding, push, damp)
    const forceX = push * nx - shear * ny
    const forceY = push * ny + shear * nx
    fx[i] -= forceX
    fy[i] -= forceY
    fx[j] += forceX
    fy[j] += forceY
    torque[i] -= shear * r[i]
    torque[j] -= shear * r[j]
    this.push[at] = push
    this.shear[at] = -shear
    const back = j * partners + i
    this.push[back] = push
    this.shear[back] = -shear
  }

  private meet(i: number, side: number, nx: number, ny: number, overlap: number, speed: number) {
    const at = i * this.partners + this.count + side
    if (overlap <= 0) {
      this.slip[at] = 0
      return
    }
    const damp = 2 * DAMPING * Math.sqrt(STIFFNESS * this.mass[i])
    const dvx = -this.vx[i]
    const dvy = speed - this.vy[i]
    const push = Math.max(0, STIFFNESS * overlap - damp * (dvx * nx + dvy * ny))
    const sliding = -dvx * ny + dvy * nx - this.spin[i] * this.r[i]
    const shear = this.grip(at, sliding, push, damp)
    this.fx[i] -= push * nx - shear * ny
    this.fy[i] -= push * ny + shear * nx
    this.torque[i] -= shear * this.r[i]
    this.push[at] = push
    this.shear[at] = -shear
    if (side === PLATE) this.plateForce += push
  }

  /** Friction: holds like a spring until it reaches the grip limit, then slides. */
  private grip(at: number, sliding: number, push: number, damp: number): number {
    this.slip[at] += sliding * STEP
    const shear = -SHEAR_STIFFNESS * this.slip[at] - 0.4 * damp * sliding
    const limit = FRICTION * push
    if (Math.abs(shear) <= limit) return shear
    const held = Math.sign(shear) * limit
    this.slip[at] = -held / SHEAR_STIFFNESS
    return held
  }

  /** The pointer is a soft ball that leans on whatever it touches. */
  private nudge(i: number, pointer: { x: number; y: number; r: number }) {
    const dx = pointer.x - this.x[i]
    const dy = pointer.y - this.y[i]
    const reach = pointer.r + this.r[i]
    const distance = Math.hypot(dx, dy)
    if (distance >= reach || distance < 1) return
    const push = Math.min(26, (reach - distance) * 0.55) * GRAVITY
    this.fx[i] -= (push * dx) / distance
    this.fy[i] -= (push * dy) / distance
    this.push[i * this.partners + this.count + POINTER] = push
  }

  /** Copies the solved forces into the slots the renderer reads, smoothed over time. */
  private publish(blend: number) {
    const { count, partners, contacts, x, y } = this
    contacts.fill(0)
    for (let i = 0; i < count; i++) {
      let slot = 0
      let carried = 0
      for (let k = 0; k < partners; k++) {
        const at = i * partners + k
        this.shownPush[at] += (this.push[at] / GRAVITY - this.shownPush[at]) * blend
        this.shownShear[at] += (this.shear[at] / GRAVITY - this.shownShear[at]) * blend
        const push = this.shownPush[at]
        if (push < 0.02 || slot === SLOTS) continue
        carried += push
        let nx = 0
        let ny = 0
        if (k < count) {
          const dx = x[k] - x[i]
          const dy = y[k] - y[i]
          const distance = Math.hypot(dx, dy) || 1
          nx = dx / distance
          ny = dy / distance
        } else {
          const side = k - count
          if (side === FLOOR) ny = 1
          else if (side === LEFT) nx = -1
          else if (side === RIGHT) nx = 1
          else if (side === PLATE) ny = -1
          else if (this.pointer) {
            const dx = this.pointer.x - x[i]
            const dy = this.pointer.y - y[i]
            const distance = Math.hypot(dx, dy) || 1
            nx = dx / distance
            ny = dy / distance
          } else continue
        }
        contacts.set([nx, ny, push, this.shownShear[at]], (i * SLOTS + slot) * 4)
        slot++
      }
      this.carried[i] = carried
    }
  }
}

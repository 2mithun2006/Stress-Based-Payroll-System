import { Packing, type PackingOptions } from './packing'
import { Renderer } from './renderer'

/** What the page needs to know after each frame. */
export interface Frame {
  packing: Packing
  /** Load on the plate now, on its way to the one asked for. */
  load: number
}

export interface SceneOptions {
  build: (width: number, height: number) => PackingOptions
  /** How strongly stress turns the light. Higher shows more bands. */
  optics: number
  /** Space beyond the left and right edges, so the packing runs off the page. */
  bleed?: number
  /**
   * The total push each disc should show. Without it the discs show the forces
   * as solved; with it each disc keeps its contacts but is scaled to its value.
   */
  show?: () => number[]
  onFrame?: (frame: Frame) => void
}

const stillness = window.matchMedia('(prefers-reduced-motion: reduce)')

/**
 * One packing on one canvas. It runs only while it is on screen and something
 * is moving, and jumps straight to the result when motion is turned off.
 */
export class Scene {
  packing: Packing | null = null
  private readonly options: SceneOptions
  private readonly canvas: HTMLCanvasElement
  private readonly renderer: Renderer
  private width = 0
  private height = 0
  private discs = new Float32Array(0)
  private shown = new Float32Array(0)
  private load = 0
  private target = 0
  private light = 0
  private frame = 0
  private last = 0
  private quietFrames = 0
  private visible = false
  private readonly observer: IntersectionObserver

  /** Adds a canvas that fills `host`. Throws where WebGL 2 is not available. */
  constructor(host: HTMLElement, options: SceneOptions) {
    this.options = options
    this.canvas = document.createElement('canvas')
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
    this.canvas.setAttribute('aria-hidden', 'true')
    this.renderer = new Renderer(this.canvas)
    host.prepend(this.canvas)
    this.observer = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting
      if (this.visible) this.wake()
    })
    this.observer.observe(this.canvas)
  }

  /** Builds the packing for a size. Called again when the size changes. */
  resize(width: number, height: number) {
    if (width === this.width && height === this.height && this.packing) return
    this.width = width
    this.height = height
    const bleed = this.options.bleed ?? 0
    const packing = new Packing(this.options.build(width + bleed * 2, height))
    packing.settle(2.2)
    packing.alignTop(10)
    this.packing = packing
    this.discs = new Float32Array(packing.count * 4)
    this.shown = new Float32Array(packing.contacts.length)
    if (stillness.matches) this.jump()
    else {
      packing.load = this.load
      if (this.load > 0) packing.settle(1)
      this.paint()
      this.wake()
    }
  }

  setLoad(load: number, now = false) {
    this.target = load
    if (now || stillness.matches) this.jump()
    else this.wake()
  }

  setLight(light: boolean) {
    this.light = light ? 1 : 0
    this.paint()
  }

  setPointer(pointer: { x: number; y: number; r: number } | null) {
    if (stillness.matches || !this.packing) return
    const bleed = this.options.bleed ?? 0
    this.packing.setPointer(pointer && { ...pointer, x: pointer.x + bleed })
    this.wake()
  }

  /** Redraws, for when the values behind `show` have changed. */
  refresh() {
    this.paint()
  }

  private jump() {
    this.load = this.target
    if (!this.packing) return
    this.packing.load = this.load
    this.packing.settle(1.5)
    this.paint()
  }

  private wake() {
    this.quietFrames = 0
    if (this.frame || !this.visible || !this.packing) return
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number) => {
    const { packing } = this
    this.frame = 0
    if (!packing || !this.visible) return
    const seconds = Math.min(1 / 30, (now - this.last) / 1000)
    this.last = now
    this.load += (this.target - this.load) * (1 - Math.exp(-seconds * 5))
    packing.load = this.load
    packing.advance(seconds)
    this.paint()

    const settled = Math.abs(this.target - this.load) < 0.002 && packing.isStill()
    this.quietFrames = settled ? this.quietFrames + 1 : 0
    if (this.quietFrames < 20) this.frame = requestAnimationFrame(this.tick)
  }

  private paint() {
    const { packing, discs } = this
    if (!packing) return
    const bleed = this.options.bleed ?? 0
    for (let i = 0; i < packing.count; i++) {
      discs[i * 4] = packing.x[i] - bleed
      discs[i * 4 + 1] = packing.y[i]
      discs[i * 4 + 2] = packing.r[i]
      discs[i * 4 + 3] = i
    }
    this.renderer.draw({
      width: this.width,
      height: this.height,
      pixelRatio: Math.min(2, window.devicePixelRatio || 1),
      discs,
      contacts: this.scaledContacts(packing),
      light: this.light,
      optics: this.options.optics,
    })
    this.options.onFrame?.({ packing, load: this.load })
  }

  private scaledContacts(packing: Packing): Float32Array {
    const values = this.options.show?.()
    if (!values) return packing.contacts
    const perDisc = packing.contacts.length / packing.count
    for (let i = 0; i < packing.count; i++) {
      const scale = packing.carried[i] > 0 ? (values[i] ?? 0) / packing.carried[i] : 0
      for (let k = i * perDisc; k < (i + 1) * perDisc; k += 4) {
        this.shown[k] = packing.contacts[k]
        this.shown[k + 1] = packing.contacts[k + 1]
        this.shown[k + 2] = packing.contacts[k + 2] * scale
        this.shown[k + 3] = packing.contacts[k + 3] * scale
      }
    }
    return this.shown
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    this.renderer.dispose()
    this.canvas.remove()
  }
}

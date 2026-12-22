import { Packing, type PackingOptions } from './packing'
import { createRenderer, type DiscRenderer } from './renderer'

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
  /** Moves the settled packing up against the plate. */
  underPlate?: boolean
  /** Draws these pushes in place of the solved ones, laid out as `Packing.contacts`. */
  contacts?: (packing: Packing) => Float32Array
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
  private readonly renderer: DiscRenderer
  private width = 0
  private height = 0
  private discs = new Float32Array(0)
  private load = 0
  private target = 0
  private light = 0
  private frame = 0
  private last = 0
  private quietFrames = 0
  private visible = false
  private readonly observer: IntersectionObserver

  /** Adds a canvas that fills `host`. */
  constructor(host: HTMLElement, options: SceneOptions) {
    this.options = options
    this.renderer = createRenderer(() => this.paint())
    this.canvas = this.renderer.canvas
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
    this.canvas.setAttribute('aria-hidden', 'true')
    host.prepend(this.canvas)
    this.observer = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting
      if (this.visible) this.wake()
    })
    this.observer.observe(this.canvas)
  }

  /** True when changes should jump to the result. */
  private get still() {
    return stillness.matches || !this.renderer.animates
  }

  /**
   * Builds the packing for a size. Called again when the size changes. The
   * discs start settled, or with `fall` drop into place.
   */
  resize(width: number, height: number, fall = false) {
    if (width === this.width && height === this.height && this.packing) return
    this.width = width
    this.height = height
    const bleed = this.options.bleed ?? 0
    const packing = new Packing(this.options.build(width + bleed * 2, height))
    if (fall && !this.still) packing.lift(height)
    else packing.settle(2.2)
    if (this.options.underPlate) packing.alignTop(10)
    this.packing = packing
    this.discs = new Float32Array(packing.count * 4)
    if (this.still) {
      this.jump()
      return
    }
    packing.load = this.load
    if (this.load > 0) packing.settle(1)
    this.paint()
    this.wake()
  }

  setLoad(load: number, now = false) {
    this.target = load
    if (now || this.still) this.jump()
    else this.wake()
  }

  setLight(light: boolean) {
    this.light = light ? 1 : 0
    this.paint()
  }

  setPointer(pointer: { x: number; y: number; r: number } | null) {
    if (this.still || !this.packing) return
    const bleed = this.options.bleed ?? 0
    this.packing.setPointer(pointer && { ...pointer, x: pointer.x + bleed })
    this.wake()
  }

  /** Redraws, for when what `contacts` returns has changed. */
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
      pixelRatio: this.renderer.animates ? Math.min(2, window.devicePixelRatio || 1) : 1,
      discs,
      contacts: this.options.contacts?.(packing) ?? packing.contacts,
      light: this.light,
      optics: this.options.optics,
      additive: this.options.contacts !== undefined,
    })
    this.options.onFrame?.({ packing, load: this.load })
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.observer.disconnect()
    this.renderer.dispose()
    this.canvas.remove()
  }
}

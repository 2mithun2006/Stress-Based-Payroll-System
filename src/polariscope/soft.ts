import { SLOTS } from './packing'
import type { DiscRenderer, Picture } from './renderer'
import { buildSpectrum, MAX_RETARDATION, OPEN, PLATE } from './spectrum'

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
function smoothstep(from: number, to: number, value: number): number {
  const t = clamp((value - from) / (to - from))
  return t * t * (3 - 2 * t)
}

/** Linear light to screen values, in 1024 steps. */
const ENCODED = Uint8ClampedArray.from({ length: 1024 }, (_, i) => {
  const c = i / 1023
  return 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
})

/**
 * The same picture without WebGL, worked out one pixel at a time. Too slow to
 * animate, but nothing is missing. The comments on the sums are in the shader.
 */
export class SoftRenderer implements DiscRenderer {
  readonly canvas: HTMLCanvasElement
  readonly animates = false
  private readonly context: CanvasRenderingContext2D
  private readonly spectrum = buildSpectrum()

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.context = canvas.getContext('2d')!
  }

  draw({ width, height, pixelRatio, discs, contacts, light, optics, additive }: Picture) {
    const { canvas, context, spectrum } = this
    const across = Math.round(width * pixelRatio)
    const down = Math.round(height * pixelRatio)
    if (canvas.width !== across || canvas.height !== down) {
      canvas.width = across
      canvas.height = down
    }
    if (across === 0 || down === 0) return
    const image = context.createImageData(across, down)
    const rim = light ? [115, 128, 143] : [158, 171, 189]

    for (let i = 0; i < discs.length; i += 4) {
      const radius = discs[i + 2]
      const first = discs[i + 3] * SLOTS * 4
      const centreX = discs[i] * pixelRatio
      const centreY = discs[i + 1] * pixelRatio
      const reach = radius * pixelRatio
      const left = Math.max(0, Math.floor(centreX - reach))
      const right = Math.min(across, Math.ceil(centreX + reach))
      const top = Math.max(0, Math.floor(centreY - reach))
      const bottom = Math.min(down, Math.ceil(centreY + reach))
      const above = new Float32Array(Math.max(0, right - left)).fill(-1)

      for (let row = top; row < bottom; row++) {
        const y = (row + 0.5 - centreY) / reach
        let before = -1
        for (let column = left; column < right; column++) {
          const x = (column + 0.5 - centreX) / reach
          const d = Math.sqrt(x * x + y * y)
          const body = 1 - smoothstep(1 - 1.2 / radius, 1, d)
          if (body === 0) {
            before = -1
            above[column - left] = -1
            continue
          }

          let along = 0
          let across45 = 0
          let sum = 0
          for (let k = first; k < first + SLOTS * 4; k += 4) {
            const push = contacts[k + 2]
            if (push === 0) break
            const nx = contacts[k]
            const ny = contacts[k + 1]
            const shear = contacts[k + 3]
            const rayX = x - nx
            const rayY = y - ny
            const reach2 = Math.max(rayX * rayX + rayY * rayY, 0.0016)
            const force = (-push * nx - shear * ny) * rayX + (-push * ny + shear * nx) * rayY
            const s = ((2 / Math.PI) * force) / reach2
            along += (s * (rayX * rayX - rayY * rayY)) / reach2
            across45 += (s * 2 * rayX * rayY) / reach2
            sum += Math.abs(s)
          }
          const difference = (additive ? sum : Math.hypot(along, across45)) / radius
          let retardation = OPEN * Math.log1p((difference * optics) / OPEN)
          const perPixel =
            (before < 0 ? 0 : Math.abs(retardation - before)) +
            (above[column - left] < 0 ? 0 : Math.abs(retardation - above[column - left]))
          before = retardation
          above[column - left] = retardation

          if (light) retardation = PLATE + 0.5 * retardation
          const at = Math.round(clamp(retardation / MAX_RETARDATION) * (spectrum.width - 1)) * 4
          const blur = smoothstep(140, 420, perPixel)
          const bare = light ? smoothstep(60, 0, retardation - PLATE) : 0
          const edge = 0.55 * smoothstep(1 - 2.6 / radius, 1 - 1.4 / radius, d)
          const pixel = (row * across + column) * 4
          for (let c = 0; c < 3; c++) {
            const seen = mix(mix(spectrum.data[at + c], 0.6, blur), 1, bare)
            image.data[pixel + c] = mix(ENCODED[Math.round(clamp(seen) * 1023)], rim[c], edge)
          }
          image.data[pixel + 3] = 255 * body
        }
      }
    }
    context.putImageData(image, 0, 0)
  }

  dispose() {}
}

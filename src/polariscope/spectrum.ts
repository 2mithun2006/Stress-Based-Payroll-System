/**
 * The colours a clear solid shows between crossed polarisers.
 *
 * Stress makes clear plastic split light into two rays that travel at slightly
 * different speeds. The lag between them (the retardation, in nanometres) sets
 * how much of each wavelength gets through: sin²(π · retardation / wavelength).
 * Summed over daylight this gives the interference scale engineers read stress
 * from: black, grey, white, straw, orange, red, violet, blue, green.
 */

export const MAX_RETARDATION = 3000

/**
 * Stress rises without limit at a contact. A log curve keeps the first bands
 * true to scale and opens up the crowded ones, so they stay readable. This is
 * the retardation where it starts to bend.
 */
export const OPEN = 1100

/**
 * A clear plate in front of the camera adds a fixed lag, which gives the light
 * field: parts with no stress turn white instead of black, and the order of the
 * colours stays the same.
 */
export const PLATE = 255

const SAMPLES = 1024

/** One lobe of the Wyman et al. (2013) fit to the CIE 1931 colour matching curves. */
function lobe(x: number, mean: number, below: number, above: number): number {
  const t = (x - mean) / (x < mean ? below : above)
  return Math.exp(-0.5 * t * t)
}

function colourMatch(nm: number): [number, number, number] {
  return [
    1.056 * lobe(nm, 599.8, 37.9, 31.0) +
      0.362 * lobe(nm, 442.0, 16.0, 26.7) -
      0.065 * lobe(nm, 501.1, 20.4, 26.2),
    0.821 * lobe(nm, 568.8, 46.9, 40.5) + 0.286 * lobe(nm, 530.9, 16.3, 31.1),
    1.217 * lobe(nm, 437.0, 11.8, 36.0) + 0.681 * lobe(nm, 459.0, 26.0, 13.8),
  ]
}

function toLinearSrgb([x, y, z]: number[]): [number, number, number] {
  return [
    3.2406 * x - 1.5372 * y - 0.4986 * z,
    -0.9689 * x + 1.8758 * y + 0.0415 * z,
    0.0557 * x - 0.204 * y + 1.057 * z,
  ]
}

/**
 * Pulls a colour that no screen can show towards grey of the same brightness,
 * until it fits. Clipping the channels instead would shift the hue.
 */
function fitGamut(rgb: [number, number, number]): [number, number, number] {
  const luminance = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
  let keep = 1
  for (const channel of rgb) {
    if (channel < 0) keep = Math.min(keep, luminance / (luminance - channel))
    if (channel > 1) keep = Math.min(keep, (1 - luminance) / (channel - luminance))
  }
  return rgb.map((channel) => luminance + (channel - luminance) * keep) as [number, number, number]
}

/** Linear sRGB for one retardation. */
export function interferenceColour(retardation: number): [number, number, number] {
  const sum = [0, 0, 0]
  const white = [0, 0, 0]
  for (let nm = 380; nm <= 780; nm += 5) {
    const passed = Math.sin((Math.PI * retardation) / nm) ** 2
    const match = colourMatch(nm)
    for (let i = 0; i < 3; i++) {
      sum[i] += match[i] * passed
      white[i] += match[i]
    }
  }
  const rgb = toLinearSrgb(sum)
  const full = toLinearSrgb(white)
  return fitGamut([rgb[0] / full[0], rgb[1] / full[1], rgb[2] / full[2]])
}

/** The scale as RGBA float texels, one row, from no stress to MAX_RETARDATION. */
export function buildSpectrum(): { width: number; data: Float32Array } {
  const data = new Float32Array(SAMPLES * 4)
  for (let i = 0; i < SAMPLES; i++) {
    const [r, g, b] = interferenceColour((i / (SAMPLES - 1)) * MAX_RETARDATION)
    data.set([r, g, b, 1], i * 4)
  }
  return { width: SAMPLES, data }
}

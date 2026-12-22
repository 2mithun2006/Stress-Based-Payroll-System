import { SLOTS } from './packing'
import { SoftRenderer } from './soft'
import { buildSpectrum, MAX_RETARDATION, OPEN, PLATE } from './spectrum'

export interface Picture {
  /** Size in CSS pixels. */
  width: number
  height: number
  pixelRatio: number
  /** Four numbers per disc: centre x, centre y, radius, row in `contacts`. */
  discs: Float32Array
  /** Laid out as `Packing.contacts`. */
  contacts: Float32Array
  /** 0 on a dark field, 1 on a light field. */
  light: number
  /** Retardation in nanometres for one unit of stress. */
  optics: number
  /** Adds contacts up plainly instead of as directions. */
  additive?: boolean
}

export interface DiscRenderer {
  readonly canvas: HTMLCanvasElement
  /** False when it is too slow to redraw on every frame. */
  readonly animates: boolean
  draw(picture: Picture): void
  dispose(): void
}

/**
 * The renderer for this machine, on a canvas of its own. `onRestored` runs when
 * the browser has taken the picture away and given it back, and it needs drawing again.
 */
export function createRenderer(onRestored: () => void): DiscRenderer {
  try {
    return new GlRenderer(document.createElement('canvas'), onRestored)
  } catch {
    return new SoftRenderer(document.createElement('canvas'))
  }
}

/**
 * Draws discs the way a polariscope shows them: each pixel solves the stress
 * from every contact on its disc and looks up the interference colour.
 */

const VERTEX = `#version 300 es
in vec2 corner;
in vec4 disc;
uniform vec2 view;
out vec2 at;
flat out int row;
flat out float radius;
const float REACH = 1.35;
void main() {
  at = corner * REACH;
  row = int(disc.w);
  radius = disc.z;
  vec2 place = (disc.xy + at * disc.z) / view * 2.0 - 1.0;
  gl_Position = vec4(place.x, -place.y, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 at;
flat in int row;
flat in float radius;
out vec4 colour;
uniform sampler2D spectrum;
uniform sampler2D contacts;
uniform float light;     // 0 on a dark field, 1 on a light field
uniform float optics;    // retardation in nanometres for one unit of stress
uniform float additive;  // 1 to add contacts up plainly instead of as directions
const float PI = 3.14159265;
const float OPEN = ${OPEN.toFixed(1)};
const float PLATE = ${PLATE.toFixed(1)};

vec3 encode(vec3 c) {
  return mix(12.92 * c, 1.055 * pow(max(c, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  float d = length(at);
  float px = 1.0 / radius;

  // Each contact pushes along straight rays into the disc (Flamant's solution).
  // Only the difference between the two principal stresses turns the light, so
  // the sum is kept as that difference, with its direction doubled.
  vec2 stress = vec2(0.0);
  float sum = 0.0;
  for (int k = 0; k < ${SLOTS}; k++) {
    vec4 c = texelFetch(contacts, ivec2(k, row), 0);
    if (c.z == 0.0) break;
    vec2 force = -c.z * c.xy + c.w * vec2(-c.y, c.x);
    vec2 ray = at - c.xy;
    float reach2 = max(dot(ray, ray), 0.0016);
    float s = 2.0 / PI * dot(force, ray) / reach2;
    stress += s * vec2(ray.x * ray.x - ray.y * ray.y, 2.0 * ray.x * ray.y) / reach2;
    sum += abs(s);
  }
  float difference = mix(length(stress), sum, additive) / radius;
  float retardation = OPEN * log(1.0 + difference * optics / OPEN);
  float perPixel = fwidth(retardation);
  // White is already part of the way up the scale, so the climb from it is gentler.
  retardation = mix(retardation, PLATE + 0.5 * retardation, light);
  vec3 seen = texture(spectrum, vec2(retardation / ${MAX_RETARDATION.toFixed(1)}, 0.5)).rgb;
  // Bands finer than a pixel average out to half light.
  seen = mix(seen, vec3(0.6), smoothstep(140.0, 420.0, perPixel));
  // With the plate in, no stress is a faint green. Take that out of it.
  seen = mix(seen, vec3(1.0), light * smoothstep(60.0, 0.0, retardation - PLATE));

  float body = 1.0 - smoothstep(1.0 - 1.2 * px, 1.0, d);
  float rim = smoothstep(1.0 - 2.6 * px, 1.0 - 1.4 * px, d) * body;
  vec3 face = encode(clamp(seen, 0.0, 1.0));
  face = mix(face, mix(vec3(0.62, 0.67, 0.74), vec3(0.45, 0.5, 0.56), light), rim * 0.55);

  colour = vec4(face * body, body);
}`

class GlRenderer implements DiscRenderer {
  readonly canvas: HTMLCanvasElement
  readonly animates = true
  private readonly gl: WebGL2RenderingContext
  private readonly uniforms: Record<string, WebGLUniformLocation | null> = {}
  private readonly onRestored: () => void
  private discBuffer: WebGLBuffer | null = null
  private capacity = 0

  constructor(canvas: HTMLCanvasElement, onRestored: () => void) {
    const gl = canvas.getContext('webgl2', { antialias: false })
    if (!gl) throw new Error('WebGL 2 is not available')
    this.canvas = canvas
    this.gl = gl
    this.onRestored = onRestored
    this.setUp()
    canvas.addEventListener('webglcontextlost', this.allowRestore)
    canvas.addEventListener('webglcontextrestored', this.restore)
  }

  private setUp() {
    const { gl } = this
    const program = link(gl)
    gl.useProgram(program)
    for (const name of ['view', 'spectrum', 'contacts', 'light', 'optics', 'additive']) {
      this.uniforms[name] = gl.getUniformLocation(program, name)
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const corner = gl.getAttribLocation(program, 'corner')
    gl.enableVertexAttribArray(corner)
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)

    this.discBuffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.discBuffer)
    const disc = gl.getAttribLocation(program, 'disc')
    gl.enableVertexAttribArray(disc)
    gl.vertexAttribPointer(disc, 4, gl.FLOAT, false, 0, 0)
    gl.vertexAttribDivisor(disc, 1)

    const spectrum = buildSpectrum()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, spectrum.width, 1, 0, gl.RGBA, gl.FLOAT, spectrum.data)
    setFilter(gl, gl.LINEAR)

    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    setFilter(gl, gl.NEAREST)
    this.capacity = 0

    gl.uniform1i(this.uniforms.spectrum, 0)
    gl.uniform1i(this.uniforms.contacts, 1)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  private readonly allowRestore = (event: Event) => event.preventDefault()

  private readonly restore = () => {
    this.setUp()
    this.onRestored()
  }

  draw(scene: Picture) {
    const { gl, canvas } = this
    const width = Math.round(scene.width * scene.pixelRatio)
    const height = Math.round(scene.height * scene.pixelRatio)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    gl.viewport(0, 0, width, height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)

    const count = scene.discs.length / 4
    gl.bindBuffer(gl.ARRAY_BUFFER, this.discBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, scene.discs, gl.DYNAMIC_DRAW)
    if (count !== this.capacity) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, SLOTS, count, 0, gl.RGBA, gl.FLOAT, scene.contacts)
      this.capacity = count
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SLOTS, count, gl.RGBA, gl.FLOAT, scene.contacts)
    }

    gl.uniform2f(this.uniforms.view, scene.width, scene.height)
    gl.uniform1f(this.uniforms.light, scene.light)
    gl.uniform1f(this.uniforms.optics, scene.optics)
    gl.uniform1f(this.uniforms.additive, scene.additive ? 1 : 0)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
  }

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.allowRestore)
    this.canvas.removeEventListener('webglcontextrestored', this.restore)
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

function setFilter(gl: WebGL2RenderingContext, filter: number) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
}

function link(gl: WebGL2RenderingContext): WebGLProgram {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader did not compile')
    }
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? 'Shader did not link')
  }
  return program
}

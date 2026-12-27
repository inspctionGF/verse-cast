import { MAX_BLUR_PINS, type ImageBlur } from '@verse-cast/shared'

/** Copie identique dans apps/control et apps/renderer. */

const KINDS = { gaussian: 0, motion: 1, field: 2, tilt: 3 } as const

const VERTEX = `#version 300 es
uniform bool toScreen;
out vec2 uv;
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
  uv = toScreen ? vec2(corner.x, 1.0 - corner.y) : corner;
}`

/** Un sens à la fois : deux passages donnent un vrai flou gaussien, dont le rayon peut changer d'un pixel à l'autre. */
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D image;
uniform vec2 size;
uniform vec2 axis;
uniform float density;
uniform int kind;
uniform float amount;
uniform vec2 center;
uniform vec2 normal;
uniform float band;
uniform float feather;
uniform vec3 pins[${MAX_BLUR_PINS}];
uniform int pinCount;
in vec2 uv;
out vec4 color;

const int TAPS = 24;

float amountAt(vec2 point) {
  if (kind == 2) {
    float total = 0.0;
    float weights = 0.0;
    for (int i = 0; i < pinCount; i++) {
      vec2 gap = point - pins[i].xy;
      float weight = 1.0 / (dot(gap, gap) + 1.0);
      total += pins[i].z * weight;
      weights += weight;
    }
    return total / weights;
  }
  if (kind == 3) {
    float away = abs(dot(point - center, normal)) - band * 0.5;
    return amount * smoothstep(0.0, max(feather, 1.0), away);
  }
  return amount;
}

void main() {
  float radius = amountAt(uv * size);
  if (radius < 0.25) {
    color = textureLod(image, uv, 0.0);
    return;
  }
  float reach = kind == 1 ? radius * 0.5 : radius * 2.6;
  float stride = reach / float(TAPS);
  float level = max(0.0, log2(stride * density));
  vec4 sum = vec4(0.0);
  float weights = 0.0;
  for (int i = -TAPS; i <= TAPS; i++) {
    float offset = float(i) * stride;
    float weight = kind == 1 ? 1.0 : exp(-0.5 * offset * offset / (radius * radius));
    sum += textureLod(image, uv + axis * offset / size, level) * weight;
    weights += weight;
  }
  color = sum / weights;
}`

export interface BlurFrame {
  /** Image déjà cadrée. */
  source: HTMLCanvasElement
  /** Taille dans la page : les longueurs du flou s'y rapportent. */
  width: number
  height: number
  blur: ImageBlur
}

type Paint = (frame: BlurFrame) => HTMLCanvasElement

function createPainter(): Paint | null {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [type, code] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('[verse-cast] Flou indisponible :', gl.getProgramInfoLog(program))
    return null
  }
  gl.useProgram(program)
  gl.bindVertexArray(gl.createVertexArray())
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  const at = (name: string) => gl.getUniformLocation(program, name)
  const uniforms = {
    toScreen: at('toScreen'),
    size: at('size'),
    axis: at('axis'),
    density: at('density'),
    kind: at('kind'),
    amount: at('amount'),
    center: at('center'),
    normal: at('normal'),
    band: at('band'),
    feather: at('feather'),
    pins: at('pins'),
    pinCount: at('pinCount'),
  }
  const createTexture = () => {
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }
  const picture = createTexture()
  const halfway = createTexture()
  const buffer = gl.createFramebuffer()
  let halfwaySize = ''

  const draw = (axisX: number, axisY: number, toScreen: boolean) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, toScreen ? null : buffer)
    gl.uniform1i(uniforms.toScreen, Number(toScreen))
    gl.uniform2f(uniforms.axis, axisX, axisY)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  return ({ source, width, height, blur }) => {
    if (gl.isContextLost()) throw new Error('Contexte graphique perdu.')
    const { width: pixelWidth, height: pixelHeight } = source
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) Object.assign(canvas, { width: pixelWidth, height: pixelHeight })
    const angle = 'angle' in blur ? (blur.angle * Math.PI) / 180 : 0
    gl.viewport(0, 0, pixelWidth, pixelHeight)
    gl.uniform2f(uniforms.size, width, height)
    gl.uniform1f(uniforms.density, pixelWidth / width)
    gl.uniform1i(uniforms.kind, KINDS[blur.type])
    if (blur.type === 'field') {
      const pins = blur.pins.slice(0, MAX_BLUR_PINS)
      gl.uniform1i(uniforms.pinCount, pins.length)
      gl.uniform3fv(uniforms.pins, pins.flatMap((pin) => [pin.x * width, pin.y * height, pin.amount]))
    } else {
      gl.uniform1f(uniforms.amount, blur.amount)
    }
    if (blur.type === 'tilt') {
      gl.uniform2f(uniforms.center, blur.x * width, blur.y * height)
      gl.uniform2f(uniforms.normal, Math.sin(angle), Math.cos(angle))
      gl.uniform1f(uniforms.band, blur.band)
      gl.uniform1f(uniforms.feather, blur.feather)
    }

    gl.bindTexture(gl.TEXTURE_2D, picture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.generateMipmap(gl.TEXTURE_2D)
    if (blur.type === 'motion') {
      draw(Math.cos(angle), -Math.sin(angle), true)
      return canvas
    }
    if (halfwaySize !== `${pixelWidth}x${pixelHeight}`) {
      halfwaySize = `${pixelWidth}x${pixelHeight}`
      gl.bindTexture(gl.TEXTURE_2D, halfway)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pixelWidth, pixelHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, halfway, 0)
      gl.bindTexture(gl.TEXTURE_2D, picture)
    }
    draw(1, 0, false)
    gl.bindTexture(gl.TEXTURE_2D, halfway)
    gl.generateMipmap(gl.TEXTURE_2D)
    draw(0, 1, true)
    return canvas
  }
}

let painter: Paint | null | undefined

/** Un seul contexte graphique pour toutes les images : un navigateur en limite le nombre. `null` : flou impossible ici. */
export function paintBlur(frame: BlurFrame): HTMLCanvasElement | null {
  if (painter === undefined) painter = createPainter()
  try {
    return painter?.(frame) ?? null
  } catch (error) {
    console.error(error)
    painter = undefined
    return null
  }
}

/*
 * The air drawn into the smARTvalve, as smoke: the counterpart of the jet in smoke.ts.
 *
 * A field of smoke on the GPU (WebGL2) that is carried along by a known flow: air from below and
 * from the sides spirals into the valve's inlet at the centre of the canvas, faster as it gets
 * closer, with fine turbulence so it frays into wisps. Smoke enters in uneven streaks on an arc
 * around the inlet and disappears into it. Because it is one continuous field (not separate
 * puffs), it reads as smoke, and it is drawn with the same look as the jet.
 *
 * The flow is given, not solved (no pressure solve is needed for a simple inflow), which keeps
 * this cheap. `open` is how far the valve is open: it sets how fast the air moves and how much
 * smoke comes in. Without float render targets createIntake() returns null: no smoke.
 */

export type Intake = {
  resize(cssWidth: number, cssHeight: number, pixelRatio: number): void;
  /** Advance by dt seconds with the valve `open` (0 closed, 1 fully open, more is possible). */
  step(dt: number, open: number): void;
  draw(): void;
  dispose(): void;
};

/** How the inflow behaves and looks. Lengths are in canvas heights; the inlet is the centre. */
const LOOK = {
  /** Speed of the air a tenth of a canvas height from the inlet, valve fully open (heights/s). */
  speed: 0.95,
  /** How much the air turns around the inlet on its way in (0 = straight in). */
  whirl: 0.5,
  /** Fine turbulence that frays the smoke. */
  turbulence: 0.16,
  /** Smoke added on the arc (density per second), valve fully open. */
  rate: 3.4,
  /** How fast the smoke thins out (per second), and how much faster with the valve closed. */
  fade: 0.7,
  closedFade: 2.4,
  /** Opacity of the smoke when drawn, and the most it may hide. */
  density: 1.5,
  maxOpacity: 0.55,
};

const VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 fragColor;
uniform float uAspect;
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
/** Position relative to the inlet, in canvas heights. */
vec2 fromInlet() {
  vec2 p = vUv - vec2(0.5);
  p.x *= uAspect;
  return p;
}
`;

const SHADERS = {
  /** Carry the smoke along the inflow, add new smoke on the arc, let it vanish into the inlet. */
  step: `${HEAD}
uniform sampler2D uSmoke;
uniform float uDt;
uniform float uOpen;
uniform float uTime;
uniform float uSpeed;
uniform float uWhirl;
uniform float uTurbulence;
uniform float uRate;
uniform float uFade;
vec2 swirl(vec2 p) {
  const float e = 0.08;
  float dy = noise(p + vec2(0.0, e)) - noise(p - vec2(0.0, e));
  float dx = noise(p + vec2(e, 0.0)) - noise(p - vec2(e, 0.0));
  return vec2(dy, -dx) / (2.0 * e);
}
void main() {
  vec2 p = fromInlet();
  float r = length(p) + 0.0001;
  vec2 inward = -p / r;
  vec2 around = vec2(-inward.y, inward.x);
  // Air into a small opening: the closer, the faster.
  float speed = uSpeed * uOpen * 0.1 / max(r, 0.035);
  vec2 velocity = (inward + uWhirl * around) * speed;
  vec2 s = swirl(p * 7.0 + vec2(0.0, uTime * 0.5)) + 0.6 * swirl(p * 16.0 + vec2(uTime * 0.6, 0.0));
  velocity += s * uTurbulence * (0.4 + speed);
  vec2 from = vUv - uDt * vec2(velocity.x / uAspect, velocity.y);
  float smoke = texture(uSmoke, from).x / (1.0 + uFade * uDt);

  // New smoke: on an arc below and beside the inlet, in streaks that come and go.
  float angle = atan(p.y, p.x);
  float below = smoothstep(0.35, -0.2, p.y / r);
  float arc = smoothstep(0.24, 0.36, r) * (1.0 - smoothstep(0.38, 0.47, r));
  // Thin threads with gaps between them, not an even fan: smoke is stringy.
  float threads = pow(noise(vec2(angle * 5.0, uTime * 0.6)), 3.0) * 3.2;
  float fine = pow(noise(vec2(angle * 14.0 + 5.0, uTime * 1.1 + r * 6.0)), 2.0) * 1.2;
  float streaks = threads * (0.35 + fine);
  smoke += arc * below * streaks * uRate * uOpen * uDt;

  // Gone into the inlet, and drained at the edge of the canvas.
  smoke *= smoothstep(0.02, 0.07, r);
  float border = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  smoke *= mix(0.85, 1.0, smoothstep(0.0, 0.05, border));
  fragColor = vec4(smoke, 0.0, 0.0, 1.0);
}`,

  /** The same look as the jet: cool where thin, white where thick, a soft relief, soft edges. */
  draw: `${HEAD}
uniform sampler2D uSmoke;
uniform vec2 uTexel;
uniform float uDensity;
uniform float uMaxOpacity;
void main() {
  float d = max(texture(uSmoke, vUv).x, 0.0);
  float l = texture(uSmoke, vUv - vec2(uTexel.x, 0.0)).x;
  float r = texture(uSmoke, vUv + vec2(uTexel.x, 0.0)).x;
  float t = texture(uSmoke, vUv + vec2(0.0, uTexel.y)).x;
  float b = texture(uSmoke, vUv - vec2(0.0, uTexel.y)).x;
  vec3 normal = normalize(vec3(l - r, b - t, 0.3));
  float lit = clamp(dot(normal, normalize(vec3(-0.45, 0.55, 0.7))), 0.0, 1.0);
  float thickness = d * uDensity;
  float alpha = uMaxOpacity * (1.0 - exp(-thickness));
  vec3 color = mix(vec3(0.7, 0.78, 0.92), vec3(1.0), smoothstep(0.0, 1.2, thickness));
  color *= mix(0.78, 1.06, lit);
  // No visible edge: the smoke fades out away from the inlet.
  alpha *= 1.0 - smoothstep(0.34, 0.49, length(fromInlet()));
  fragColor = vec4(color * alpha, alpha);
}`,
} as const;

type Target = {
  texture: WebGLTexture;
  framebuffer: WebGLFramebuffer;
  width: number;
  height: number;
};
type Program = {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation>;
};

export function createIntake(canvas: HTMLCanvasElement): Intake | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
  });
  if (!gl) return null;
  if (
    !gl.getExtension("EXT_color_buffer_float") &&
    !gl.getExtension("EXT_color_buffer_half_float")
  )
    return null;

  const shaders: WebGLShader[] = [];
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("no shader");
    shaders.push(shader);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(shader) || "shader");
    return shader;
  };

  const programs = {} as Record<keyof typeof SHADERS, Program>;
  try {
    const vertex = compile(gl.VERTEX_SHADER, VERTEX);
    for (const name of Object.keys(SHADERS) as (keyof typeof SHADERS)[]) {
      const program = gl.createProgram();
      if (!program) throw new Error("no program");
      gl.attachShader(program, vertex);
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, SHADERS[name]));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw new Error(gl.getProgramInfoLog(program) || "program");
      const uniforms: Record<string, WebGLUniformLocation> = {};
      const count = gl.getProgramParameter(
        program,
        gl.ACTIVE_UNIFORMS,
      ) as number;
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(program, i);
        const location = info && gl.getUniformLocation(program, info.name);
        if (info && location) uniforms[info.name] = location;
      }
      programs[name] = { program, uniforms };
    }
  } catch (error) {
    if (process.env.NODE_ENV !== "production")
      console.warn("[intake] shader setup failed:", error);
    return null;
  }

  const quad = gl.createBuffer();
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const createTarget = (width: number, height: number): Target => {
    const texture = gl.createTexture();
    const framebuffer = gl.createFramebuffer();
    if (!texture || !framebuffer) throw new Error("no target");
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA16F,
      width,
      height,
      0,
      gl.RGBA,
      gl.HALF_FLOAT,
      null,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0,
    );
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw new Error("float target not supported");
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, framebuffer, width, height };
  };

  let read: Target | null = null;
  let write: Target | null = null;
  const drop = () => {
    for (const target of [read, write]) {
      if (!target) continue;
      gl.deleteTexture(target.texture);
      gl.deleteFramebuffer(target.framebuffer);
    }
    read = write = null;
  };

  let time = 0;
  let broken = false;

  return {
    resize(cssWidth, cssHeight, pixelRatio) {
      if (broken || cssWidth < 2 || cssHeight < 2) return;
      const scale = Math.min(pixelRatio || 1, 2);
      const width = Math.max(2, Math.round(cssWidth * scale));
      const height = Math.max(2, Math.round(cssHeight * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const smokeHeight = Math.min(
        448,
        Math.max(192, Math.round(cssHeight * 1.5)),
      );
      const smokeWidth = Math.max(
        8,
        Math.round((smokeHeight * cssWidth) / cssHeight),
      );
      if (read && read.width === smokeWidth && read.height === smokeHeight)
        return;
      try {
        drop();
        read = createTarget(smokeWidth, smokeHeight);
        write = createTarget(smokeWidth, smokeHeight);
      } catch (error) {
        if (process.env.NODE_ENV !== "production")
          console.warn("[intake] no float render targets:", error);
        drop();
        broken = true;
      }
    },

    step(dt, open) {
      if (broken || !read || !write) return;
      if (!(dt > 0) || !Number.isFinite(dt) || !Number.isFinite(open)) return;
      time += dt;
      const valve = Math.min(Math.max(open, 0), 1.4);
      const { uniforms, program } = programs.step;
      gl.disable(gl.BLEND);
      gl.bindVertexArray(vao);
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, read.texture);
      gl.uniform1i(uniforms.uSmoke ?? null, 0);
      gl.uniform1f(uniforms.uAspect ?? null, read.width / read.height);
      gl.uniform1f(uniforms.uDt ?? null, dt);
      gl.uniform1f(uniforms.uOpen ?? null, valve);
      gl.uniform1f(uniforms.uTime ?? null, time);
      gl.uniform1f(uniforms.uSpeed ?? null, LOOK.speed);
      gl.uniform1f(uniforms.uWhirl ?? null, LOOK.whirl);
      gl.uniform1f(uniforms.uTurbulence ?? null, LOOK.turbulence);
      gl.uniform1f(uniforms.uRate ?? null, LOOK.rate);
      // With the valve closed nothing moves, and what is left thins out quickly.
      gl.uniform1f(
        uniforms.uFade ?? null,
        LOOK.fade + LOOK.closedFade * (1 - Math.min(valve, 1)),
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, write.framebuffer);
      gl.viewport(0, 0, write.width, write.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      [read, write] = [write, read];
    },

    draw() {
      if (broken || !read) return;
      const { uniforms, program } = programs.draw;
      gl.disable(gl.BLEND);
      gl.bindVertexArray(vao);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, read.texture);
      gl.uniform1i(uniforms.uSmoke ?? null, 0);
      gl.uniform1f(uniforms.uAspect ?? null, read.width / read.height);
      gl.uniform2f(
        uniforms.uTexel ?? null,
        1.5 / read.width,
        1.5 / read.height,
      );
      gl.uniform1f(uniforms.uDensity ?? null, LOOK.density);
      gl.uniform1f(uniforms.uMaxOpacity ?? null, LOOK.maxOpacity);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },

    dispose() {
      drop();
      for (const name of Object.keys(programs) as (keyof typeof SHADERS)[])
        gl.deleteProgram(programs[name].program);
      for (const shader of shaders) gl.deleteShader(shader);
      gl.deleteBuffer(quad);
      gl.deleteVertexArray(vao);
    },
  };
}

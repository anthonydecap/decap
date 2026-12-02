/*
 * Live smoke for the pipe on the smARTvalve page: a jet of air made visible, like a CO2 jet,
 * driven by how far the valve is open. A small fluid simulation that runs on the GPU.
 *
 * Not a particle effect. The air is simulated on a grid (velocity, pressure, smoke density) with
 * the "stable fluids" method that real-time smoke in games uses. Every frame the solver
 *   1. blows air in at the mouth of the pipe, as hard as the valve is open,
 *   2. adds vorticity confinement (keeps the turbulence alive) and a little buoyancy,
 *   3. makes the flow incompressible (pressure solve),
 *   4. carries the velocity and the smoke along with the flow (advection),
 *   5. fills the jet with fresh smoke at the mouth.
 * The smoke thins out fast, as CO2 fog does, so the jet answers the valve at once: its height
 * and density show the valve's opening from moment to moment. The smoke density is drawn as
 * soft, lit smoke on a transparent background, so the canvas can sit between the two pipe images.
 *
 * Plain WebGL2, no library: this page does not have to load three.js for it. It needs float
 * render targets (every current browser has them); without them createSmoke() returns null and
 * there is simply no smoke.
 */

export type SmokeEmitter = {
  /** Centre of the mouth, 0-1 from the left of the canvas. */
  x: number;
  /** Centre of the mouth, 0-1 from the BOTTOM of the canvas. */
  y: number;
  /** Half the width of the mouth, as a fraction of the canvas height. */
  halfWidth: number;
};

export type Smoke = {
  /** Size of the canvas on the page (CSS pixels). Changing it restarts the smoke. */
  resize(cssWidth: number, cssHeight: number, pixelRatio: number): void;
  setEmitter(emitter: SmokeEmitter): void;
  /**
   * Advance the simulation by dt seconds. `power` is how far the valve is open: 0 closed, 1 fully
   * open (the pressure the pipe is voiced at), above 1 more than that.
   */
  step(dt: number, power: number): void;
  /** Draw the current smoke to the canvas. */
  draw(): void;
  dispose(): void;
};

/** How the jet behaves and looks. Speeds are in canvas heights per second. */
const LOOK = {
  /** Speed of the air at the mouth with the valve fully open. */
  jet: 2.6,
  /**
   * The core of the jet: how far up (with the valve fully open) the air keeps the speed it left
   * the mouth with, before the jet breaks up. This is what makes it a jet under pressure, not
   * a puff: the smoke shoots through the core and only then billows out.
   */
  core: 0.42,
  /** How firmly the air in the core is held at that speed (0-1 per step). */
  hold: 0.5,
  /** How fast the jet widens as it rises: it is a cone (0.26 is a half-angle of about 15 degrees). */
  spread: 0.26,
  /** How uneven the air leaves the mouth (speed and direction): what makes the jet turbulent. */
  roughness: 0.26,
  /** Upward pull on the smoke. Small: the jet rises on its own force, not because it is warm. */
  buoyancy: 0.03,
  /** Vorticity confinement: how strongly small curls are kept alive. */
  curl: 6,
  /** How fast the air comes to rest (per second). */
  airFade: 0.9,
  /** How fast the smoke thins out (per second). High, like CO2 fog: the jet follows the valve. */
  smokeFade: 2.3,
  /**
   * Extra thinning for smoke that no longer rises (per second). CO2 fog that falls still or curls
   * away from the jet is gone at once, while the rising core stays: this keeps it a jet instead
   * of a mushroom cloud that lingers.
   */
  calmFade: 5,
  /** Density of the smoke at the mouth with the valve fully open. */
  amount: 2.2,
  /** Opacity of the smoke when drawn. */
  density: 1.9,
  /** The smoke never hides more than this much of what is behind it. */
  maxOpacity: 0.9,
  /** Fine turbulence that frays the edge of the jet. */
  turbulence: 0.2,
  /** The valve can go beyond fully open (a smARTvalve can); this is as far as the jet follows. */
  maxPower: 1.4,
  pressureIterations: 24,
};

const VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPosition;
uniform vec2 uTexel;
out vec2 vUv;
out vec2 vL;
out vec2 vR;
out vec2 vT;
out vec2 vB;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  vL = vUv - vec2(uTexel.x, 0.0);
  vR = vUv + vec2(uTexel.x, 0.0);
  vT = vUv + vec2(0.0, uTexel.y);
  vB = vUv - vec2(0.0, uTexel.y);
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
in vec2 vL;
in vec2 vR;
in vec2 vT;
in vec2 vB;
out vec4 fragColor;
`;

const NOISE = `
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
`;

/**
 * The mouth: flat across its width, soft in height. It reaches up as far as the jet travels in
 * one step (uReach), so a fast jet leaves as one unbroken column instead of a row of puffs.
 * p is relative to the mouth, in canvas heights.
 */
const MOUTH = `
uniform vec2 uPoint;
uniform float uAspect;
uniform vec2 uSize;
uniform float uReach;
vec2 mouthSpace() {
  vec2 p = vUv - uPoint;
  p.x *= uAspect;
  return p;
}
float mouthMask(vec2 p) {
  float across = abs(p.x) / uSize.x;
  float beyond = p.y - clamp(p.y, 0.0, uReach);
  return exp(-across * across * across * across) * exp(-0.5 * (beyond * beyond) / (uSize.y * uSize.y));
}
`;

const SHADERS = {
  /**
   * Blow air in at the mouth: the velocity there is set to the jet's, and held near it in the
   * core above the mouth. The air is rough: its speed and direction differ across the jet and
   * from moment to moment, which is what breaks the jet up into turbulence further on.
   */
  emitVelocity: `${HEAD}${NOISE}${MOUTH}
uniform sampler2D uTarget;
uniform vec2 uJet;
uniform float uSpread;
uniform float uRoughness;
uniform float uCore;
uniform float uHold;
uniform float uTime;
void main() {
  vec2 p = mouthSpace();
  // The jet is a cone: it widens as it rises, and slows down as it widens.
  float widen = 1.0 + uSpread * max(p.y, 0.0) / uSize.x;
  float across = p.x / (uSize.x * widen);
  float profile = exp(-across * across * across * across);
  // The unevenness travels up with the jet, so it is carried along instead of standing still.
  float push = 1.0 + uRoughness * (noise(vec2(across * 2.5 + 3.0, uTime * 11.0 - p.y * 9.0)) - 0.5);
  float sideways = uSpread * across + uRoughness * (noise(vec2(across * 3.0 + 9.0, uTime * 8.0 - p.y * 7.0)) - 0.5);
  vec2 jet = (uJet * push + vec2(sideways * length(uJet), 0.0)) / sqrt(widen);
  // At the mouth the air is the jet. In the core above it, it is held close to the jet.
  float core = uCore > 0.0 && p.y > 0.0 ? uHold * profile * (1.0 - smoothstep(0.0, uCore, p.y)) : 0.0;
  vec2 velocity = texture(uTarget, vUv).xy;
  fragColor = vec4(mix(velocity, jet, clamp(max(mouthMask(p), core), 0.0, 1.0)), 0.0, 1.0);
}`,

  /** Fill the jet with smoke at the mouth, in uneven streaks so it reads as a jet, not a slab. */
  emitSmoke: `${HEAD}${NOISE}${MOUTH}
uniform sampler2D uTarget;
uniform float uAmount;
uniform float uTime;
void main() {
  vec2 p = mouthSpace();
  float across = p.x / uSize.x;
  float streaks = 0.55 + 0.4 * noise(vec2(across * 2.2 + 7.0, uTime * 4.0)) + 0.3 * noise(vec2(across * 6.0, uTime * 9.0 + 3.0));
  float smoke = max(texture(uTarget, vUv).x, mouthMask(p) * streaks * uAmount);
  fragColor = vec4(smoke, 0.0, 0.0, 1.0);
}`,

  curl: `${HEAD}
uniform sampler2D uVelocity;
void main() {
  float l = texture(uVelocity, vL).y;
  float r = texture(uVelocity, vR).y;
  float t = texture(uVelocity, vT).x;
  float b = texture(uVelocity, vB).x;
  fragColor = vec4(0.5 * (r - l - t + b), 0.0, 0.0, 1.0);
}`,

  /** Vorticity confinement (pushes the flow around its own curls) and buoyancy. */
  forces: `${HEAD}
uniform sampler2D uVelocity;
uniform sampler2D uCurl;
uniform sampler2D uSmoke;
uniform float uCurlStrength;
uniform float uBuoyancy;
uniform float uDt;
void main() {
  float l = texture(uCurl, vL).x;
  float r = texture(uCurl, vR).x;
  float t = texture(uCurl, vT).x;
  float b = texture(uCurl, vB).x;
  float c = texture(uCurl, vUv).x;
  vec2 slope = 0.5 * vec2(abs(r) - abs(l), abs(t) - abs(b));
  slope /= length(slope) + 0.0001;
  vec2 velocity = texture(uVelocity, vUv).xy;
  velocity += uCurlStrength * c * vec2(slope.y, -slope.x) * uDt;
  velocity.y += uBuoyancy * texture(uSmoke, vUv).x * uDt;
  fragColor = vec4(clamp(velocity, -1500.0, 1500.0), 0.0, 1.0);
}`,

  divergence: `${HEAD}
uniform sampler2D uVelocity;
void main() {
  float l = texture(uVelocity, vL).x;
  float r = texture(uVelocity, vR).x;
  float t = texture(uVelocity, vT).y;
  float b = texture(uVelocity, vB).y;
  fragColor = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
}`,

  /** One Jacobi step of the pressure solve. Outside the canvas the pressure is 0: open air. */
  pressure: `${HEAD}
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
void main() {
  float l = vL.x < 0.0 ? 0.0 : texture(uPressure, vL).x;
  float r = vR.x > 1.0 ? 0.0 : texture(uPressure, vR).x;
  float t = vT.y > 1.0 ? 0.0 : texture(uPressure, vT).x;
  float b = vB.y < 0.0 ? 0.0 : texture(uPressure, vB).x;
  fragColor = vec4((l + r + b + t - texture(uDivergence, vUv).x) * 0.25, 0.0, 0.0, 1.0);
}`,

  /** Subtract the pressure slope: what is left of the flow neither piles up nor thins out. */
  project: `${HEAD}
uniform sampler2D uPressure;
uniform sampler2D uVelocity;
void main() {
  float l = vL.x < 0.0 ? 0.0 : texture(uPressure, vL).x;
  float r = vR.x > 1.0 ? 0.0 : texture(uPressure, vR).x;
  float t = vT.y > 1.0 ? 0.0 : texture(uPressure, vT).x;
  float b = vB.y < 0.0 ? 0.0 : texture(uPressure, vB).x;
  fragColor = vec4(texture(uVelocity, vUv).xy - 0.5 * vec2(r - l, t - b), 0.0, 1.0);
}`,

  /**
   * Carry a field along with the flow (look back along the velocity). For the smoke some fine
   * turbulence is added, stronger where the air is fast, so the edge of the jet frays; its
   * pattern travels up with the jet (uScroll). Smoke that no longer rises thins out faster. Near
   * the edge of the canvas everything drains away, so nothing piles up there.
   */
  advect: `${HEAD}${NOISE}
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 uSimTexel;
uniform float uDt;
uniform float uFade;
uniform float uCalm;
uniform float uDrain;
uniform float uTurbulence;
uniform float uTime;
uniform float uScroll;
uniform float uAspect;
vec2 swirl(vec2 p) {
  const float e = 0.08;
  float dy = noise(p + vec2(0.0, e)) - noise(p - vec2(0.0, e));
  float dx = noise(p + vec2(e, 0.0)) - noise(p - vec2(e, 0.0));
  return vec2(dy, -dx) / (2.0 * e);
}
void main() {
  vec2 velocity = texture(uVelocity, vUv).xy;
  vec2 from = vUv - uDt * velocity * uSimTexel;
  if (uTurbulence > 0.0) {
    vec2 q = vec2(vUv.x * uAspect, vUv.y - uScroll);
    vec2 s = swirl(q * 11.0 + vec2(0.0, uTime * 0.4)) + 0.6 * swirl(q * 26.0 + vec2(uTime * 0.7, 0.0));
    s.x /= uAspect;
    float moving = clamp(length(velocity * uSimTexel) * 1.1, 0.05, 1.6);
    from -= uDt * uTurbulence * moving * s;
  }
  // Smoke that no longer rises (it fell still, or curls away sideways or back down) fades faster
  // than smoke in the rising core. Upward speed in canvas heights per second.
  float fade = uFade + uCalm * (1.0 - smoothstep(0.0, 0.6, velocity.y * uSimTexel.y));
  vec4 value = texture(uSource, from) / (1.0 + fade * uDt);
  float border = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  fragColor = value * mix(1.0 - uDrain, 1.0, smoothstep(0.0, 0.05, border));
}`,

  /**
   * Draw the smoke: opacity from its density, a cool tint where it is thin and white where it is
   * thick, a soft relief lit from the upper left, and a fade towards the canvas edges.
   * Premultiplied alpha, transparent where there is no smoke.
   */
  draw: `${HEAD}
uniform sampler2D uSmoke;
uniform float uDensity;
uniform float uMaxOpacity;
void main() {
  float d = max(texture(uSmoke, vUv).x, 0.0);
  float l = texture(uSmoke, vL).x;
  float r = texture(uSmoke, vR).x;
  float t = texture(uSmoke, vT).x;
  float b = texture(uSmoke, vB).x;
  vec3 normal = normalize(vec3(l - r, b - t, 0.3));
  float lit = clamp(dot(normal, normalize(vec3(-0.45, 0.55, 0.7))), 0.0, 1.0);
  float thickness = d * uDensity;
  float alpha = uMaxOpacity * (1.0 - exp(-thickness));
  vec3 color = mix(vec3(0.7, 0.78, 0.92), vec3(1.0), smoothstep(0.0, 1.2, thickness));
  color *= mix(0.78, 1.06, lit);
  alpha *= smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x) * smoothstep(1.0, 0.72, vUv.y) * smoothstep(0.0, 0.05, vUv.y);
  fragColor = vec4(color * alpha, alpha);
}`,
} as const;

type Target = {
  texture: WebGLTexture;
  framebuffer: WebGLFramebuffer;
  width: number;
  height: number;
};
type Pair = { read: Target; write: Target };
type Program = {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation>;
};

export function createSmoke(canvas: HTMLCanvasElement): Smoke | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
  });
  if (!gl) return null;
  // Half-float render targets: the simulation needs negative and fractional values.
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
      console.warn("[smoke] shader setup failed:", error);
    return null;
  }

  // One quad that covers the whole target; every pass is a full-screen shader.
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
  const deleteTarget = (target: Target) => {
    gl.deleteTexture(target.texture);
    gl.deleteFramebuffer(target.framebuffer);
  };

  // The fields. Velocity, smoke and pressure are read and written each pass, so they come in pairs.
  let velocity: Pair | null = null;
  let smoke: Pair | null = null;
  let pressure: Pair | null = null;
  let divergence: Target | null = null;
  let curl: Target | null = null;
  const dropFields = () => {
    for (const pair of [velocity, smoke, pressure]) {
      if (!pair) continue;
      deleteTarget(pair.read);
      deleteTarget(pair.write);
    }
    if (divergence) deleteTarget(divergence);
    if (curl) deleteTarget(curl);
    velocity = smoke = pressure = null;
    divergence = curl = null;
  };

  let emitter: SmokeEmitter = { x: 0.5, y: 0.2, halfWidth: 0.05 };
  let time = 0;
  let scroll = 0; // how far the fine turbulence has travelled up with the jet
  let broken = false;

  let active: Program = programs.draw;
  const begin = (program: Program) => {
    active = program;
    gl.useProgram(program.program);
  };
  const at = (name: string) => active.uniforms[name] ?? null;
  const sampler = (name: string, unit: number, target: Target) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, target.texture);
    gl.uniform1i(at(name), unit);
  };
  const renderTo = (target: Target) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.viewport(0, 0, target.width, target.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const swap = (pair: Pair) => {
    const read = pair.read;
    pair.read = pair.write;
    pair.write = read;
  };

  return {
    resize(cssWidth, cssHeight, pixelRatio) {
      if (broken || cssWidth < 2 || cssHeight < 2) return;
      // The canvas itself: sharp enough for soft smoke, never huge.
      const scale = Math.min(
        pixelRatio || 1,
        2,
        1600 / Math.max(cssWidth, cssHeight),
      );
      const width = Math.max(2, Math.round(cssWidth * scale));
      const height = Math.max(2, Math.round(cssHeight * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      // The air on a coarse grid, the smoke on a finer one (that is what keeps it crisp).
      const aspect = cssWidth / cssHeight;
      const simHeight = cssHeight < 300 ? 112 : 176;
      const simWidth = Math.max(8, Math.round(simHeight * aspect));
      const smokeHeight = Math.min(
        640,
        Math.max(256, Math.round(cssHeight * 1.4)),
      );
      const smokeWidth = Math.max(8, Math.round(smokeHeight * aspect));
      if (
        velocity &&
        smoke &&
        velocity.read.width === simWidth &&
        velocity.read.height === simHeight &&
        smoke.read.width === smokeWidth &&
        smoke.read.height === smokeHeight
      )
        return;
      try {
        dropFields();
        velocity = {
          read: createTarget(simWidth, simHeight),
          write: createTarget(simWidth, simHeight),
        };
        pressure = {
          read: createTarget(simWidth, simHeight),
          write: createTarget(simWidth, simHeight),
        };
        divergence = createTarget(simWidth, simHeight);
        curl = createTarget(simWidth, simHeight);
        smoke = {
          read: createTarget(smokeWidth, smokeHeight),
          write: createTarget(smokeWidth, smokeHeight),
        };
      } catch (error) {
        if (process.env.NODE_ENV !== "production")
          console.warn("[smoke] no float render targets:", error);
        dropFields();
        broken = true;
      }
    },

    setEmitter(next) {
      emitter = next;
    },

    step(dt, power) {
      if (broken || !velocity || !smoke || !pressure || !divergence || !curl)
        return;
      // One bad number would stay in the simulation for good (it spreads through every field), so
      // a step with a time or a valve opening that is not a real number is skipped.
      if (!(dt > 0) || !Number.isFinite(dt) || !Number.isFinite(power)) return;
      time += dt;
      gl.disable(gl.BLEND);
      gl.bindVertexArray(vao);

      const grid = velocity.read;
      const texelX = 1 / grid.width;
      const texelY = 1 / grid.height;
      const aspect = grid.width / grid.height;

      // The valve sets the jet: how fast the air leaves the mouth and how dense the smoke is.
      const open = Math.min(Math.max(power, 0), LOOK.maxPower);
      // A half-open valve still gives a clear jet: speed and density fall off more slowly
      // than the opening.
      const speed = LOOK.jet * Math.pow(open, 0.7); // canvas heights per second
      const amount = open > 0.01 ? LOOK.amount * Math.pow(open, 0.5) : 0;
      // A jet under pressure goes straight, but never perfectly: it wanders a few degrees and
      // trembles, which keeps its head from being a neat, symmetric mushroom.
      const tremble =
        0.05 * Math.sin(1.1 * time + 0.7) +
        0.035 * Math.sin(2.7 * time + 2.1) +
        0.02 * Math.sin(7.3 * time) +
        0.012 * Math.sin(17.1 * time + 1);
      // The mouth is at least a few grid cells high, or the grid could not hold the jet.
      const mouthHeight = Math.max(emitter.halfWidth * 0.22, 1.6 / grid.height);
      // How far the jet travels in this step: the mouth reaches that far up (see MOUTH).
      const reach = speed * dt;
      // The fine turbulence travels up with the jet, at about half its speed.
      scroll = (scroll + 0.5 * speed * dt) % 64;

      const mouth = () => {
        gl.uniform2f(at("uPoint"), emitter.x, emitter.y);
        gl.uniform1f(at("uAspect"), aspect);
        gl.uniform2f(at("uSize"), emitter.halfWidth, mouthHeight);
        gl.uniform1f(at("uReach"), reach);
        gl.uniform1f(at("uTime"), time);
      };

      begin(programs.emitVelocity);
      sampler("uTarget", 0, velocity.read);
      mouth();
      gl.uniform2f(
        at("uJet"),
        Math.sin(tremble) * speed * grid.height,
        Math.cos(tremble) * speed * grid.height,
      );
      gl.uniform1f(at("uSpread"), LOOK.spread);
      gl.uniform1f(at("uRoughness"), LOOK.roughness);
      gl.uniform1f(
        at("uCore"),
        open > 0.02 ? LOOK.core * Math.min(open, 1.2) : 0,
      );
      gl.uniform1f(at("uHold"), LOOK.hold);
      renderTo(velocity.write);
      swap(velocity);

      begin(programs.curl);
      gl.uniform2f(at("uTexel"), texelX, texelY);
      sampler("uVelocity", 0, velocity.read);
      renderTo(curl);

      begin(programs.forces);
      gl.uniform2f(at("uTexel"), texelX, texelY);
      sampler("uVelocity", 0, velocity.read);
      sampler("uCurl", 1, curl);
      sampler("uSmoke", 2, smoke.read);
      gl.uniform1f(at("uCurlStrength"), LOOK.curl);
      gl.uniform1f(at("uBuoyancy"), LOOK.buoyancy * grid.height);
      gl.uniform1f(at("uDt"), dt);
      renderTo(velocity.write);
      swap(velocity);

      begin(programs.divergence);
      gl.uniform2f(at("uTexel"), texelX, texelY);
      sampler("uVelocity", 0, velocity.read);
      renderTo(divergence);

      // The pressure of the previous frame is a good first guess; a number of sweeps refine it.
      begin(programs.pressure);
      gl.uniform2f(at("uTexel"), texelX, texelY);
      sampler("uDivergence", 1, divergence);
      for (let i = 0; i < LOOK.pressureIterations; i++) {
        sampler("uPressure", 0, pressure.read);
        renderTo(pressure.write);
        swap(pressure);
      }

      begin(programs.project);
      gl.uniform2f(at("uTexel"), texelX, texelY);
      sampler("uPressure", 0, pressure.read);
      sampler("uVelocity", 1, velocity.read);
      renderTo(velocity.write);
      swap(velocity);

      begin(programs.advect);
      gl.uniform2f(at("uSimTexel"), texelX, texelY);
      gl.uniform1f(at("uDt"), dt);
      gl.uniform1f(at("uTime"), time);
      gl.uniform1f(at("uScroll"), scroll);
      gl.uniform1f(at("uAspect"), aspect);
      sampler("uVelocity", 0, velocity.read);
      sampler("uSource", 1, velocity.read);
      gl.uniform1f(at("uFade"), LOOK.airFade);
      gl.uniform1f(at("uCalm"), 0);
      gl.uniform1f(at("uDrain"), 0.1);
      gl.uniform1f(at("uTurbulence"), 0);
      renderTo(velocity.write);
      swap(velocity);

      sampler("uVelocity", 0, velocity.read);
      sampler("uSource", 1, smoke.read);
      gl.uniform1f(at("uFade"), LOOK.smokeFade);
      gl.uniform1f(at("uCalm"), LOOK.calmFade);
      gl.uniform1f(at("uDrain"), 0.12);
      gl.uniform1f(at("uTurbulence"), LOOK.turbulence);
      renderTo(smoke.write);
      swap(smoke);

      // Last, so the jet is full of smoke right down to the mouth when it is drawn.
      if (amount > 0) {
        begin(programs.emitSmoke);
        sampler("uTarget", 0, smoke.read);
        mouth();
        gl.uniform1f(at("uAmount"), amount);
        renderTo(smoke.write);
        swap(smoke);
      }
    },

    draw() {
      if (broken || !smoke) return;
      gl.disable(gl.BLEND);
      gl.bindVertexArray(vao);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      begin(programs.draw);
      // The relief is read a little wider than one texel, which keeps it smooth.
      gl.uniform2f(
        at("uTexel"),
        1.5 / smoke.read.width,
        1.5 / smoke.read.height,
      );
      sampler("uSmoke", 0, smoke.read);
      gl.uniform1f(at("uDensity"), LOOK.density);
      gl.uniform1f(at("uMaxOpacity"), LOOK.maxOpacity);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },

    dispose() {
      dropFields();
      for (const name of Object.keys(programs) as (keyof typeof SHADERS)[])
        gl.deleteProgram(programs[name].program);
      for (const shader of shaders) gl.deleteShader(shader);
      gl.deleteBuffer(quad);
      gl.deleteVertexArray(vao);
    },
  };
}

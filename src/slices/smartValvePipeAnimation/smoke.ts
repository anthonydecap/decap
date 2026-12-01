/*
 * Live smoke for the pipe on the smARTvalve page: a small fluid simulation that runs on the GPU.
 *
 * Not a particle effect. The air is simulated on a grid (velocity, pressure, smoke density) with
 * the "stable fluids" method that real-time smoke in games uses. Every frame the solver
 *   1. blows air and smoke in at the mouth of the pipe (the emitter),
 *   2. adds buoyancy (smoke rises) and vorticity confinement (keeps the curls alive),
 *   3. makes the flow incompressible (pressure solve),
 *   4. carries the velocity and the smoke along with the flow (advection).
 * The smoke density is then drawn as soft, lit smoke on a transparent background, so the canvas
 * can sit between the two pipe images.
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
  /** Advance the simulation by dt seconds. */
  step(dt: number): void;
  /** Draw the current smoke to the canvas. */
  draw(): void;
  dispose(): void;
};

/** How the smoke behaves and looks. Speeds are in canvas heights per second. */
const LOOK = {
  /** Speed of the air at the mouth. */
  jet: 0.42,
  /** How much the jet fans out across the mouth. */
  spread: 0.45,
  /** Upward pull on the smoke. */
  buoyancy: 0.2,
  /** Vorticity confinement: how strongly small curls are kept alive. */
  curl: 9,
  /** How fast the air comes to rest (per second). */
  airFade: 0.25,
  /** How fast the smoke thins out (per second). */
  smokeFade: 0.3,
  /** Smoke added at the mouth (density per second). */
  rate: 16,
  /** Opacity of the smoke when drawn. */
  density: 1.25,
  /** The smoke never hides more than this much of what is behind it (the pipe stays visible). */
  maxOpacity: 0.72,
  /** Fine turbulence that frays the smoke into wisps. */
  turbulence: 0.03,
  pressureIterations: 22,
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

/** The mouth: flat across its width, soft in height. p is relative to the mouth, in canvas heights. */
const MOUTH = `
uniform vec2 uPoint;
uniform float uAspect;
uniform vec2 uSize;
vec2 mouthSpace() {
  vec2 p = vUv - uPoint;
  p.x *= uAspect;
  return p;
}
float mouthMask(vec2 p) {
  float across = abs(p.x) / uSize.x;
  return exp(-across * across * across * across) * exp(-0.5 * (p.y * p.y) / (uSize.y * uSize.y));
}
`;

const SHADERS = {
  /** Blow air in at the mouth: the velocity there is pulled to the jet's velocity. */
  emitVelocity: `${HEAD}${MOUTH}
uniform sampler2D uTarget;
uniform vec2 uJet;
uniform float uSpread;
void main() {
  vec2 p = mouthSpace();
  vec2 jet = uJet + vec2(uSpread * length(uJet) * p.x / uSize.x, 0.0);
  vec2 velocity = texture(uTarget, vUv).xy;
  fragColor = vec4(mix(velocity, jet, clamp(mouthMask(p), 0.0, 1.0)), 0.0, 1.0);
}`,

  /** Add smoke at the mouth, in uneven streaks so it leaves as threads, not as one slab. */
  emitSmoke: `${HEAD}${NOISE}${MOUTH}
uniform sampler2D uTarget;
uniform float uRate;
uniform float uDt;
uniform float uTime;
void main() {
  vec2 p = mouthSpace();
  float across = p.x / uSize.x;
  float streaks = 0.25 + 0.75 * noise(vec2(across * 2.2 + 7.0, uTime * 1.3)) + 0.45 * noise(vec2(across * 6.0, uTime * 2.6 + 3.0));
  float smoke = texture(uTarget, vUv).x + mouthMask(p) * streaks * uRate * uDt;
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

  /** Vorticity confinement (pushes the flow around its own curls) and buoyancy (smoke rises). */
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
  fragColor = vec4(clamp(velocity, -600.0, 600.0), 0.0, 1.0);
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
   * Carry a field along with the flow (look back along the velocity). For the smoke a little
   * fine turbulence is added, so it frays into wisps instead of staying a smooth blob. Near the
   * edge of the canvas everything drains away, so nothing piles up there.
   */
  advect: `${HEAD}${NOISE}
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 uSimTexel;
uniform float uDt;
uniform float uFade;
uniform float uDrain;
uniform float uTurbulence;
uniform float uTime;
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
    vec2 q = vec2(vUv.x * uAspect, vUv.y);
    vec2 s = swirl(q * 9.0 + vec2(0.0, -uTime * 0.55)) + 0.5 * swirl(q * 22.0 + vec2(uTime * 0.35, -uTime * 1.1));
    s.x /= uAspect;
    // Stronger where the air moves, nearly still where it rests.
    float moving = 0.25 + 0.75 * clamp(length(velocity * uSimTexel) * 6.0, 0.0, 1.0);
    from -= uDt * uTurbulence * moving * s;
  }
  vec4 value = texture(uSource, from) / (1.0 + uFade * uDt);
  float border = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  fragColor = value * mix(1.0 - uDrain, 1.0, smoothstep(0.0, 0.05, border));
}`,

  /**
   * Draw the smoke: opacity from its density, a cool tint where it is thin and near white where
   * it is thick, a soft relief lit from the upper left, and a fade towards the canvas edges.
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
  vec3 color = mix(vec3(0.68, 0.77, 0.92), vec3(0.98, 0.97, 0.95), smoothstep(0.0, 1.3, thickness));
  color *= mix(0.74, 1.05, lit);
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
      const simHeight = cssHeight < 300 ? 96 : 120;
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

    step(dt) {
      if (broken || !velocity || !smoke || !pressure || !divergence || !curl)
        return;
      time += dt;
      gl.disable(gl.BLEND);
      gl.bindVertexArray(vao);

      const grid = velocity.read;
      const texelX = 1 / grid.width;
      const texelY = 1 / grid.height;
      const aspect = grid.width / grid.height;

      // The jet at the mouth: it sways slowly from side to side with a quicker wobble on top,
      // breathes a little and now and then pushes harder, so the smoke never repeats itself.
      const sway =
        0.3 * Math.sin(0.37 * time + 1.3) +
        0.2 * Math.sin(1.31 * time) +
        0.1 * Math.sin(3.3 * time + 0.6);
      const breath =
        0.86 + 0.14 * Math.sin(0.9 * time + 2) * Math.sin(0.23 * time);
      const gust = Math.max(0, Math.sin(0.41 * time + 0.5)) ** 6;
      const speed = LOOK.jet * grid.height * (breath + 0.25 * gust);
      // The mouth is at least a few grid cells high, or the grid could not hold the jet.
      const mouthHeight = Math.max(emitter.halfWidth * 0.22, 1.6 / grid.height);

      begin(programs.emitVelocity);
      sampler("uTarget", 0, velocity.read);
      gl.uniform2f(at("uPoint"), emitter.x, emitter.y);
      gl.uniform1f(at("uAspect"), aspect);
      gl.uniform2f(at("uSize"), emitter.halfWidth, mouthHeight);
      gl.uniform2f(at("uJet"), Math.sin(sway) * speed, Math.cos(sway) * speed);
      gl.uniform1f(at("uSpread"), LOOK.spread);
      renderTo(velocity.write);
      swap(velocity);

      begin(programs.emitSmoke);
      sampler("uTarget", 0, smoke.read);
      gl.uniform2f(at("uPoint"), emitter.x, emitter.y);
      gl.uniform1f(at("uAspect"), aspect);
      gl.uniform2f(at("uSize"), emitter.halfWidth, mouthHeight);
      gl.uniform1f(
        at("uRate"),
        LOOK.rate * (0.85 + 0.15 * Math.sin(0.6 * time) + 0.35 * gust),
      );
      gl.uniform1f(at("uDt"), dt);
      gl.uniform1f(at("uTime"), time);
      renderTo(smoke.write);
      swap(smoke);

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
      gl.uniform1f(at("uAspect"), aspect);
      sampler("uVelocity", 0, velocity.read);
      sampler("uSource", 1, velocity.read);
      gl.uniform1f(at("uFade"), LOOK.airFade);
      gl.uniform1f(at("uDrain"), 0.1);
      gl.uniform1f(at("uTurbulence"), 0);
      renderTo(velocity.write);
      swap(velocity);

      sampler("uVelocity", 0, velocity.read);
      sampler("uSource", 1, smoke.read);
      gl.uniform1f(at("uFade"), LOOK.smokeFade);
      gl.uniform1f(at("uDrain"), 0.12);
      gl.uniform1f(at("uTurbulence"), LOOK.turbulence);
      renderTo(smoke.write);
      swap(smoke);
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

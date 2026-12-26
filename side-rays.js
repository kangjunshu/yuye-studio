(() => {
  "use strict";

  const PIXEL_BUDGET = 2.0e6;
  const TAU = Math.PI * 2;

  const VERTEX = `#version 300 es
const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
}`;

  const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uBlend;
uniform float uIntensity;
uniform float uSpread;
uniform float uDensity;
uniform float uSharpness;
uniform float uFalloff;
uniform float uGlow;
uniform float uSaturation;
uniform float uDust;
uniform float uOpacity;
uniform float uReveal;
uniform float uLight;
uniform vec3 uFrame;
uniform float uAim;
uniform vec3 uFocus;
uniform float uSway;
out vec4 fragColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
}

float shafts(float u, float t, float seed, float aa) {
  float sway = (0.4 * sin(t * 0.31 + seed) + 0.24 * sin(t * 0.17 + seed * 2.3)) * uSway;
  float n = 0.7 * noise(vec2(u + sway + seed, t * 0.3)) + 0.3 * noise(vec2(u * 2.4 + sway * 1.5 + seed * 1.7, t * 0.45 + 3.0));
  float width = mix(0.5, 0.1, uSharpness);
  float s = mix(smoothstep(0.5 - width, 0.5 + width, n), 0.5, aa);
  return mix(0.05, 1.0, s);
}

float motes(vec2 p, float cell, float t, float seed) {
  p += vec2(t * 0.021, -t * 0.013) + seed * 7.31;
  vec2 grid = p / cell;
  vec2 id = floor(grid);
  vec2 f = grid - id;
  float h = hash(id + seed);
  if (h > 0.5) return 0.0;
  vec2 center = 0.25 + 0.5 * vec2(hash(id + 1.7 + seed), hash(id + 3.1 + seed));
  center += 0.1 * vec2(sin(t * 0.7 + h * 31.0), cos(t * 0.6 + h * 23.0));
  float size = mix(0.035, 0.09, hash(id + 5.3 + seed));
  float edge = length(fwidth(grid)) * 0.7;
  float twinkle = 0.55 + 0.45 * sin(t * 1.9 + h * 41.0);
  return (1.0 - smoothstep(size - edge, size + edge, length(f - center))) * twinkle;
}

void main() {
  float aspect = uResolution.x / uResolution.y;
  vec2 q = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
  if (uFrame.x > 0.5) q.x = -q.x;
  if (uFrame.y > 0.5) q.y = -q.y;
  vec2 source = uFrame.z > 0.5 ? vec2(aspect * 0.5 + 0.42, 0.3) : vec2(aspect * 0.5 + 0.1, 0.62);
  float heading = (uFrame.z > 0.5 ? 3.42 : -2.48) + uAim + 0.035 * sin(uTime * 0.21) * uSway;
  vec2 v = q - source;
  float r = length(v);
  float angle = mod(atan(v.y, v.x) - heading + 3.14159265, 6.28318531) - 3.14159265;
  float t = uTime;
  float u = angle * uDensity;
  float aa = smoothstep(0.12, 0.45, fwidth(u));
  float offset = uSpread * 0.22;
  float fanA = exp(-pow((angle + offset) / uSpread, 2.0) * 1.4);
  float fanB = exp(-pow((angle - offset) / (uSpread * 1.15), 2.0) * 1.4);
  float focus = 1.0 + uFocus.z * exp(-pow((angle - uFocus.x) / uFocus.y, 2.0));
  float lightA = fanA * shafts(u, t, 0.0, aa) * focus;
  float lightB = fanB * shafts(u * 0.83, t * 0.6, 17.0, aa) * focus;
  float reach = 1.0 / (1.0 + pow(r / 0.4, uFalloff));
  vec3 glowColor = mix(uColorA, uColorB, uBlend);
  vec3 light = (uColorA * lightA * (1.0 - uBlend) + uColorB * lightB * uBlend) * 2.0 * reach;
  light += glowColor * uGlow * exp(-pow(r / 0.4, 2.0));
  if (uDust > 0.0) {
    float sparkle = motes(q, 0.06, t, 0.0) + 0.7 * motes(q, 0.038, t * 0.8, 9.0);
    light += mix(glowColor, vec3(1.0), 0.6) * sparkle * (lightA + lightB) * reach * uDust * 2.5;
  }
  light *= uIntensity * (1.0 - smoothstep(uReveal * 2.6 - 0.45, uReveal * 2.6, r)) * smoothstep(0.0, 0.35, uReveal);
  float gray = dot(light, vec3(0.2126, 0.7152, 0.0722));
  light = max(mix(vec3(gray), light, uSaturation), 0.0);
  float peak = max(light.r, max(light.g, light.b));
  float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  if (uLight > 0.5) {
    vec3 ink = pow(light / max(peak, 1e-4), vec3(2.0)) * 0.75;
    float alpha = clamp(pow(1.0 - exp(-peak * 2.6), 2.5) * 0.9 * uOpacity + grain, 0.0, 1.0);
    fragColor = vec4(pow(ink, vec3(1.0 / 2.2)) * alpha, alpha);
    return;
  }
  float mapped = 1.0 - exp(-peak);
  vec3 tone = light * (mapped / max(peak, 1e-4));
  tone = mix(tone, vec3(mapped), smoothstep(0.7, 1.0, mapped) * 0.55);
  vec3 shown = clamp(tone * uOpacity, 0.0, 1.0);
  float alpha = max(shown.r, max(shown.g, shown.b));
  vec3 color = clamp(shown * alpha + grain, 0.0, 1.0);
  fragColor = vec4(min(color, vec3(alpha)), alpha);
}`;

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const wrapAngle = (angle) => ((((angle + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  const lerp = (a, b, t) => a + (b - a) * t;

  function toColors(rgb) {
    const [r, g, b] = rgb.map((c) => clamp(c / 255, 0, 1));
    // Soft neutral studio highlight tinted ~35% toward category RGB
    const colorA = [lerp(1, r, 0.35), lerp(1, g, 0.35), lerp(1, b, 0.35)];
    // Brightened category tint for volumetric fill
    const colorB = [lerp(r, 1, 0.16), lerp(g, 1, 0.16), lerp(b, 1, 0.16)];
    return { colorA, colorB };
  }

  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error("[SideRays]", gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function link(gl) {
    const v = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const f = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = v && f ? gl.createProgram() : null;
    if (!v || !f || !program) {
      if (v) gl.deleteShader(v);
      if (f) gl.deleteShader(f);
      return null;
    }
    gl.attachShader(program, v);
    gl.attachShader(program, f);
    gl.linkProgram(program);
    gl.deleteShader(v);
    gl.deleteShader(f);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("[SideRays]", gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return null;
    }
    const uniforms = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(program, i);
      if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
    }
    return { program, uniforms };
  }

  let targetRGB = [56, 152, 255];
  let curA = toColors(targetRGB).colorA.slice();
  let curB = toColors(targetRGB).colorB.slice();
  let lightMode = document.documentElement.dataset.mode === "light";
  let wakeFn = null;

  const api = {
    setColorRGB(rgb) {
      if (!Array.isArray(rgb) || rgb.length < 3) return;
      targetRGB = rgb.slice(0, 3);
      wakeFn?.();
    },
    setLightMode(isLight) {
      lightMode = Boolean(isLight);
      wakeFn?.();
    },
  };
  window.yuyeSideRays = api;

  function boot() {
    const container = document.getElementById("gear");
    const canvas = document.getElementById("side-rays");
    if (!container || !canvas) return;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    const shader = gl ? link(gl) : null;
    if (!gl || !shader) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = matchMedia("(pointer: fine)").matches;
    const vao = gl.createVertexArray();
    const size = { width: 1, height: 1 };
    const pointer = { x: 0, y: 0, inside: false };
    const aim = { value: 0, velocity: 0 };
    const focus = { angle: 0, strength: 0 };
    const frameOrigin = { flipX: 0, flipY: 0, side: 0 }; // top-right

    let time = 18.4;
    let reveal = reduced ? 1 : 0;
    let raf = 0;
    let last = 0;
    let visible = true;
    let pageVisible = document.visibilityState !== "hidden";
    let lost = false;
    let resizePending = true;

    function applyResize() {
      const rect = container.getBoundingClientRect();
      const cssW = Math.max(1, rect.width);
      const cssH = Math.max(1, rect.height);
      const maxRatio = innerWidth < 700 ? 1.5 : 2;
      const ratio = Math.min(devicePixelRatio || 1, maxRatio, Math.sqrt(PIXEL_BUDGET / (cssW * cssH)));
      const w = Math.max(1, Math.round(cssW * ratio));
      const h = Math.max(1, Math.round(cssH * ratio));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      size.width = cssW;
      size.height = cssH;
    }

    function pointerAngle() {
      const x = (pointer.x - size.width / 2) / size.height;
      const y = (size.height / 2 - pointer.y) / size.height;
      const aspect = size.width / size.height;
      const sx = aspect * 0.5 + 0.1;
      const sy = 0.62;
      return wrapAngle(Math.atan2(y - sy, x - sx) - -2.48);
    }

    function render(now) {
      raf = 0;
      if (resizePending) {
        resizePending = false;
        applyResize();
      }
      if (lost) return;

      const dt = clamp((now - last) / 1000 || 0, 0, 0.05);
      last = Math.max(last, now);

      const speed = 1.25 * 0.4;
      const spread = 2.05 * 0.225;
      const density = 4.8;
      const sharpness = 0.48;
      const falloff = 1.28;
      const glow = 0.78 * 1.2;
      const saturation = 0.96;
      const blend = 0.58;
      const intensity = (lightMode ? 1.05 : 1.42) * 0.75;
      const opacity = lightMode ? 0.34 : 0.84;
      const dust = lightMode ? 0 : 0.16;
      const mouseInfluence = 0.34;

      if (!reduced) time += dt * speed;
      if (reveal < 1) reveal = Math.min(1, reveal + dt / 1.4);

      const target = toColors(targetRGB);
      const colorEase = reduced ? 1 : 1 - Math.exp(-dt * 4.2);
      for (let i = 0; i < 3; i++) {
        curA[i] += (target.colorA[i] - curA[i]) * colorEase;
        curB[i] += (target.colorB[i] - curB[i]) * colorEase;
      }

      const tracking = finePointer && pointer.inside && !reduced;
      const pointed = tracking ? pointerAngle() : 0;
      const aimTarget = tracking ? clamp(pointed, -spread, spread) * mouseInfluence : 0;
      const focusTarget = tracking ? mouseInfluence : 0;
      const ease = 1 - Math.exp(-dt * 6);
      if (tracking) {
        focus.angle += (clamp(pointed - aim.value, -spread * 1.5, spread * 1.5) - focus.angle) * ease;
      }
      focus.strength += (focusTarget - focus.strength) * ease;
      const stiffness = 18;
      const damping = 2 * Math.sqrt(stiffness);
      aim.velocity += ((aimTarget - aim.value) * stiffness - aim.velocity * damping) * dt;
      aim.value += aim.velocity * dt;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(shader.program);
      gl.bindVertexArray(vao);
      const u = shader.uniforms;
      gl.uniform2f(u.uResolution, canvas.width, canvas.height);
      gl.uniform1f(u.uTime, time);
      gl.uniform3f(u.uColorA, curA[0], curA[1], curA[2]);
      gl.uniform3f(u.uColorB, curB[0], curB[1], curB[2]);
      gl.uniform1f(u.uBlend, blend);
      gl.uniform1f(u.uIntensity, intensity);
      gl.uniform1f(u.uSpread, spread);
      gl.uniform1f(u.uDensity, density);
      gl.uniform1f(u.uSharpness, sharpness);
      gl.uniform1f(u.uFalloff, falloff);
      gl.uniform1f(u.uGlow, glow);
      gl.uniform1f(u.uSaturation, saturation);
      gl.uniform1f(u.uDust, dust);
      gl.uniform1f(u.uOpacity, opacity);
      gl.uniform1f(u.uReveal, 1 - Math.pow(1 - reveal, 3));
      gl.uniform1f(u.uLight, lightMode ? 1 : 0);
      gl.uniform3f(u.uFrame, frameOrigin.flipX, frameOrigin.flipY, frameOrigin.side);
      gl.uniform1f(u.uAim, aim.value);
      gl.uniform3f(u.uFocus, focus.angle, Math.max(0.06, spread * 0.25), focus.strength * 1.4);
      gl.uniform1f(u.uSway, reduced ? 0 : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      const settling =
        Math.abs(aimTarget - aim.value) > 1e-4 ||
        Math.abs(aim.velocity) > 1e-4 ||
        Math.abs(focusTarget - focus.strength) > 1e-3 ||
        Math.abs(target.colorA[0] - curA[0]) > 1e-3 ||
        Math.abs(target.colorB[2] - curB[2]) > 1e-3;

      if ((!reduced || reveal < 1 || settling) && visible && pageVisible) {
        raf = requestAnimationFrame(render);
      }
    }

    function wake() {
      if (raf || lost || !visible || !pageVisible) return;
      last = performance.now();
      raf = requestAnimationFrame(render);
    }
    wakeFn = wake;

    if (finePointer) {
      addEventListener(
        "pointermove",
        (e) => {
          const rect = container.getBoundingClientRect();
          pointer.x = e.clientX - rect.left;
          pointer.y = e.clientY - rect.top;
          pointer.inside =
            e.clientX >= rect.left &&
            e.clientX <= rect.right &&
            e.clientY >= rect.top &&
            e.clientY <= rect.bottom;
          wake();
        },
        { passive: true },
      );
      document.documentElement.addEventListener("pointerleave", () => {
        pointer.inside = false;
        wake();
      });
    }

    const ro = new ResizeObserver(() => {
      resizePending = true;
      wake();
    });
    ro.observe(container);

    const io = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      wake();
    });
    io.observe(container);

    document.addEventListener("visibilitychange", () => {
      pageVisible = document.visibilityState !== "hidden";
      wake();
    });

    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      lost = true;
      cancelAnimationFrame(raf);
      raf = 0;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      lost = false;
      resizePending = true;
      wake();
    });

    applyResize();
    wake();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();

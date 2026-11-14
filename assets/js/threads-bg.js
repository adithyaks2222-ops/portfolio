/**
 * Threads Background — Vanilla JS + WebGL2
 * Ported from the React Bits "Threads" component by DavidHDev (reactbits.dev)
 * MIT License — Attribution preserved.
 *
 * Usage:
 *   ThreadsBG.init('#contact', { color: '#E8E5DC', accentColor: '#F26A21', ... })
 *   ThreadsBG.destroy(document.querySelector('#contact'))
 */
(function (global) {
  'use strict';

  // ─── Vertex shader: draws each thread as an instanced triangle strip ───────
  const LINE_VERTEX = `#version 300 es
precision highp float;
in vec2 aPoint;
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uFrame;
uniform float uAmplitude;
uniform float uDistance;
uniform vec2 uMouse;
uniform float uCount;
uniform float uThickness;
uniform float uSoftness;
uniform float uWaves;
uniform float uSplit;
uniform float uFray;
uniform float uSeed;
uniform vec2 uTurn;
uniform vec4 uPart;
uniform float uTaper;
out float vEdge;
out float vBand;
out float vDraw;
out float vAlpha;
out float vIndex;

float Perlin2D(vec2 P) {
  vec2 Pi = floor(P);
  vec4 Pf_Pfmin1 = P.xyxy - vec4(Pi, Pi + 1.0);
  vec4 Pt = vec4(Pi.xy, Pi.xy + 1.0);
  Pt = Pt - floor(Pt * (1.0 / 71.0)) * 71.0;
  Pt += vec2(26.0, 161.0).xyxy;
  Pt *= Pt;
  Pt = Pt.xzxz * Pt.yyww;
  vec4 hash_x = fract(Pt * (1.0 / 951.135664));
  vec4 hash_y = fract(Pt * (1.0 / 642.949883));
  vec4 grad_x = hash_x - 0.49999;
  vec4 grad_y = hash_y - 0.49999;
  vec4 grad_results = inversesqrt(grad_x * grad_x + grad_y * grad_y) *
    (grad_x * Pf_Pfmin1.xzxz + grad_y * Pf_Pfmin1.yyww);
  grad_results *= 1.4142135623730950;
  vec2 blend = Pf_Pfmin1.xy * Pf_Pfmin1.xy * Pf_Pfmin1.xy *
    (Pf_Pfmin1.xy * (Pf_Pfmin1.xy * 6.0 - 15.0) + 10.0);
  vec4 blend2 = vec4(blend, vec2(1.0 - blend));
  return dot(grad_results, blend2.zxzx * blend2.wwyy);
}

void main() {
  float perc = float(gl_InstanceID) / uCount;
  float x = aPoint.x;
  float pixel = 1.0 / max(uResolution.x, uResolution.y);
  float splitPoint = uSplit + perc * uFray;
  float amplitudeNormal = smoothstep(splitPoint, max(0.7, splitPoint + 0.2), x);
  float finalAmplitude = amplitudeNormal * 0.5 * uAmplitude * (1.0 + (uMouse.y - 0.5) * 0.2);
  float timeScaled = uTime / 10.0 + (uMouse.x - 0.5);
  float blur = smoothstep(splitPoint, splitPoint + 0.05, x) * perc;
  float xnoise = mix(
    Perlin2D(vec2(timeScaled * 2.5 + uSeed, (x * uWaves + perc) * 2.5)),
    Perlin2D(vec2(timeScaled * 3.5 + uSeed, (x * uWaves + timeScaled) * 3.5)) / 1.5,
    x * 0.3
  );
  float y = 0.5 + (perc - 0.5) * uDistance + xnoise / 2.0 * finalAmplitude;
  vec2 local = vec2((x - 0.5) * uFrame.x, (y - 0.5) * uFrame.y);
  if (uPart.z > 0.0) {
    vec2 delta = local - uPart.xy;
    float reach = uPart.w;
    float pull = exp(-dot(delta, delta) / (reach * reach));
    local.y += delta.y * pull * uPart.z;
  }
  float width = 7.0 * uThickness * pixel * (1.0 - perc);
  float band = (width / 2.0 + 10.0 * uSoftness * pixel * blur) * uFrame.y;
  float draw = max(band, 1.0);
  local.y += aPoint.y * draw;
  vec2 turned = vec2(local.x * uTurn.x - local.y * uTurn.y, local.x * uTurn.y + local.y * uTurn.x);
  gl_Position = vec4(turned / (uResolution * 0.5), 0.0, 1.0);
  vEdge  = aPoint.y * draw;
  vBand  = band;
  vDraw  = draw;
  vAlpha = 1.0 - smoothstep(0.0, 1.0, pow(perc, 0.3)) * uTaper;
  vIndex = perc;
}`;

  // ─── Fragment shader: anti-aliased thread coverage ─────────────────────────
  const LINE_FRAGMENT = `#version 300 es
precision highp float;
in float vEdge;
in float vBand;
in float vDraw;
in float vAlpha;
in float vIndex;
uniform vec3 uColor;
uniform vec3 uAccent;
out vec4 outColor;
void main() {
  float coverage = (1.0 - smoothstep(0.0, vDraw, abs(vEdge))) * (vBand / vDraw) * vAlpha;
  outColor = vec4(mix(uColor, uAccent, vIndex) * coverage, coverage);
}`;

  // ─── Screen-pass vertex shader (full-screen triangle) ─────────────────────
  const SCREEN_VERTEX = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

  // ─── Screen-pass fragment shader: composites threads + fade + opacity ──────
  const SCREEN_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uLines;
uniform vec2 uResolution;
uniform float uFade;
uniform float uOpacity;
uniform float uCurve;
out vec4 outColor;

float smootherstep(float edge, float x) {
  float t = clamp(x / edge, 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

void main() {
  vec4 lines = texture(uLines, vUv);
  float alpha = lines.a;
  vec3 color = alpha > 0.0001 ? lines.rgb / alpha : vec3(0.0);
  float mask = uOpacity;
  if (uFade > 0.0) {
    vec2 px   = vUv * uResolution;
    float edge = uFade * min(uResolution.x, uResolution.y) * 0.5;
    mask *= smootherstep(edge, px.x) * smootherstep(edge, uResolution.x - px.x);
    mask *= smootherstep(edge, px.y) * smootherstep(edge, uResolution.y - px.y);
  }
  outColor = vec4(color * pow(alpha, uCurve), alpha) * mask;
}`;

  const MAX_RENDER_DIM = 1920;

  // ─── Helpers ───────────────────────────────────────────────────────────────
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return sh;
    console.error('[ThreadsBG] Shader compile error:', gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }

  function linkProgram(gl, vertSrc, fragSrc) {
    const vs = compile(gl, gl.VERTEX_SHADER, vertSrc);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fragSrc);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) return null;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (gl.getProgramParameter(prog, gl.LINK_STATUS)) return prog;
    console.error('[ThreadsBG] Program link error:', gl.getProgramInfoLog(prog));
    gl.deleteProgram(prog);
    return null;
  }

  function locate(gl, prog, names) {
    const out = {};
    for (const n of names) out[n] = gl.getUniformLocation(prog, n);
    return out;
  }

  // Convert CSS color string or [r,g,b] array (0–1) to [r,g,b] (0–1)
  const _probe = document.createElement('canvas');
  _probe.width = _probe.height = 1;
  const _ctx = _probe.getContext('2d', { willReadFrequently: true });

  function toRgb(value) {
    if (Array.isArray(value)) return [0, 1, 2].map(i => clamp(Number(value[i] ?? 1), 0, 1));
    if (!_ctx) return [1, 1, 1];
    _ctx.clearRect(0, 0, 1, 1);
    _ctx.fillStyle = '#fff';
    _ctx.fillStyle = String(value);
    _ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = _ctx.getImageData(0, 0, 1, 1).data;
    return [r / 255, g / 255, b / 255];
  }

  // ─── Defaults (matching React Bits defaults) ───────────────────────────────
  const DEFAULTS = {
    color: [1, 1, 1],
    accentColor: null,            // null → same as color
    amplitude: 1.7,
    distance: 0.4,
    enableMouseInteraction: false,
    lineCount: 90,
    thickness: 0.6,
    softness: 1.3,
    speed: 0.6,
    waves: 1.05,
    split: 0.04,
    fray: 0.5,
    angle: 25,
    seed: 0,
    parting: 0,
    taper: 0.85,
    brightness: 1.4,
    fade: 0,
    opacity: 1,
    paused: false
  };

  // ─── Main init ─────────────────────────────────────────────────────────────
  function init(selectorOrEl, userOpts) {
    const container = typeof selectorOrEl === 'string'
      ? document.querySelector(selectorOrEl)
      : selectorOrEl;

    if (!container) return;
    if (container._threadsBG) return; // already initialised

    const opts = Object.assign({}, DEFAULTS, userOpts || {});

    // Sanitise option values (matching React component clamping)
    opts.lineCount  = clamp(Math.round(opts.lineCount), 1, 400);
    opts.thickness  = Math.max(0, opts.thickness);
    opts.softness   = Math.max(0, opts.softness);
    opts.waves      = Math.max(0, opts.waves);
    opts.split      = clamp(opts.split, 0, 1);
    opts.fray       = clamp(opts.fray, 0, 1);
    opts.parting    = clamp(opts.parting, 0, 1);
    opts.taper      = clamp(opts.taper, 0, 1);
    opts.brightness = clamp(opts.brightness, 0.25, 2);
    opts.fade       = clamp(opts.fade, 0, 1);
    opts.opacity    = clamp(opts.opacity, 0, 1);

    // Resolve colours once
    const colorRgb  = toRgb(opts.color);
    const accentRgb = (opts.accentColor == null) ? colorRgb : toRgb(opts.accentColor);

    // Respect prefers-reduced-motion
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Ensure container has position
    if (getComputedStyle(container).position === 'static') {
      container.style.position = 'relative';
    }
    container.style.overflow = 'hidden';

    // Create canvas
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none;z-index:0;';
    canvas.setAttribute('aria-hidden', 'true');
    container.prepend(canvas);

    // Get WebGL2 context
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false
    });

    if (!gl) {
      console.warn('[ThreadsBG] WebGL2 unavailable — applying CSS fallback.');
      canvas.remove();
      applyFallback(container);
      return;
    }

    // Compile shader programs
    const lineProgram   = linkProgram(gl, LINE_VERTEX, LINE_FRAGMENT);
    const screenProgram = linkProgram(gl, SCREEN_VERTEX, SCREEN_FRAGMENT);
    if (!lineProgram || !screenProgram) {
      canvas.remove();
      applyFallback(container);
      return;
    }

    // ── Line program VAO ───────────────────────────────────────────────────
    const lineUniforms = locate(gl, lineProgram, [
      'uTime', 'uResolution', 'uFrame',
      'uAmplitude', 'uDistance', 'uMouse', 'uCount',
      'uThickness', 'uSoftness', 'uWaves',
      'uSplit', 'uFray', 'uSeed', 'uTurn', 'uPart',
      'uTaper', 'uColor', 'uAccent'
    ]);

    const lineVao    = gl.createVertexArray();
    const lineBuffer = gl.createBuffer();
    gl.bindVertexArray(lineVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
    const aPoint = gl.getAttribLocation(lineProgram, 'aPoint');
    gl.enableVertexAttribArray(aPoint);
    gl.vertexAttribPointer(aPoint, 2, gl.FLOAT, false, 0, 0);

    // ── Screen program VAO (full-screen triangle) ──────────────────────────
    const screenUniforms = locate(gl, screenProgram, [
      'uLines', 'uResolution', 'uFade', 'uOpacity', 'uCurve'
    ]);

    const screenVao    = gl.createVertexArray();
    const screenBuffer = gl.createBuffer();
    gl.bindVertexArray(screenVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, screenBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPosition = gl.getAttribLocation(screenProgram, 'aPosition');
    gl.enableVertexAttribArray(aPosition);
    gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // ── Framebuffer texture ────────────────────────────────────────────────
    const target      = gl.createTexture();
    const framebuffer = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // ── Animation state ────────────────────────────────────────────────────
    const state = {
      time:          0,
      width:         1,
      height:        1,
      segments:      0,
      mouse:         [0.5, 0.5],
      targetMouse:   [0.5, 0.5],
      pointer:       [0, 0],
      targetPointer: [0, 0],
      presence:      0,
      inside:        false
    };

    let rafId   = 0;
    let last    = 0;
    let visible = true;
    let alive   = true;

    // ── Build strip geometry ───────────────────────────────────────────────
    function buildStrip(segments) {
      if (segments === state.segments) return;
      state.segments = segments;
      const pts = new Float32Array((segments + 1) * 4);
      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        pts.set([u, -1, u, 1], i * 4);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW);
    }

    // ── Resize + rebuild framebuffer ───────────────────────────────────────
    function resize() {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const baseDpr  = Math.min(window.devicePixelRatio || 1, 2);
      const longest  = Math.max(w, h) * baseDpr;
      const dpr      = longest > MAX_RENDER_DIM ? (baseDpr * MAX_RENDER_DIM) / longest : baseDpr;
      canvas.width   = Math.max(1, Math.round(w * dpr));
      canvas.height  = Math.max(1, Math.round(h * dpr));
      state.width    = w;
      state.height   = h;

      gl.bindTexture(gl.TEXTURE_2D, target);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      buildStrip(clamp(Math.round(w / 3), 96, 640));
      render();
    }

    // ── Single render frame ────────────────────────────────────────────────
    function render() {
      const cw = canvas.width;
      const ch = canvas.height;
      const radians = (opts.angle * Math.PI) / 180;
      const cos     = Math.cos(radians);
      const sin     = Math.sin(radians);
      const length  = Math.abs(cw * cos) + Math.abs(ch * sin);
      const across  = Math.abs(cw * sin) + Math.abs(ch * cos);
      const scale   = cw / state.width;
      const mouse   = opts.enableMouseInteraction ? state.mouse : [0.5, 0.5];
      const strength = opts.parting * state.presence * 2;
      const px      = state.pointer[0] * scale;
      const py      = state.pointer[1] * scale;
      const local   = [px * cos + py * sin, -px * sin + py * cos];

      // Pass 1: draw threads into framebuffer texture
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.viewport(0, 0, cw, ch);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(lineProgram);
      gl.uniform1f(lineUniforms.uTime,       state.time);
      gl.uniform2f(lineUniforms.uResolution, cw, ch);
      gl.uniform2f(lineUniforms.uFrame,      length, across);
      gl.uniform1f(lineUniforms.uAmplitude,  opts.amplitude);
      gl.uniform1f(lineUniforms.uDistance,   opts.distance);
      gl.uniform2f(lineUniforms.uMouse,      mouse[0], mouse[1]);
      gl.uniform1f(lineUniforms.uCount,      opts.lineCount);
      gl.uniform1f(lineUniforms.uThickness,  opts.thickness);
      gl.uniform1f(lineUniforms.uSoftness,   opts.softness);
      gl.uniform1f(lineUniforms.uWaves,      opts.waves);
      gl.uniform1f(lineUniforms.uSplit,      opts.split);
      gl.uniform1f(lineUniforms.uFray,       opts.fray);
      gl.uniform1f(lineUniforms.uSeed,       opts.seed * 13.37);
      gl.uniform2f(lineUniforms.uTurn,       cos, sin);
      gl.uniform4f(lineUniforms.uPart,       local[0], local[1], strength, Math.min(cw, ch) * 0.16);
      gl.uniform1f(lineUniforms.uTaper,      opts.taper);
      gl.uniform3f(lineUniforms.uColor,      colorRgb[0],  colorRgb[1],  colorRgb[2]);
      gl.uniform3f(lineUniforms.uAccent,     accentRgb[0], accentRgb[1], accentRgb[2]);

      gl.bindVertexArray(lineVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (state.segments + 1) * 2, opts.lineCount);

      // Pass 2: composite to screen with brightness curve + fade
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cw, ch);
      gl.disable(gl.BLEND);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(screenProgram);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, target);
      gl.uniform1i(screenUniforms.uLines,       0);
      gl.uniform2f(screenUniforms.uResolution,  cw, ch);
      gl.uniform1f(screenUniforms.uFade,        opts.fade);
      gl.uniform1f(screenUniforms.uOpacity,     opts.opacity);
      gl.uniform1f(screenUniforms.uCurve,       2 / opts.brightness);

      gl.bindVertexArray(screenVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    }

    // ── Animation loop ─────────────────────────────────────────────────────
    function frame(now) {
      rafId = 0;
      if (!alive || !visible || document.hidden) return;

      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;

      const moving = !opts.paused && !prefersReduced;
      if (moving) state.time += dt * opts.speed;

      // Smooth mouse follow
      const follow = 1 - Math.exp(-dt * 3);
      state.mouse[0] += (state.targetMouse[0] - state.mouse[0]) * follow;
      state.mouse[1] += (state.targetMouse[1] - state.mouse[1]) * follow;

      const glide = 1 - Math.exp(-dt * 10);
      state.pointer[0] += (state.targetPointer[0] - state.pointer[0]) * glide;
      state.pointer[1] += (state.targetPointer[1] - state.pointer[1]) * glide;

      state.presence += ((state.inside && opts.parting > 0 ? 1 : 0) - state.presence) *
        (1 - Math.exp(-dt * 4));

      render();

      const settling =
        Math.abs(state.targetMouse[0]   - state.mouse[0])   > 0.0005 ||
        Math.abs(state.targetMouse[1]   - state.mouse[1])   > 0.0005 ||
        Math.abs(state.targetPointer[0] - state.pointer[0]) > 0.05   ||
        Math.abs(state.targetPointer[1] - state.pointer[1]) > 0.05   ||
        Math.abs((state.inside && opts.parting > 0 ? 1 : 0) - state.presence) > 0.002;

      if (moving || settling) rafId = requestAnimationFrame(frame);
      else last = 0;
    }

    function wake() {
      if (!rafId && alive && visible && !document.hidden) {
        rafId = requestAnimationFrame(frame);
      }
    }

    // ── Pointer interaction ────────────────────────────────────────────────
    function onPointerMove(e) {
      const rect = container.getBoundingClientRect();
      const x = (e.clientX - rect.left) / Math.max(1, rect.width);
      const y = (e.clientY - rect.top)  / Math.max(1, rect.height);
      const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      if (inside) {
        state.targetMouse = [x, 1 - y];
        state.targetPointer = [
          e.clientX - rect.left - rect.width  / 2,
          rect.height / 2 - (e.clientY - rect.top)
        ];
        if (!state.inside && state.presence < 0.01) state.pointer = [...state.targetPointer];
      } else if (state.inside) {
        state.targetMouse = [0.5, 0.5];
      }
      state.inside = inside;
      wake();
    }

    function onPointerLeave() {
      state.inside = false;
      state.targetMouse = [0.5, 0.5];
      wake();
    }

    function onVisibilityChange() {
      last = 0;
      wake();
    }

    // ── Observers ─────────────────────────────────────────────────────────
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const io = new IntersectionObserver(entries => {
      visible = entries.some(e => e.isIntersecting);
      if (visible) { last = 0; wake(); }
    });
    io.observe(container);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibilityChange);

    resize(); // initial size + first render

    // ── Cleanup API ────────────────────────────────────────────────────────
    container._threadsBG = {
      destroy() {
        alive = false;
        cancelAnimationFrame(rafId);
        ro.disconnect();
        io.disconnect();
        window.removeEventListener('pointermove', onPointerMove);
        document.documentElement.removeEventListener('pointerleave', onPointerLeave);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        gl.deleteFramebuffer(framebuffer);
        gl.deleteTexture(target);
        gl.deleteBuffer(lineBuffer);
        gl.deleteBuffer(screenBuffer);
        gl.deleteVertexArray(lineVao);
        gl.deleteVertexArray(screenVao);
        gl.deleteProgram(lineProgram);
        gl.deleteProgram(screenProgram);
        canvas.remove();
        delete container._threadsBG;
      }
    };
  }

  // ─── CSS fallback if WebGL2 unavailable ────────────────────────────────────
  function applyFallback(container) {
    if (container.querySelector('.threads-fallback')) return;
    const div = document.createElement('div');
    div.className = 'threads-fallback';
    div.setAttribute('aria-hidden', 'true');
    div.style.cssText = [
      'position:absolute',
      'inset:0',
      'background:repeating-linear-gradient(',
      ' 25deg,',
      ' rgba(232,229,220,0.04) 0px,',
      ' rgba(232,229,220,0.04) 1px,',
      ' transparent 1px,',
      ' transparent 10px',
      ')',
      'pointer-events:none',
      'z-index:0'
    ].join(';');
    container.prepend(div);
  }

  // ── Public API ─────────────────────────────────────────────────────────────
  global.ThreadsBG = {
    init,
    destroy: (el) => el && el._threadsBG && el._threadsBG.destroy()
  };

}(window));

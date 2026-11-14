/**
 * DotGrid Background — Vanilla JS + WebGL2
 * Ported from the React Bits "DotGrid" component (reactbits.dev)
 * MIT License — Attribution preserved.
 *
 * Usage:
 *   DotGridBG.init('#hero', { baseColor: '#E8E5DC', activeColor: '#F26A21', ... })
 *   DotGridBG.destroy(document.querySelector('#hero'))
 */
(function (global) {
  'use strict';

  // ─── Vertex shader ─────────────────────────────────────────────────────────
  const VERTEX = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec4 aMotion;
layout(location = 2) in vec2 aState;

uniform vec2 uResolution;
uniform float uSize;
uniform float uSwell;
uniform float uStretch;
uniform float uGlow;

out vec2 vLocal;
out vec2 vPoint;
out float vLength;
out float vRadius;
out float vEnergy;

void main() {
  float energy = aState.x;
  float radius = 0.5 * uSize * aState.y * (1.0 + uSwell * energy);
  float speed  = length(aMotion.zw);
  float angle  = speed > 0.001 ? atan(aMotion.w, aMotion.z) : 0.0;
  float axis   = floor(angle / 1.5707963 + 0.5) * 1.5707963;
  angle = axis + (angle - axis) * smoothstep(8.0, 70.0, speed);
  vec2 dir = vec2(cos(angle), sin(angle));
  float halfLength = min(uSize * 2.0, speed * uStretch * 0.02);
  float pad  = radius * (1.0 + uGlow * energy * 2.5) + 2.0;
  vec2 local = aCorner * vec2(halfLength + pad, pad);
  vec2 point = aMotion.xy + dir * local.x + vec2(-dir.y, dir.x) * local.y;
  vLocal  = local;
  vPoint  = point;
  vLength = halfLength;
  vRadius = radius;
  vEnergy = energy;
  vec2 clip = point / uResolution * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

  // ─── Fragment shader ────────────────────────────────────────────────────────
  const FRAGMENT = `#version 300 es
precision highp float;

in vec2 vLocal;
in vec2 vPoint;
in float vLength;
in float vRadius;
in float vEnergy;

uniform vec2 uResolution;
uniform vec3 uBase;
uniform vec3 uActive;
uniform float uGlow;
uniform float uOpacity;
uniform float uFade;
uniform int uShape;

out vec4 outColor;

float smootherstep01(float t) {
  t = clamp(t, 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

void main() {
  float d;
  if (uShape == 1) {
    float corner = vRadius * 0.3;
    vec2 q = abs(vLocal) - vec2(vLength + vRadius, vRadius) + corner;
    d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
  } else {
    d = length(vec2(max(abs(vLocal.x) - vLength, 0.0), vLocal.y)) - vRadius;
  }
  float aa   = max(fwidth(d), 0.0001);
  float body = clamp(0.5 - d / aa, 0.0, 1.0);
  float halo = uGlow * vEnergy * 0.5 * exp(-max(d, 0.0) / max(vRadius * 1.3, 0.6));
  float alpha = body + (1.0 - body) * halo;
  vec3 color  = mix(uBase, uActive, clamp(vEnergy * 1.2, 0.0, 1.0));
  float fade  = 1.0;
  if (uFade > 0.0) {
    vec2 edge = min(vPoint, uResolution - vPoint) /
                (uFade * 0.4 * min(uResolution.x, uResolution.y));
    fade = smootherstep01(edge.x) * smootherstep01(edge.y);
  }
  alpha   *= uOpacity * fade;
  outColor = vec4(color * alpha, alpha);
}`;

  // ─── Helpers ────────────────────────────────────────────────────────────────
  const toRgb = color => {
    const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color).trim());
    if (!match) return [1, 1, 1];
    const hex = match[1].length === 3
      ? match[1].replace(/./g, d => d + d)
      : match[1];
    return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  };

  const smootherstep = t => {
    const x = Math.min(1, Math.max(0, t));
    return x * x * x * (x * (x * 6 - 15) + 10);
  };

  const backOut = t => {
    const s = 1.9;
    const x = t - 1;
    return 1 + x * x * ((s + 1) * x + s);
  };

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('[DotGridBG] Shader error:', gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  // ─── Defaults ───────────────────────────────────────────────────────────────
  const DEFAULTS = {
    dotSize:        4,
    gap:            20,
    baseColor:      '#2e2e2e',
    activeColor:    '#F26A21',
    proximity:      140,
    strength:       1,
    bounce:         0.6,
    tension:        0.4,
    returnDuration: 0.8,
    shockRadius:    320,
    shockStrength:  5,
    swell:          0.8,
    stretch:        0.5,
    glow:           0.5,
    shape:          'circle',
    fade:           0.6,
    opacity:        1,
    intro:          true,
    mouseInteraction: true,
    clickShock:     true,
    paused:         false
  };

  // ─── Init ────────────────────────────────────────────────────────────────────
  function init(selectorOrEl, userOpts) {
    const container = typeof selectorOrEl === 'string'
      ? document.querySelector(selectorOrEl)
      : selectorOrEl;

    if (!container || container._dotGridBG) return;

    const opts = Object.assign({}, DEFAULTS, userOpts || {});

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Create canvas
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none;z-index:0;';
    canvas.setAttribute('aria-hidden', 'true');

    // Ensure container has position
    if (getComputedStyle(container).position === 'static') {
      container.style.position = 'relative';
    }
    container.prepend(canvas);

    // Get WebGL2
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false
    });
    if (!gl) {
      console.warn('[DotGridBG] WebGL2 unavailable.');
      canvas.remove();
      return;
    }

    // Compile + link
    const program = gl.createProgram();
    gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER,   VERTEX));
    gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('[DotGridBG] Link error:', gl.getProgramInfoLog(program));
      canvas.remove();
      return;
    }

    // Uniform locations
    const U = {};
    for (const name of [
      'uResolution', 'uSize', 'uSwell', 'uStretch', 'uGlow',
      'uBase', 'uActive', 'uOpacity', 'uFade', 'uShape'
    ]) U[name] = gl.getUniformLocation(program, name);

    // VAO — corner quad (4 vertices for TRIANGLE_STRIP)
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const cornerBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Per-instance buffer: [x, y, vx, vy, energy, scale] = 6 floats = 24 bytes
    const instBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    // aMotion = loc 1 (xyzw = x,y,vx,vy), aState = loc 2 (xy = energy,scale)
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 16);
    gl.vertexAttribDivisor(2, 1);

    gl.bindVertexArray(null);

    // ── Simulation state ─────────────────────────────────────────────────────
    const view = { width: 0, height: 0, left: 0, top: 0 };
    const grid = { count: 0, cols: 1, rows: 1, cell: 1, centerX: 0, centerY: 0, reach: 1 };

    let rest      = new Float32Array(0);
    let offset    = new Float32Array(0);
    let velocity  = new Float32Array(0);
    let force     = new Float32Array(0);
    let next      = new Float32Array(0);
    let wave      = new Float32Array(0);
    let energy    = new Float32Array(0);
    let instances = new Float32Array(0);

    const pointer = { x: 0, y: 0, vx: 0, vy: 0, time: 0, inside: false, presence: 0 };
    const shocks  = [];

    let introStart = (opts.intro && !reduced) ? -1 : null;
    let visible    = true;
    let alive      = true;
    let rafId      = 0;
    let last       = 0;

    // ── Grid rebuild ──────────────────────────────────────────────────────────
    function rebuild() {
      const cell  = Math.max(2, opts.dotSize + opts.gap);
      const cols  = Math.max(1, Math.floor((view.width  + opts.gap) / cell));
      const rows  = Math.max(1, Math.floor((view.height + opts.gap) / cell));
      const startX = (view.width  - (cols * cell - opts.gap)) / 2 + opts.dotSize / 2;
      const startY = (view.height - (rows * cell - opts.gap)) / 2 + opts.dotSize / 2;
      const count  = cols * rows;

      rest      = new Float32Array(count * 2);
      offset    = new Float32Array(count * 2);
      velocity  = new Float32Array(count * 2);
      force     = new Float32Array(count * 2);
      next      = new Float32Array(count * 2);
      wave      = new Float32Array(count * 4);
      energy    = new Float32Array(count);
      instances = new Float32Array(count * 6);

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const i = (row * cols + col) * 2;
          rest[i]     = startX + col * cell;
          rest[i + 1] = startY + row * cell;
        }
      }

      Object.assign(grid, {
        count, cols, rows, cell,
        centerX: view.width  / 2,
        centerY: view.height / 2,
        reach:   Math.hypot(view.width, view.height) / 2
      });

      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.bufferData(gl.ARRAY_BUFFER, instances.byteLength, gl.DYNAMIC_DRAW);
    }

    // ── Resize ────────────────────────────────────────────────────────────────
    function resize() {
      const rect  = canvas.getBoundingClientRect();
      const dpr   = Math.min(window.devicePixelRatio || 1, 2);
      const w     = Math.max(1, Math.round(rect.width));
      const h     = Math.max(1, Math.round(rect.height));
      Object.assign(view, { width: w, height: h, left: rect.left, top: rect.top });
      canvas.width  = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      rebuild();
      render(performance.now());
    }

    // ── Physics step ──────────────────────────────────────────────────────────
    function step(dt, now) {
      const motion   = reduced ? 0 : 1;
      const zeta     = 1 - 0.85 * Math.min(1, Math.max(0, opts.bounce));
      const omega    = 4 / (zeta * Math.max(0.2, opts.returnDuration));
      const stiff    = omega * omega;
      const damp     = 2 * zeta * omega;
      const radius   = Math.max(1, opts.proximity);
      const speed    = Math.hypot(pointer.vx, pointer.vy);
      const drive    = opts.mouseInteraction && pointer.inside
        ? 6500 * Math.tanh(speed / 900) * opts.strength * motion : 0;
      const dirX     = speed > 0.001 ? pointer.vx / speed : 0;
      const dirY     = speed > 0.001 ? pointer.vy / speed : 0;
      const width    = grid.cell * 1.4;
      const travel   = 650;

      const active = shocks.map(shock => {
        const front = ((now - shock.start) / 1000) * travel;
        const power = smootherstep(1 - front / Math.max(1, opts.shockRadius));
        return { ...shock, front, amplitude: power * opts.shockStrength * grid.cell * 0.24 * motion };
      });

      const coupling  = (Math.max(0, opts.tension) * 900) ** 2 / (grid.cell * grid.cell);
      const viscosity = Math.sqrt(coupling) * 0.06;
      const limit     = Math.sqrt(stiff + 8 * coupling) + damp + 8 * viscosity;
      const steps     = Math.min(24, Math.max(1, Math.ceil(dt / Math.min(1 / 120, 1.2 / limit))));
      const h         = dt / steps;

      for (let i = 0; i < grid.count; i++) {
        const idx = i * 2;
        const rx  = rest[idx],  ry  = rest[idx + 1];
        let ax = 0, ay = 0;

        if (drive > 0) {
          const ex = rx + offset[idx]     - pointer.x;
          const ey = ry + offset[idx + 1] - pointer.y;
          const dist = Math.hypot(ex, ey);
          if (dist < radius) {
            const w8 = smootherstep(1 - dist / radius) * drive;
            const nx  = dist > 0.001 ? ex / dist : 0;
            const ny  = dist > 0.001 ? ey / dist : 0;
            ax += w8 * (dirX + nx * 0.6);
            ay += w8 * (dirY + ny * 0.6);
          }
        }

        let wx = 0, wy = 0, wvx = 0, wvy = 0;
        for (const shock of active) {
          if (shock.amplitude <= 0) continue;
          const ex   = rx - shock.x;
          const ey   = ry - shock.y;
          const dist = Math.hypot(ex, ey);
          const u    = (dist - shock.front) / width;
          if (Math.abs(u) < 3 && dist > 0.001) {
            const nx   = ex / dist, ny = ey / dist;
            const prof = Math.exp(-u * u);
            const push = shock.amplitude * prof;
            const rate = ((shock.amplitude * 2 * u * prof) / width) * travel;
            wx  += nx * push;   wy  += ny * push;
            wvx += nx * rate;   wvy += ny * rate;
            ax  += nx * push * stiff * 0.35;
            ay  += ny * push * stiff * 0.35;
          }
        }

        force[idx]     = ax;
        force[idx + 1] = ay;
        const wt = i * 4;
        wave[wt] = wx; wave[wt+1] = wy; wave[wt+2] = wvx; wave[wt+3] = wvy;
      }

      const { cols, rows } = grid;
      const stride = cols * 2;

      for (let n = 0; n < steps; n++) {
        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            const idx = (row * cols + col) * 2;
            let ax = force[idx]     - stiff * offset[idx]     - damp * velocity[idx];
            let ay = force[idx + 1] - stiff * offset[idx + 1] - damp * velocity[idx + 1];
            if (coupling > 0) {
              let lx = -4*offset[idx],   ly = -4*offset[idx+1];
              let mx = -4*velocity[idx], my = -4*velocity[idx+1];
              if (col > 0)       { lx += offset[idx-2];       ly += offset[idx-1];       mx += velocity[idx-2];       my += velocity[idx-1]; }
              if (col < cols-1)  { lx += offset[idx+2];       ly += offset[idx+3];       mx += velocity[idx+2];       my += velocity[idx+3]; }
              if (row > 0)       { lx += offset[idx-stride];  ly += offset[idx-stride+1];mx += velocity[idx-stride];  my += velocity[idx-stride+1]; }
              if (row < rows-1)  { lx += offset[idx+stride];  ly += offset[idx+stride+1];mx += velocity[idx+stride];  my += velocity[idx+stride+1]; }
              ax += coupling * lx + viscosity * mx;
              ay += coupling * ly + viscosity * my;
            }
            next[idx]     = velocity[idx]     + ax * h;
            next[idx + 1] = velocity[idx + 1] + ay * h;
          }
        }
        for (let i = 0; i < offset.length; i++) {
          velocity[i] = next[i];
          offset[i]  += velocity[i] * h;
        }
      }

      for (let i = 0; i < grid.count; i++) {
        const idx = i * 2, wt = i * 4;
        energy[i] = Math.min(1,
          (Math.hypot(velocity[idx] + wave[wt+2], velocity[idx+1] + wave[wt+3]) / 380) * 0.85 +
          (Math.hypot(offset[idx]  + wave[wt],   offset[idx+1]  + wave[wt+1])   / (grid.cell * 2.2)) * 0.35
        );
      }

      for (let i = shocks.length - 1; i >= 0; i--) {
        if (active[i].front > opts.shockRadius + width * 3) shocks.splice(i, 1);
      }

      const decay = 1 - Math.exp(-dt / 0.08);
      pointer.vx -= pointer.vx * decay;
      pointer.vy -= pointer.vy * decay;
      const pTarget = opts.mouseInteraction && pointer.inside ? 1 : 0;
      pointer.presence += (pTarget - pointer.presence) * (1 - Math.exp(-dt / 0.2));
    }

    // ── Render ────────────────────────────────────────────────────────────────
    function render(now) {
      const radius    = Math.max(1, opts.proximity);
      const introAge  = introStart === null ? Infinity : introStart < 0 ? 0 : (now - introStart) / 1000;
      const introFront = introAge * grid.reach * 1.25;
      const introBand  = grid.cell * 4;

      for (let i = 0; i < grid.count; i++) {
        const idx = i * 2, wt = i * 4;
        const x = rest[idx]     + offset[idx]     + wave[wt];
        const y = rest[idx + 1] + offset[idx + 1] + wave[wt + 1];
        let glow  = energy[i];

        if (pointer.presence > 0.001) {
          const dist = Math.hypot(x - pointer.x, y - pointer.y);
          if (dist < radius) glow = Math.max(glow, smootherstep(1 - dist / radius) * 0.4 * pointer.presence);
        }

        let scale = 1;
        if (introStart !== null) {
          const dist   = Math.hypot(rest[idx] - grid.centerX, rest[idx+1] - grid.centerY);
          const appear = Math.min(1, Math.max(0, (introFront - dist) / introBand));
          scale = appear >= 1 ? 1 : Math.max(0, backOut(appear));
          glow  = Math.max(glow, Math.sin(appear * Math.PI) * 0.6);
        }

        const t = i * 6;
        instances[t]     = x;
        instances[t + 1] = y;
        instances[t + 2] = velocity[idx]     + wave[wt + 2];
        instances[t + 3] = velocity[idx + 1] + wave[wt + 3];
        instances[t + 4] = glow;
        instances[t + 5] = scale;
      }

      const base   = toRgb(opts.baseColor);
      const accent = toRgb(opts.activeColor);

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(program);
      gl.uniform2f(U.uResolution, view.width, view.height);
      gl.uniform1f(U.uSize,    Math.max(0.5, opts.dotSize));
      gl.uniform1f(U.uSwell,   reduced ? 0 : Math.max(0, opts.swell));
      gl.uniform1f(U.uStretch, reduced ? 0 : Math.max(0, opts.stretch));
      gl.uniform1f(U.uGlow,    Math.max(0, opts.glow));
      gl.uniform3f(U.uBase,    base[0],   base[1],   base[2]);
      gl.uniform3f(U.uActive,  accent[0], accent[1], accent[2]);
      gl.uniform1f(U.uOpacity, Math.min(1, Math.max(0, opts.opacity)));
      gl.uniform1f(U.uFade,    Math.min(1, Math.max(0, opts.fade)));
      gl.uniform1i(U.uShape,   opts.shape === 'square' ? 1 : 0);

      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, grid.count);
      gl.bindVertexArray(null);
    }

    // ── Settled check ─────────────────────────────────────────────────────────
    function settled(now) {
      if (shocks.length) return false;
      if (introStart !== null) {
        if (introStart < 0 || (now - introStart) / 1000 < 1.6) return false;
        introStart = null;
      }
      if (Math.abs(pointer.vx) + Math.abs(pointer.vy) > 1) return false;
      const pTarget = opts.mouseInteraction && pointer.inside ? 1 : 0;
      if (Math.abs(pTarget - pointer.presence) > 0.002) return false;
      for (let i = 0; i < offset.length; i++) {
        if (Math.abs(offset[i]) > 0.02 || Math.abs(velocity[i]) > 0.5) return false;
      }
      return true;
    }

    // ── Animation loop ────────────────────────────────────────────────────────
    function frame(now) {
      rafId = 0;
      if (opts.paused || !visible || !alive) return;
      if (introStart !== null && introStart < 0) introStart = now;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      step(dt, now);
      render(now);
      if (!settled(now)) rafId = requestAnimationFrame(frame);
    }

    function wake() {
      if (rafId || opts.paused || !visible || !alive) return;
      last = performance.now();
      rafId = requestAnimationFrame(frame);
    }

    // ── Pointer helpers ───────────────────────────────────────────────────────
    function locatePointer(e) {
      const rect = canvas.getBoundingClientRect();
      view.left = rect.left;
      view.top  = rect.top;
      return [e.clientX - rect.left, e.clientY - rect.top];
    }

    function onMove(e) {
      if (!opts.mouseInteraction) return;
      const [x, y] = locatePointer(e);
      const inside = x >= 0 && y >= 0 && x <= view.width && y <= view.height;
      const time   = e.timeStamp || performance.now();
      if (inside && pointer.inside && pointer.time) {
        const elapsed = Math.max(4, time - pointer.time) / 1000;
        pointer.vx += ((x - pointer.x) / elapsed - pointer.vx) * 0.6;
        pointer.vy += ((y - pointer.y) / elapsed - pointer.vy) * 0.6;
      } else {
        pointer.vx = 0;
        pointer.vy = 0;
      }
      pointer.x = x; pointer.y = y; pointer.time = time;
      if (inside !== pointer.inside || inside) { pointer.inside = inside; wake(); }
    }

    function onLeave() { pointer.inside = false; pointer.time = 0; wake(); }
    function onOut(e)  { if (!e.relatedTarget) onLeave(); }

    function onDown(e) {
      if (!opts.clickShock || reduced) return;
      const [x, y] = locatePointer(e);
      if (x < 0 || y < 0 || x > view.width || y > view.height) return;
      shocks.push({ x, y, start: performance.now() });
      if (shocks.length > 6) shocks.shift();
      wake();
    }

    // ── Observers ─────────────────────────────────────────────────────────────
    const ro = new ResizeObserver(() => { resize(); wake(); });
    ro.observe(canvas);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    io.observe(canvas);

    const onVis = () => {
      if (document.hidden) { cancelAnimationFrame(rafId); rafId = 0; }
      else wake();
    };

    window.addEventListener('pointermove', onMove,  { passive: true });
    window.addEventListener('pointerdown', onDown,  { passive: true });
    window.addEventListener('pointerout',  onOut);
    window.addEventListener('blur',        onLeave);
    document.addEventListener('visibilitychange', onVis);

    resize();
    wake();

    // ── Cleanup API ───────────────────────────────────────────────────────────
    container._dotGridBG = {
      destroy() {
        alive = false;
        cancelAnimationFrame(rafId);
        ro.disconnect();
        io.disconnect();
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointerout',  onOut);
        window.removeEventListener('blur',        onLeave);
        document.removeEventListener('visibilitychange', onVis);
        gl.deleteBuffer(cornerBuf);
        gl.deleteBuffer(instBuf);
        gl.deleteVertexArray(vao);
        gl.deleteProgram(program);
        canvas.remove();
        delete container._dotGridBG;
      }
    };
  }

  // ── Public API ──────────────────────────────────────────────────────────────
  global.DotGridBG = {
    init,
    destroy: (el) => el && el._dotGridBG && el._dotGridBG.destroy()
  };

}(window));


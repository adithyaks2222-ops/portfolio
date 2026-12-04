/**
 * TechText — Vanilla JS + Canvas 2D port of React Bits <TechText />
 * Interactive vector-outline typography with spring physics, clickKick ripple,
 * drag-off-baseline, selection frame, specks, and typography metric guides.
 */
(function (global) {
  'use strict';

  const LABEL_FONT = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const FALLOFF_STEPS = 8;
  const SPRING = 320;
  const INHERIT = /^(currentcolor|inherit)$/i;
  const INTRO_DELAY = 0.15;
  const KICK_DECAY = 0.62;

  const approach = (current, target, dt, seconds) => current + (target - current) * (1 - Math.exp(-dt / seconds));
  const clamp01 = (value) => Math.min(1, Math.max(0, Number(value) || 0));
  const smoothstep = (edge0, edge1, value) => {
    const t = clamp01((value - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
  };

  const noise = (...values) => {
    let h = 2166136261;
    for (const value of values) {
      h = Math.imul(h ^ (value | 0), 16777619);
      h ^= h >>> 13;
      h = Math.imul(h, 0x5bd1e995);
      h ^= h >>> 15;
    }
    return (h >>> 0) / 4294967296;
  };

  const signed = (value) => {
    if (value > 0) return `+${value}`;
    if (value < 0) return `−${-value}`;
    return '0';
  };

  const alignedStart = (align, margin, totalW, contentW) => {
    if (align === 'left') return margin;
    if (align === 'right') return totalW - margin - contentW;
    return (totalW - contentW) / 2;
  };

  const pickSpeckSize = (pick) => {
    if (pick < 0.46) return 2;
    if (pick < 0.7) return 3;
    if (pick < 0.84) return 5;
    if (pick < 0.94) return 8;
    return 11;
  };

  function createTechText(container, options) {
    if (!container) return null;

    const s = Object.assign(
      {
        text: 'i build digital things',
        fontFamily: '"Manrope", -apple-system, BlinkMacSystemFont, sans-serif',
        fontWeight: 800,
        fontSize: 136,
        letterSpacing: -0.045,
        color: '#F5F5F5',
        accentColor: '#F26A21',
        align: 'left',
        reach: 200,
        softness: 0.7,
        dashLength: 4,
        dashGap: 2,
        strokeWidth: 1.5,
        lineStyle: 'dashed',
        reveal: 'letter',
        specks: 15,
        selection: true,
        labels: true,
        draggable: true,
        bounce: 0.4,
        sweep: true,
        speed: 1,
        clickKick: true,
        intro: 'none',
        introDuration: 2,
        guides: true
      },
      options || {}
    );

    const wrap = document.createElement('div');
    wrap.className = 'tech-text';
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', s.text);

    const canvas = document.createElement('canvas');
    canvas.className = 'tech-text-canvas';
    wrap.appendChild(canvas);
    container.appendChild(wrap);

    const ctx = canvas.getContext('2d');
    const scratch = document.createElement('canvas');
    const scratchCtx = scratch.getContext('2d');
    if (!ctx || !scratchCtx) return null;

    const reducedMotion = global.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
    let width = 1;
    let height = 1;
    let dpr = 1;
    let raf = 0;
    let last = performance.now();
    let visible = true;
    let alive = true;
    let layoutKey = '';
    let sizeDirty = true;
    let requestedFont = '';
    let word = null;
    let glyphs = [];
    let presence = 0;
    let clock = 0;
    let pulse = 0;
    let placed = false;
    let dragging = -1;
    let cursor = '';
    let introClock = 0;
    let introKind = '';
    let introducing = false;
    let fontsReady = !global.document.fonts;
    let guideAlpha = 0;
    const kicks = [];
    const press = { x: 0, y: 0, time: 0, index: -1 };
    const pointer = { x: 0, y: 0, inside: false };
    const grab = { x: 0, y: 0 };
    const lens = { x: 0, y: 0 };
    const frame = { x1: 0, y1: 0, x2: 0, y2: 0, alpha: 0, index: -1 };

    const wake = () => {
      if (raf || !visible || !alive) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const invalidateLayout = () => {
      layoutKey = '';
      wake();
    };

    const fontsLoaded = () => {
      fontsReady = true;
      invalidateLayout();
    };

    const family = () => s.fontFamily || getComputedStyle(wrap).fontFamily || 'sans-serif';
    const fontFor = (size) => `${s.fontWeight} ${size}px ${family()}`;

    const palette = () => {
      const current = getComputedStyle(wrap).color || '#F5F5F5';
      const pick = (value) => (!value || INHERIT.test(String(value).trim()) ? current : value);
      return { ink: pick(s.color), accent: pick(s.accentColor) };
    };

    const setFont = (target, size) => {
      target.font = fontFor(size);
      if ('letterSpacing' in target) target.letterSpacing = `${s.letterSpacing * size}px`;
      target.textAlign = 'left';
      target.textBaseline = 'alphabetic';
    };

    const sprite = (view, glyph, stroke, ink, isHighlight) => {
      const pad = Math.ceil(s.strokeWidth * 2 + 6);
      const left = glyph.box.x1 - pad;
      const top = glyph.box.y1 - pad;
      const w = glyph.box.x2 - glyph.box.x1 + pad * 2;
      const h = glyph.box.y2 - glyph.box.y1 + pad * 2;
      const image = document.createElement('canvas');
      image.width = Math.max(1, Math.ceil(w * dpr));
      image.height = Math.max(1, Math.ceil(h * dpr));
      const c = image.getContext('2d');
      if (!c) return { image, left, top };
      c.setTransform(dpr, 0, 0, dpr, -left * dpr, -top * dpr);
      setFont(c, view.size);
      const baseLineY = glyph.baseline;
      if (stroke) {
        c.lineJoin = 'round';
        c.lineWidth = s.strokeWidth * 2;
        c.lineCap = 'butt';
        c.strokeStyle = isHighlight ? (s.highlightStroke || '#F26A21') : ink;
        if (s.lineStyle !== 'solid') c.setLineDash([Math.max(1, s.dashLength), Math.max(1, s.dashGap)]);
        c.strokeText(glyph.char, glyph.x, baseLineY);
        c.setLineDash([]);
        c.globalCompositeOperation = 'destination-out';
        c.fillStyle = '#000000';
        c.fillText(glyph.char, glyph.x, baseLineY);
        c.globalCompositeOperation = 'source-over';
      } else if (isHighlight) {
        c.lineJoin = 'round';
        c.lineWidth = Math.max(2.2, view.size * 0.022);
        c.strokeStyle = s.highlightStroke || '#F26A21';
        c.strokeText(glyph.char, glyph.x, baseLineY);
        c.fillStyle = s.highlightFill || '#111111';
        c.fillText(glyph.char, glyph.x, baseLineY);
      } else {
        c.fillStyle = ink;
        c.fillText(glyph.char, glyph.x, baseLineY);
      }
      return { image, left, top };
    };

    const ensureLayout = (ink) => {
      const key = [s.text, family(), s.fontWeight, s.fontSize, s.letterSpacing, s.align, ink, s.highlightWord || '', width, height, dpr].join('|');
      if (key === layoutKey && word) return word;
      layoutKey = key;
      const wanted = fontFor(64);
      if (global.document.fonts && wanted !== requestedFont) {
        requestedFont = wanted;
        global.document.fonts.load(wanted, s.text).then(invalidateLayout, invalidateLayout);
      }

      const textLines = String(s.text).split('\n').filter((l) => l.length > 0);
      const lineCount = Math.max(1, textLines.length);
      const probe = scratchCtx;
      setFont(probe, s.fontSize);

      let maxProbeW = 1;
      let sampleAscent = 0;
      let sampleDescent = 0;
      textLines.forEach((lineText) => {
        const lm = probe.measureText(lineText);
        maxProbeW = Math.max(maxProbeW, lm.actualBoundingBoxLeft + lm.actualBoundingBoxRight);
        sampleAscent = Math.max(sampleAscent, lm.actualBoundingBoxAscent);
        sampleDescent = Math.max(sampleDescent, lm.actualBoundingBoxDescent);
      });
      const singleProbeH = Math.max(sampleAscent + sampleDescent, 1);
      const totalProbeH = singleProbeH * (1 + (lineCount - 1) * 1.08);

      const fit = Math.min(
        1,
        (width * 0.96) / maxProbeW,
        (height * 0.88) / totalProbeH
      );
      const size = s.fontSize * fit;
      setFont(probe, size);

      const lineMetrics = textLines.map((lineText) => probe.measureText(lineText));
      const maxInkW = Math.max(...lineMetrics.map((m) => m.actualBoundingBoxLeft + m.actualBoundingBoxRight));
      const singleAscent = Math.max(...lineMetrics.map((m) => m.actualBoundingBoxAscent));
      const singleDescent = Math.max(...lineMetrics.map((m) => m.actualBoundingBoxDescent));
      const lineStep = (singleAscent + singleDescent) * 1.06;
      const totalInkH = (singleAscent + singleDescent) + (lineCount - 1) * lineStep;

      const margin = s.align === 'left' ? 4 : width * 0.02;
      const firstBaseline = (height - totalInkH) / 2 + singleAscent;
      const lastBaseline = firstBaseline + (lineCount - 1) * lineStep;

      const xHeight = firstBaseline - probe.measureText('x').actualBoundingBoxAscent;
      const capHeight = firstBaseline - probe.measureText('H').actualBoundingBoxAscent;
      const ascender = firstBaseline - probe.measureText('d').actualBoundingBoxAscent;
      const descender = lastBaseline + probe.measureText('p').actualBoundingBoxDescent;
      const top = firstBaseline - singleAscent;
      const bottom = lastBaseline + singleDescent;
      const startLeft = alignedStart(s.align, margin, width, maxInkW);

      const next = {
        size,
        baseline: firstBaseline,
        left: startLeft,
        right: startLeft + maxInkW,
        top,
        bottom,
        lines: [
          { y: firstBaseline, label: 'baseline' },
          { y: xHeight, label: 'x-height' },
          { y: capHeight, label: 'cap height' },
          ...(capHeight - ascender > Math.max(11, size * 0.06) ? [{ y: ascender, label: 'ascender' }] : []),
          { y: descender, label: 'descender' }
        ]
      };
      word = next;

      const previous = glyphs;
      glyphs = [];
      let globalCharIdx = 0;
      const hw = s.highlightWord ? String(s.highlightWord).toLowerCase() : '';

      textLines.forEach((lineText, lineIdx) => {
        const m = lineMetrics[lineIdx];
        const inkWidth = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
        const lineStart = alignedStart(s.align, margin, width, inkWidth);
        const x = lineStart + m.actualBoundingBoxLeft;
        const lineBaseline = firstBaseline + lineIdx * lineStep;

        // Compute highlight character indices for this line
        const highlightMask = new Uint8Array(lineText.length);
        if (hw) {
          const lower = lineText.toLowerCase();
          let searchFrom = 0;
          while (true) {
            const found = lower.indexOf(hw, searchFrom);
            if (found === -1) break;
            for (let k = found; k < found + hw.length; k++) highlightMask[k] = 1;
            searchFrom = found + hw.length;
          }
        }

        let prefix = '';
        Array.from(lineText).forEach((char, i) => {
          const gIdx = globalCharIdx++;
          prefix += char;
          const own = probe.measureText(char);
          const gx = x + probe.measureText(prefix).width - own.width;
          if (!char.trim()) return;
          const base = {
            char,
            x: gx,
            baseline: lineBaseline,
            box: {
              x1: gx - own.actualBoundingBoxLeft,
              y1: lineBaseline - own.actualBoundingBoxAscent,
              x2: gx + own.actualBoundingBoxRight,
              y2: lineBaseline + own.actualBoundingBoxDescent
            }
          };
          const isHighlight = Boolean(highlightMask[i]);
          const kept = previous[glyphs.length];
          const sameGlyph = kept?.char === char && kept.index === gIdx;
          glyphs.push({
            ...base,
            offset: sameGlyph ? kept.offset : { x: 0, y: 0 },
            velocity: sameGlyph ? kept.velocity : { x: 0, y: 0 },
            outline: sameGlyph ? kept.outline : 0,
            shown: sameGlyph ? kept.shown : 1,
            index: gIdx,
            fill: sprite(next, base, false, ink, isHighlight),
            dashes: sprite(next, base, true, ink, isHighlight)
          });
        });
      });

      if (dragging >= 0 && glyphs[dragging]?.index !== previous[dragging]?.index) dragging = -1;
      if (frame.index >= 0 && glyphs[frame.index]?.char !== previous[frame.index]?.char) frame.index = -1;
      return next;
    };

    const glyphAt = (x, y) => {
      if (!word || y < word.top - 24 || y > word.bottom + 24) return -1;
      let best = -1;
      let bestDistance = Infinity;
      glyphs.forEach((glyph, i) => {
        const x1 = glyph.box.x1 + glyph.offset.x;
        const x2 = glyph.box.x2 + glyph.offset.x;
        const y1 = glyph.box.y1 + glyph.offset.y;
        const y2 = glyph.box.y2 + glyph.offset.y;
        const dx = x < x1 ? x1 - x : x > x2 ? x - x2 : 0;
        const dy = y < y1 ? y1 - y : y > y2 ? y - y2 : 0;
        const d = Math.hypot(dx, dy);
        if (d < bestDistance) {
          bestDistance = d;
          best = i;
        }
      });
      return bestDistance < 28 ? best : -1;
    };

    const blit = (target, art, dx, dy) => {
      target.drawImage(art.image, Math.round((art.left + dx) * dpr), Math.round((art.top + dy) * dpr));
    };

    const crisp = (value) => (Math.round(value * dpr) + 0.5) / dpr;

    const perimeterPoint = (distance, w, h) => {
      let d = ((distance % (2 * (w + h))) + 2 * (w + h)) % (2 * (w + h));
      if (d < w) return [frame.x1 + d, frame.y1, 0, -1];
      d -= w;
      if (d < h) return [frame.x2, frame.y1 + d, 1, 0];
      d -= h;
      if (d < w) return [frame.x2 - d, frame.y2, 0, 1];
      d -= w;
      return [frame.x1, frame.y2 - d, -1, 0];
    };

    const drawSpecks = (a, accent) => {
      const w = frame.x2 - frame.x1;
      const h = frame.y2 - frame.y1;
      if (w < 2 || h < 2) return;
      const perimeter = 2 * (w + h);
      const seed = frame.index + 1;
      const grid = 3;
      ctx.fillStyle = accent;
      ctx.strokeStyle = accent;

      for (let k = 0; k < s.specks; k++) {
        const period = 0.5 + noise(seed, k, 11) * 1.2;
        const t = pulse / period + noise(seed, k, 17);
        const cycle = Math.floor(t);
        const life = t - cycle;
        if (life > 0.7) continue;
        const [px, py, nx, ny] = perimeterPoint(noise(seed, k, cycle) * perimeter, w, h);
        const pick = noise(seed, k, cycle, 2);
        const size = pickSpeckSize(pick);
        const large = size >= 8;
        const out = (large ? 9 : 4) + Math.floor(noise(seed, k, cycle, 1) * 5) * grid;
        const x = frame.x1 + Math.round((px + nx * out - frame.x1) / grid) * grid;
        const y = frame.y1 + Math.round((py + ny * out - frame.y1) / grid) * grid;
        const tone = noise(seed, k, cycle, 3);
        const blink = life < 0.06 || (life > 0.32 && life < 0.36) ? 0.35 : 1;
        const alpha = a * (large ? 0.3 + 0.4 * tone : 0.3 + 0.6 * tone) * blink;
        const left = Math.round(x - size / 2);
        const top = Math.round(y - size / 2);
        ctx.globalAlpha = alpha;
        if (tone < 0.26 || (large && tone < 0.78)) {
          ctx.strokeRect(left + 0.5, top + 0.5, size, size);
          if (large && tone > 0.5) ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
        } else {
          ctx.fillRect(left, top, size, size);
        }
      }

      for (let j = 0; j < 2; j++) {
        const head = (pulse * 0.42 * s.speed + j * 0.5) * perimeter;
        for (let i = 0; i < 4; i++) {
          const [x, y] = perimeterPoint(head - i * 6, w, h);
          const size = i === 0 ? 3 : 2;
          ctx.globalAlpha = a * [0.95, 0.55, 0.32, 0.16][i];
          ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
        }
      }
      ctx.globalAlpha = 1;
    };

    const drawFrame = (accent) => {
      const glyph = glyphs[frame.index];
      if (!glyph || frame.alpha < 0.01) return;
      const a = frame.alpha;
      const x1 = crisp(frame.x1);
      const y1 = crisp(frame.y1);
      const x2 = crisp(frame.x2);
      const y2 = crisp(frame.y2);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = accent;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;

      const moved = Math.hypot(glyph.offset.x, glyph.offset.y);
      if (moved > 1) {
        const hx = (glyph.box.x1 + glyph.box.x2) / 2;
        const hy = (glyph.box.y1 + glyph.box.y2) / 2;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + glyph.offset.x, hy + glyph.offset.y);
        ctx.setLineDash([3, 4]);
        ctx.globalAlpha = 0.45 * a;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.rect(Math.round(hx) - 2, Math.round(hy) - 2, 4, 4);
        ctx.globalAlpha = 0.7 * a;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.rect(x1, y1, x2 - x1, y2 - y1);
      ctx.globalAlpha = 0.5 * a;
      ctx.stroke();

      ctx.beginPath();
      for (const [cx, cy] of [[x1, y1], [x2, y1], [x2, y2], [x1, y2]]) {
        ctx.rect(Math.round(cx) - 2, Math.round(cy) - 2, 5, 5);
      }
      ctx.globalAlpha = 0.95 * a;
      ctx.fill();
      ctx.globalAlpha = 1;

      if (s.specks > 0) drawSpecks(a, accent);

      if (!s.labels) return;
      ctx.font = LABEL_FONT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.72 * a;
      const label =
        moved > 1
          ? `${signed(Math.round(glyph.offset.x))}, ${signed(Math.round(-glyph.offset.y))}`
          : `${glyph.char}  ${Math.round(glyph.box.x2 - glyph.box.x1)} × ${Math.round(glyph.box.y2 - glyph.box.y1)}`;
      ctx.fillText(label, Math.round(frame.x1), Math.round(frame.y1) - 7);
      ctx.globalAlpha = 1;
    };

    const drawLines = (view, accent, alpha) => {
      const pad = Math.max(12, view.size * 0.12);
      const x1 = Math.round(view.left - pad);
      const x2 = Math.round(view.right + pad);
      const room = width - x2 > 64;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.strokeStyle = accent;
      ctx.fillStyle = accent;
      ctx.lineWidth = 1;
      ctx.font = LABEL_FONT;
      ctx.textBaseline = 'middle';
      ctx.textAlign = room ? 'left' : 'right';
      view.lines.forEach((line) => {
        const y = crisp(line.y);
        ctx.globalAlpha = alpha * 0.35;
        ctx.beginPath();
        ctx.moveTo(x1, y);
        ctx.lineTo(x2, y);
        ctx.stroke();
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillRect(x1 - 1, Math.round(line.y) - 1, 3, 3);
        ctx.fillRect(Math.round(x2) - 1, Math.round(line.y) - 1, 3, 3);
        if (s.labels && room) {
          ctx.globalAlpha = alpha * 0.6;
          ctx.fillText(line.label, x2 + 8, Math.round(line.y));
        }
      });
      ctx.textAlign = 'left';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
    };

    const kick = (index) => {
      const strength = (word ? word.size : 120) * 11;
      kicks.push({ index, at: pulse, velocity: strength });
      for (let d = 1; d < glyphs.length; d++) {
        const velocity = strength * Math.pow(KICK_DECAY, d);
        if (velocity < 30) break;
        for (const j of [index - d, index + d]) {
          if (j >= 0 && j < glyphs.length) kicks.push({ index: j, at: pulse + d * 0.055, velocity });
        }
      }
      wake();
    };

    const tick = (now) => {
      raf = 0;
      if (sizeDirty) {
        sizeDirty = false;
        width = Math.max(1, wrap.clientWidth);
        height = Math.max(1, wrap.clientHeight);
        dpr = Math.min(global.devicePixelRatio || 1, 2);
        const pixelWidth = Math.round(width * dpr);
        const pixelHeight = Math.round(height * dpr);
        if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
        if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const { ink, accent } = palette();
      const view = ensureLayout(ink);
      const damping = 2 * Math.sqrt(SPRING) * (1 - clamp01(s.bounce) * 0.96);

      const sweeping = s.sweep && !reducedMotion && !pointer.inside && dragging < 0;
      if (sweeping) clock += dt * s.speed;
      pulse += dt;
      let targetX = pointer.x;
      let targetY = pointer.y;
      if (sweeping) {
        targetX = view.left + (view.right - view.left) * (0.5 - 0.5 * Math.cos(clock * 0.45));
        targetY = view.top + (view.bottom - view.top) * (0.45 + 0.1 * Math.sin(clock * 0.8));
      }
      const active = pointer.inside || sweeping || dragging >= 0;
      if (active && !placed) {
        lens.x = targetX;
        lens.y = targetY;
      }
      if (active) {
        const lag = pointer.inside ? 0.05 : 0.22;
        lens.x = approach(lens.x, targetX, dt, lag);
        lens.y = approach(lens.y, targetY, dt, lag);
      }
      placed = active;
      presence = approach(presence, s.reveal === 'area' && active && dragging < 0 ? 1 : 0, dt, 0.16);

      for (let k = kicks.length - 1; k >= 0; k--) {
        if (kicks[k].at > pulse) continue;
        const glyph = glyphs[kicks[k].index];
        if (glyph) glyph.velocity.y -= kicks[k].velocity;
        kicks.splice(k, 1);
      }

      let moving = false;
      glyphs.forEach((glyph, i) => {
        if (i === dragging) {
          glyph.offset.x = approach(glyph.offset.x, pointer.x - grab.x, dt, 0.03);
          glyph.offset.y = approach(glyph.offset.y, pointer.y - grab.y, dt, 0.03);
          glyph.velocity.x = 0;
          glyph.velocity.y = 0;
          moving = true;
          return;
        }
        const { offset, velocity } = glyph;
        if (Math.abs(offset.x) < 0.05 && Math.abs(offset.y) < 0.05 && Math.hypot(velocity.x, velocity.y) < 0.5) {
          offset.x = 0;
          offset.y = 0;
          velocity.x = 0;
          velocity.y = 0;
          return;
        }
        velocity.x += (-SPRING * offset.x - damping * velocity.x) * dt;
        velocity.y += (-SPRING * offset.y - damping * velocity.y) * dt;
        offset.x += velocity.x * dt;
        offset.y += velocity.y * dt;
        moving = true;
      });

      const focus = dragging >= 0 ? dragging : active ? glyphAt(lens.x, lens.y) : -1;
      if (focus >= 0 && s.selection) {
        const glyph = glyphs[focus];
        const bx1 = glyph.box.x1 + glyph.offset.x - 6;
        const by1 = glyph.box.y1 + glyph.offset.y - 6;
        const bx2 = glyph.box.x2 + glyph.offset.x + 6;
        const by2 = glyph.box.y2 + glyph.offset.y + 6;
        if (frame.index < 0 || frame.alpha < 0.02) {
          frame.x1 = bx1;
          frame.y1 = by1;
          frame.x2 = bx2;
          frame.y2 = by2;
        }
        const glide = focus === dragging ? 0.02 : 0.08;
        frame.x1 = approach(frame.x1, bx1, dt, glide);
        frame.y1 = approach(frame.y1, by1, dt, glide);
        frame.x2 = approach(frame.x2, bx2, dt, glide);
        frame.y2 = approach(frame.y2, by2, dt, glide);
        frame.index = focus;
      }
      frame.alpha = approach(frame.alpha, focus >= 0 && s.selection ? 1 : 0, dt, 0.1);

      glyphs.forEach((glyph, i) => {
        const target = s.reveal === 'letter' && i === focus && i !== dragging ? 1 : 0;
        glyph.outline = approach(glyph.outline, target, dt, 0.09);
        if (Math.abs(glyph.outline - target) > 0.002) moving = true;
        else glyph.outline = target;
      });

      guideAlpha = approach(guideAlpha, s.guides && (focus >= 0 || presence > 0.4) ? 1 : 0, dt, 0.14);

      const hovering = focus >= 0 && pointer.inside;
      let nextCursor = '';
      if (dragging >= 0) nextCursor = 'grabbing';
      else if (hovering && s.draggable) nextCursor = 'grab';
      else if (hovering && s.clickKick) nextCursor = 'pointer';
      if (nextCursor !== cursor) {
        cursor = nextCursor;
        wrap.style.cursor = nextCursor;
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const glyph of glyphs) {
        const moved = Math.hypot(glyph.offset.x, glyph.offset.y);
        if (moved > 1) {
          ctx.globalAlpha = Math.min(1, moved / 24) * 0.55;
          blit(ctx, glyph.dashes, 0, 0);
          ctx.globalAlpha = 1;
        }
      }
      if (guideAlpha > 0.005) drawLines(view, accent, guideAlpha * 0.55);

      glyphs.forEach((glyph) => {
        if (glyph.outline < 0.999) {
          ctx.globalAlpha = 1 - glyph.outline;
          blit(ctx, glyph.fill, glyph.offset.x, glyph.offset.y);
        }
        if (glyph.outline > 0.001) {
          ctx.globalAlpha = glyph.outline;
          blit(ctx, glyph.dashes, glyph.offset.x, glyph.offset.y);
        }
        ctx.globalAlpha = 1;
      });

      drawFrame(accent);

      const settling =
        moving ||
        kicks.length > 0 ||
        (guideAlpha > 0.005 && guideAlpha < 0.995) ||
        (frame.alpha > 0.01 && frame.alpha < 0.99);
      if ((active || settling) && visible && alive) raf = requestAnimationFrame(tick);
    };

    const resize = () => {
      sizeDirty = true;
      wake();
    };

    const locate = (e) => {
      const rect = wrap.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    };
    const onMove = (e) => {
      locate(e);
      pointer.inside = true;
      wake();
    };
    const onLeave = () => {
      if (dragging >= 0) return;
      pointer.inside = false;
      wake();
    };
    const onDown = (e) => {
      locate(e);
      pointer.inside = true;
      const primary = e.pointerType !== 'mouse' || e.button === 0;
      const index = !primary ? -1 : glyphAt(pointer.x, pointer.y);
      press.x = pointer.x;
      press.y = pointer.y;
      press.time = performance.now();
      press.index = index;
      if (s.draggable && index >= 0) {
        dragging = index;
        grab.x = pointer.x - glyphs[index].offset.x;
        grab.y = pointer.y - glyphs[index].offset.y;
        wrap.setPointerCapture?.(e.pointerId);
      }
      wake();
    };
    const onUp = (e) => {
      if (dragging >= 0) {
        dragging = -1;
        wrap.releasePointerCapture?.(e.pointerId);
        const rect = wrap.getBoundingClientRect();
        pointer.inside =
          e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
      }
      if (
        e.type === 'pointerup' &&
        press.index >= 0 &&
        s.clickKick &&
        !reducedMotion &&
        performance.now() - press.time < 450
      ) {
        const rect = wrap.getBoundingClientRect();
        if (Math.hypot(e.clientX - rect.left - press.x, e.clientY - rect.top - press.y) < 6) kick(press.index);
      }
      press.index = -1;
      wake();
    };

    wrap.addEventListener('pointermove', onMove, { passive: true });
    wrap.addEventListener('pointerenter', onMove, { passive: true });
    wrap.addEventListener('pointerdown', onDown, { passive: true });
    wrap.addEventListener('pointerup', onUp, { passive: true });
    wrap.addEventListener('pointercancel', onUp, { passive: true });
    wrap.addEventListener('pointerleave', onLeave, { passive: true });

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(wrap);
    global.addEventListener('resize', resize, { passive: true });
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    intersectionObserver.observe(wrap);
    if (global.document.fonts) global.document.fonts.ready.then(fontsLoaded, fontsLoaded);

    resize();

    return {
      destroy: () => {
        alive = false;
        cancelAnimationFrame(raf);
        resizeObserver.disconnect();
        global.removeEventListener('resize', resize);
        intersectionObserver.disconnect();
        wrap.remove();
      }
    };
  }

  global.TechText = { create: createTechText };
})(window);

/**
 * CardSwap — Vanilla JS + CSS port of React Bits <CardSwap />
 * Spring-physics 3D stacked card swapper with drag/fling, hover spread,
 * cursor depth parallax, autoplay, and click-to-expand front card.
 */
(function (global) {
  'use strict';

  const PERSPECTIVE = 900;
  const TAU = Math.PI * 2;
  const STEP = 1 / 240;
  const PAD = 32;
  const AXES = ['x', 'y', 'z', 'r', 'p'];
  const DOWN = { x: 0, y: 1 };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function stackBounds({ width, height, cardDistance, verticalDistance, depth, skewAmount, visible, hoverSpread }) {
    const slope = Math.tan((skewAmount * Math.PI) / 180);
    const spread = 1 + Math.max(0, hoverSpread);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < visible; i++) {
      const scale = PERSPECTIVE / (PERSPECTIVE + i * depth);
      for (const u of [-width / 2, width / 2]) {
        for (const v of [-height / 2, height / 2]) {
          const x = (i * cardDistance * spread + u) * scale;
          const y = (-i * verticalDistance * spread + v + u * slope) * scale;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
    }
    return {
      width: Math.ceil(maxX - minX + PAD * 2),
      height: Math.ceil(maxY - minY + PAD * 2),
      originX: PAD - minX,
      originY: PAD - minY
    };
  }

  function createCardSwap(container, items, options) {
    if (!container || !items || !items.length) return null;

    const cfg = Object.assign(
      {
        width: 480,
        height: 340,
        cardDistance: 0,
        verticalDistance: 64,
        depth: 100,
        skewAmount: 0,
        visibleCards: 4,
        delay: 4200,
        autoplay: true,
        pauseOnHover: true,
        draggable: true,
        speed: 1.15,
        bounce: 0.35,
        parallax: 0.75,
        hoverSpread: 0.17,
        dim: 0.5,
        cardRadius: 18,
        intro: true,
        onChange: null,
        onFrontCardClick: null
      },
      options || {}
    );

    const count = items.length;
    const cardWidth = Math.max(40, Number(cfg.width) || 480);
    const cardHeight = Math.max(40, Number(cfg.height) || 340);
    const visible = clamp(Math.round(cfg.visibleCards), 1, Math.max(1, count));
    const speedVal = clamp(cfg.speed, 0.1, 4);
    const bounceVal = clamp(cfg.bounce, 0, 1);
    const parallaxVal = clamp(cfg.parallax, 0, 1);
    const hoverSpreadVal = Math.max(0, cfg.hoverSpread);
    const dimVal = clamp(cfg.dim, 0, 1);
    const dzVal = Math.max(0, cfg.depth);

    const bounds = stackBounds({
      width: cardWidth,
      height: cardHeight,
      cardDistance: cfg.cardDistance,
      verticalDistance: cfg.verticalDistance,
      depth: dzVal,
      skewAmount: cfg.skewAmount,
      visible,
      hoverSpread: hoverSpreadVal
    });

    const root = document.createElement('div');
    root.className = 'card-swap';
    root.tabIndex = 0;
    root.setAttribute('role', 'region');
    root.setAttribute('aria-roledescription', 'carousel');
    root.setAttribute('aria-label', 'Project Card Stack');

    const vars = {
      '--swap-tile': 'linear-gradient(155deg, rgba(255, 255, 255, 0.085) 0%, rgba(255, 255, 255, 0.035) 100%)',
      '--swap-tile-edge': 'rgba(255, 255, 255, 0.16)',
      '--swap-tile-highlight': 'rgba(255, 255, 255, 0.14)',
      '--swap-shadow': '0 28px 60px -22px rgba(0, 0, 0, 0.65), 0 10px 24px -12px rgba(0, 0, 0, 0.4)',
      '--swap-media-edge': 'rgba(255, 255, 255, 0.12)',
      '--swap-ink': '#F5F5F5',
      '--swap-badge': 'rgba(242, 106, 33, 0.18)',
      '--swap-shade': 'rgba(17, 17, 17, 0.55)',
      '--swap-w': `${cardWidth}px`,
      '--swap-h': `${cardHeight}px`,
      '--swap-ox': `${bounds.originX}px`,
      '--swap-oy': `${bounds.originY}px`,
      '--swap-stage-w': `${bounds.width}px`,
      '--swap-stage-h': `${bounds.height}px`,
      '--swap-ratio': `${bounds.width} / ${bounds.height}`,
      '--swap-radius': `${Math.max(0, cfg.cardRadius)}px`
    };
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));

    const sizer = document.createElement('div');
    sizer.className = 'card-swap-sizer';
    sizer.setAttribute('aria-hidden', 'true');
    sizer.appendChild(document.createElement('span'));

    const stage = document.createElement('div');
    stage.className = 'card-swap-stage';

    const slotRefs = [];
    const shadeRefs = [];

    items.forEach((item, index) => {
      const slotEl = document.createElement('div');
      slotEl.className = 'card-swap-slot';
      slotEl.setAttribute('data-swap-index', String(index));

      const cardEl = document.createElement('div');
      cardEl.className = 'card-swap-card';

      const itemEl = document.createElement('div');
      itemEl.className = 'card-swap-item';

      const headEl = document.createElement('div');
      headEl.className = 'card-swap-head';

      const headLeft = document.createElement('div');
      headLeft.className = 'card-swap-head-left';

      const iconEl = document.createElement('span');
      iconEl.className = 'card-swap-icon';
      iconEl.textContent = String(index + 1).padStart(2, '0');

      const titleEl = document.createElement('span');
      titleEl.className = 'card-swap-title';
      titleEl.textContent = item.title || '';

      headLeft.appendChild(iconEl);
      headLeft.appendChild(titleEl);

      const expandChip = document.createElement('span');
      expandChip.className = 'card-swap-expand-chip';
      expandChip.textContent = 'Expand +';

      headEl.appendChild(headLeft);
      headEl.appendChild(expandChip);
      itemEl.appendChild(headEl);

      if (item.image) {
        const mediaEl = document.createElement('div');
        mediaEl.className = 'card-swap-media';
        const imgEl = document.createElement('img');
        imgEl.src = item.image;
        imgEl.alt = item.alt || item.title || '';
        imgEl.draggable = false;
        mediaEl.appendChild(imgEl);
        itemEl.appendChild(mediaEl);
      }

      const rimEl = document.createElement('span');
      rimEl.className = 'card-swap-card-rim';
      rimEl.setAttribute('aria-hidden', 'true');

      cardEl.appendChild(itemEl);
      cardEl.appendChild(rimEl);

      const shadeEl = document.createElement('span');
      shadeEl.className = 'card-swap-shade';
      shadeEl.setAttribute('aria-hidden', 'true');

      slotEl.appendChild(cardEl);
      slotEl.appendChild(shadeEl);
      stage.appendChild(slotEl);

      slotRefs.push(slotEl);
      shadeRefs.push(shadeEl);
    });

    root.appendChild(sizer);
    root.appendChild(stage);
    container.appendChild(root);

    const reduce = global.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const now = performance.now();

    const deck = Array.from({ length: count }, (_, index) => ({
      el: slotRefs[index],
      shade: shadeRefs[index],
      index,
      pos: index,
      from: index,
      hold: 0,
      nudge: 0,
      phase: 'rest',
      dir: { x: 0, y: 1 },
      tilt: 0,
      top: 0,
      under: false,
      x: 0,
      y: 0,
      z: 0,
      r: 0,
      p: 0,
      v: { x: 0, y: 0, z: 0, r: 0, p: 0 }
    }));

    const state = {
      order: deck.map((c) => c.index),
      raf: 0,
      last: 0,
      timer: 0,
      queue: [],
      layers: 0,
      scale: 1,
      hovered: false,
      overCard: false,
      inView: true,
      externalPause: false,
      drag: null,
      spread: 0,
      spreadV: 0,
      px: 0,
      py: 0,
      pvx: 0,
      pvy: 0,
      tx: 0,
      ty: 0,
      frontScale: 1,
      frontScaleV: 0,
      dragged: false
    };

    const slot = (position) => {
      const q = Math.min(position, visible);
      const spread = 1 + state.spread;
      return {
        x: q * cfg.cardDistance * spread,
        y: -q * cfg.verticalDistance * spread,
        z: -q * dzVal,
        r: 0,
        p: q
      };
    };

    const clearance = (dir) => Math.abs(dir.x) * cardWidth + Math.abs(dir.y) * cardHeight + 12;

    const targetOf = (card, time) => {
      if (card.phase === 'exit') {
        const base = slot(0);
        const reach = clearance(card.dir) * 1.3;
        return { x: base.x + card.dir.x * reach, y: base.y + card.dir.y * reach, z: base.z, r: card.tilt, p: 0 };
      }
      if (card.phase === 'enter') {
        const base = slot(0);
        return { x: base.x, y: base.y + clearance(DOWN) * 1.3, z: base.z, r: 0, p: card.p };
      }
      const position = (time < card.hold ? card.from : card.pos) + card.nudge;
      return slot(Math.max(0, position));
    };

    const layerOf = (card) => {
      if (card.top) return 1000 + card.top;
      if (card.under) return 1;
      return 10 + (count - card.pos) * 2;
    };

    const write = (card) => {
      const { el, shade } = card;
      if (!el) return;
      const scaleBoost = card.pos === 0 && card.phase === 'rest' ? state.frontScale : 1;
      el.style.transform = `translate3d(${card.x.toFixed(2)}px, ${card.y.toFixed(2)}px, ${card.z.toFixed(2)}px) rotate(${card.r.toFixed(3)}deg) skewY(${cfg.skewAmount}deg) scale(${scaleBoost.toFixed(4)})`;
      el.style.zIndex = String(layerOf(card));
      const fade = clamp(visible - card.p, 0, 1);
      el.style.opacity = fade < 1 ? fade.toFixed(3) : '';
      el.style.visibility = fade <= 0.001 ? 'hidden' : '';
      if (shade) {
        const depthT = clamp(card.p / Math.max(1, visible - 1), 0, 1);
        shade.style.opacity = (dimVal * 0.62 * depthT).toFixed(3);
      }
      el.style.cursor = card.phase === 'drag' ? 'grabbing' : card.pos > 0 ? 'pointer' : 'pointer';
      if (card.pos === 0) el.setAttribute('data-front', '');
      else el.removeAttribute('data-front');
    };

    const writeStage = () => {
      const ox = bounds.originX + state.px;
      const oy = bounds.originY + state.py;
      stage.style.perspectiveOrigin = `${ox.toFixed(2)}px ${oy.toFixed(2)}px`;
    };

    const integrate = (card, target, omega, zeta, dt) => {
      const k = omega * omega;
      const d = 2 * zeta * omega;
      const steps = Math.max(1, Math.ceil(dt / STEP));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        for (const axis of AXES) {
          const velocity = card.v[axis] + (k * (target[axis] - card[axis]) - d * card.v[axis]) * h;
          card.v[axis] = velocity;
          card[axis] += velocity * h;
        }
      }
    };

    const scalar = (value, velocity, target, omega, zeta, dt) => {
      const k = omega * omega;
      const d = 2 * zeta * omega;
      const steps = Math.max(1, Math.ceil(dt / STEP));
      const h = dt / steps;
      let x = value;
      let v = velocity;
      for (let i = 0; i < steps; i++) {
        v += (k * (target - x) - d * v) * h;
        x += v * h;
      }
      return [x, v];
    };

    const frame = (time) => {
      state.raf = 0;
      const dt = state.last ? Math.min(0.05, (time - state.last) / 1000) : 1 / 60;
      state.last = time;
      const restOmega = TAU * 1.7 * speedVal;
      const restZeta = reduce ? 1 : 1 - 0.72 * bounceVal;
      const exitOmega = TAU * 1.9 * speedVal;
      let busy = false;

      const spreadTarget = state.hovered && !reduce ? hoverSpreadVal : 0;
      const frontScaleTarget = state.overCard && !reduce ? 1.08 : 1;
      [state.spread, state.spreadV] = scalar(state.spread, state.spreadV, spreadTarget, TAU * 1.4, 0.9, dt);
      [state.frontScale, state.frontScaleV] = scalar(state.frontScale, state.frontScaleV, frontScaleTarget, TAU * 1.6, 0.82, dt);
      [state.px, state.pvx] = scalar(state.px, state.pvx, reduce ? 0 : state.tx, TAU * 1.1, 1, dt);
      [state.py, state.pvy] = scalar(state.py, state.pvy, reduce ? 0 : state.ty, TAU * 1.1, 1, dt);
      if (
        Math.abs(state.spread - spreadTarget) > 0.0005 ||
        Math.abs(state.spreadV) > 0.0005 ||
        Math.abs(state.frontScale - frontScaleTarget) > 0.0005 ||
        Math.abs(state.frontScaleV) > 0.0005 ||
        Math.abs(state.px - state.tx) > 0.05 ||
        Math.abs(state.py - state.ty) > 0.05 ||
        Math.abs(state.pvx) + Math.abs(state.pvy) > 0.05
      ) {
        busy = true;
      }
      writeStage();

      for (const card of deck) {
        if (card.phase === 'drag') {
          busy = true;
          write(card);
          continue;
        }
        const target = targetOf(card, time);
        const moving = card.phase === 'exit' || card.phase === 'enter';
        integrate(card, target, moving ? exitOmega : restOmega, moving ? 1 : restZeta, dt);
        if (card.phase === 'exit') {
          const base = slot(0);
          const travelled = (card.x - base.x) * card.dir.x + (card.y - base.y) * card.dir.y;
          if (travelled >= clearance(card.dir)) {
            card.phase = 'rest';
            card.top = 0;
            card.hold = 0;
          }
        } else if (card.phase === 'enter') {
          const base = slot(0);
          if (card.y - base.y >= clearance(DOWN)) {
            card.phase = 'rest';
            card.under = false;
            card.hold = 0;
          }
        }
        if (card.hold > time || card.phase !== 'rest') busy = true;
        for (const axis of AXES) {
          const limit = axis === 'p' ? 0.001 : 0.02;
          if (Math.abs(target[axis] - card[axis]) > limit || Math.abs(card.v[axis]) > limit) busy = true;
        }
        write(card);
      }

      if (busy) {
        state.raf = requestAnimationFrame(frame);
      } else {
        state.last = 0;
        for (const card of deck) {
          if (card.top && card.phase === 'rest') card.top = 0;
        }
      }
    };

    const wake = () => {
      if (!state.raf) state.raf = requestAnimationFrame(frame);
    };

    const paused = () =>
      !cfg.autoplay ||
      count < 2 ||
      state.externalPause ||
      (cfg.pauseOnHover && state.overCard) ||
      state.drag ||
      !state.inView ||
      document.visibilityState === 'hidden';

    const schedule = () => {
      clearTimeout(state.timer);
      state.timer = 0;
      if (paused()) return;
      state.timer = global.setTimeout(() => {
        state.timer = 0;
        shift(1);
      }, Math.max(400, cfg.delay));
    };

    const settleOrder = (time, stagger) => {
      state.order.forEach((index, position) => {
        const card = deck[index];
        if (card.pos === position) return;
        card.from = card.pos;
        card.pos = position;
        card.hold = time + Math.max(0, position) * stagger;
      });
    };

    const shift = (direction, options = {}) => {
      if (count < 2) return;
      const time = performance.now();
      const stagger = 0.05 / speedVal;
      if (direction > 0) {
        const front = deck[state.order[0]];
        state.order = [...state.order.slice(1), front.index];
        settleOrder(time, stagger * 1000);
        front.phase = 'exit';
        front.dir = options.dir ?? DOWN;
        front.tilt = options.tilt ?? 0;
        front.top = ++state.layers;
        front.under = false;
        front.nudge = 0;
        front.hold = 0;
        if (options.velocity) {
          front.v.x = options.velocity.x;
          front.v.y = options.velocity.y;
        }
      } else {
        const back = deck[state.order[count - 1]];
        state.order = [back.index, ...state.order.slice(0, count - 1)];
        settleOrder(time, stagger * 1000);
        back.phase = 'enter';
        back.top = 0;
        back.under = true;
        back.nudge = 0;
        back.hold = 0;
      }
      deck.forEach((card) => {
        if (card.phase === 'rest') card.nudge = 0;
      });
      cfg.onChange?.(state.order[0]);
      wake();
      schedule();
    };

    const goTo = (position) => {
      state.queue.forEach(clearTimeout);
      state.queue = [];
      const gap = 110 / speedVal;
      for (let i = 0; i < position; i++) {
        state.queue.push(global.setTimeout(() => shift(1), i * gap));
      }
    };

    const fit = () => {
      const w = root.clientWidth;
      const h = root.clientHeight;
      const scale = Math.min(1, w / bounds.width, h > 0 ? h / bounds.height : 1);
      state.scale = scale > 0 ? scale : 1;
      stage.style.transform = `translate(-50%, -50%) scale(${state.scale.toFixed(4)})`;
    };

    const local = (event) => {
      const box = root.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top, w: box.width, h: box.height };
    };

    const onMove = (event) => {
      if (event.pointerType !== 'touch') {
        const point = local(event);
        const nx = clamp((point.x / Math.max(1, point.w)) * 2 - 1, -1, 1);
        const ny = clamp((point.y / Math.max(1, point.h)) * 2 - 1, -1, 1);
        state.tx = nx * parallaxVal * 0.35 * bounds.width;
        state.ty = ny * parallaxVal * 0.35 * bounds.height;
        state.hovered = true;
        const overCard = Boolean(event.target.closest?.('[data-swap-index]'));
        if (overCard !== state.overCard) {
          state.overCard = overCard;
          schedule();
        }
        wake();
      }
      const drag = state.drag;
      if (!drag || drag.id !== event.pointerId) return;
      const dx = (event.clientX - drag.startX) / state.scale;
      const dy = (event.clientY - drag.startY) / state.scale;
      if (!drag.active) {
        if (Math.hypot(dx, dy) < 5) return;
        drag.active = true;
        state.dragged = true;
        const card = deck[drag.index];
        card.phase = 'drag';
        card.v = { x: 0, y: 0, z: 0, r: 0, p: 0 };
        root.setPointerCapture?.(event.pointerId);
        root.style.cursor = 'grabbing';
      }
      const card = deck[drag.index];
      const base = slot(0);
      card.x = base.x + dx;
      card.y = base.y + dy;
      card.z = base.z;
      card.r = clamp(dx * 0.035, -9, 9);
      card.p = 0;
      const time = performance.now();
      drag.samples.push({ x: card.x, y: card.y, t: time });
      while (drag.samples.length > 2 && time - drag.samples[0].t > 90) drag.samples.shift();
      const progress = clamp(Math.hypot(dx, dy) / (Math.min(cardWidth, cardHeight) * 0.3), 0, 1);
      const next = deck[state.order[1]];
      if (next && next.phase === 'rest') next.nudge = -0.22 * progress;
      wake();
    };

    const onLeave = (event) => {
      if (event.pointerType === 'touch') return;
      if (state.drag?.active) return;
      state.hovered = false;
      state.overCard = false;
      state.tx = 0;
      state.ty = 0;
      schedule();
      wake();
    };

    const onDown = (event) => {
      state.dragged = false;
      if (!cfg.draggable || event.button > 0 || count < 2) return;
      const target = event.target.closest?.('[data-swap-index]');
      if (!target || !root.contains(target)) return;
      state.overCard = true;
      wake();
      const index = Number(target.getAttribute('data-swap-index'));
      if (index !== state.order[0] || deck[index].phase !== 'rest') return;
      state.drag = {
        id: event.pointerId,
        index,
        startX: event.clientX,
        startY: event.clientY,
        active: false,
        samples: []
      };
      schedule();
    };

    const onUp = (event) => {
      const drag = state.drag;
      if (!drag || drag.id !== event.pointerId) return;
      state.drag = null;
      root.style.cursor = '';
      if (!drag.active) {
        schedule();
        return;
      }
      root.releasePointerCapture?.(event.pointerId);
      const card = deck[drag.index];
      const base = slot(0);
      const first = drag.samples[0];
      const lastSample = drag.samples[drag.samples.length - 1];
      const span = first && lastSample ? Math.max(0.016, (lastSample.t - first.t) / 1000) : 1;
      const velocity =
        first && lastSample && lastSample !== first
          ? { x: (lastSample.x - first.x) / span, y: (lastSample.y - first.y) / span }
          : { x: 0, y: 0 };
      const offset = { x: card.x - base.x, y: card.y - base.y };
      const distance = Math.hypot(offset.x, offset.y);
      const fling = Math.hypot(velocity.x, velocity.y);
      const next = deck[state.order[1]];
      if (next) next.nudge = 0;
      if (event.type !== 'pointercancel' && (distance > Math.min(cardWidth, cardHeight) * 0.3 || fling > 700)) {
        const aim = { x: offset.x + velocity.x * 0.12, y: offset.y + velocity.y * 0.12 };
        const length = Math.hypot(aim.x, aim.y) || 1;
        card.phase = 'rest';
        shift(1, {
          dir: { x: aim.x / length, y: aim.y / length },
          tilt: card.r,
          velocity
        });
      } else {
        card.phase = 'rest';
        card.v.x = velocity.x;
        card.v.y = velocity.y;
        wake();
        schedule();
      }
    };

    const onClick = (event) => {
      if (state.dragged) {
        state.dragged = false;
        return;
      }
      const target = event.target.closest?.('[data-swap-index]');
      if (!target || !root.contains(target)) return;
      state.overCard = true;
      wake();
      const index = Number(target.getAttribute('data-swap-index'));
      const position = state.order.indexOf(index);
      if (position === 0) {
        cfg.onFrontCardClick?.(index);
      } else if (position > 0) {
        goTo(position);
      }
    };

    const onKeyDown = (event) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        shift(1);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        shift(-1);
      }
    };

    const onVisibility = () => schedule();

    if (cfg.intro && !reduce) {
      deck.forEach((card) => {
        card.from = 0;
        card.hold = now + (card.pos * 70) / speedVal;
      });
      stage.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
    } else {
      deck.forEach((card) => {
        Object.assign(card, slot(card.pos));
      });
    }

    fit();
    writeStage();
    deck.forEach((card) => write(card));
    wake();
    cfg.onChange?.(state.order[0]);

    const resizeObserver = new ResizeObserver(fit);
    resizeObserver.observe(root);
    const intersectionObserver = new IntersectionObserver((entries) => {
      state.inView = entries[entries.length - 1]?.isIntersecting ?? true;
      schedule();
    });
    intersectionObserver.observe(root);

    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerleave', onLeave);
    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', onUp);
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibility);
    schedule();

    return {
      next: () => shift(1),
      prev: () => shift(-1),
      setPaused: (val) => {
        state.externalPause = Boolean(val);
        schedule();
      },
      destroy: () => {
        cancelAnimationFrame(state.raf);
        clearTimeout(state.timer);
        state.queue.forEach(clearTimeout);
        resizeObserver.disconnect();
        intersectionObserver.disconnect();
        root.remove();
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }

  global.CardSwap = { create: createCardSwap };
})(window);

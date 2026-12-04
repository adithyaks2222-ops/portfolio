/**
 * VariableProximity — Vanilla JS + CSS port of React Bits <VariableProximity />
 * Shared RAF + IntersectionObserver engine for all non-card text elements.
 */
(function (global) {
  'use strict';

  const GAUSSIAN_EDGE = Math.exp(-2);

  const parseSettings = (settings) =>
    settings
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [name, value] = part.split(/\s+/);
        return [name.replace(/['"]/g, ''), Number.parseFloat(value)];
      });

  const strengthAt = (distance, radius, falloff) => {
    if (distance >= radius) return 0;
    const norm = 1 - distance / radius;
    switch (falloff) {
      case 'exponential':
        return norm * norm;
      case 'gaussian':
        return (Math.exp(-2 * (distance / radius) ** 2) - GAUSSIAN_EDGE) / (1 - GAUSSIAN_EDGE);
      case 'linear':
      default:
        return norm;
    }
  };

  function wrapTextNodes(rootEl, fromSettings) {
    const letters = [];
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && node.nodeValue.trim().length > 0) {
        textNodes.push(node);
      }
    }

    textNodes.forEach((tNode) => {
      const text = tNode.nodeValue;
      const frag = document.createDocumentFragment();
      const tokens = text.split(/(\s+)/);
      tokens.forEach((token) => {
        if (!token) return;
        if (/^\s+$/.test(token)) {
          frag.appendChild(document.createTextNode(' '));
          return;
        }
        const wordSpan = document.createElement('span');
        wordSpan.className = 'vp-word';
        Array.from(token).forEach((ch) => {
          const chSpan = document.createElement('span');
          chSpan.className = 'vp-letter';
          chSpan.textContent = ch;
          chSpan.style.fontVariationSettings = fromSettings;
          chSpan.setAttribute('aria-hidden', 'true');
          wordSpan.appendChild(chSpan);
          letters.push(chSpan);
        });
        frag.appendChild(wordSpan);
      });
      tNode.parentNode.replaceChild(frag, tNode);
    });

    return letters;
  }

  function init(selectorOrElements, options) {
    const reduced = global.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const isTouch = global.matchMedia?.('(hover: none)').matches ?? false;
    if (reduced || isTouch) return null;

    const cfg = Object.assign(
      {
        fromFontVariationSettings: "'wght' 400, 'opsz' 9",
        toFontVariationSettings: "'wght' 850, 'opsz' 40",
        radius: 140,
        falloff: 'gaussian',
        smoothing: 0.2,
        scale: 1.18,
        lift: 0.16
      },
      options || {}
    );

    const fromMap = new Map(parseSettings(cfg.fromFontVariationSettings));
    const toMap = new Map(parseSettings(cfg.toFontVariationSettings));
    const axes = Array.from(fromMap.entries()).map(([axis, fromValue]) => ({
      axis,
      fromValue,
      toValue: toMap.get(axis) ?? fromValue
    }));

    const settingsAt = (level) =>
      axes.map(({ axis, fromValue, toValue }) => `'${axis}' ${(fromValue + (toValue - fromValue) * level).toFixed(1)}`).join(', ');

    const growth = (Number(cfg.scale) || 1) - 1;
    const rise = Number(cfg.lift) || 0;
    const transformed = growth !== 0 || rise !== 0;

    const elements =
      typeof selectorOrElements === 'string'
        ? Array.from(document.querySelectorAll(selectorOrElements))
        : Array.from(selectorOrElements || []);

    const instances = [];
    elements.forEach((el) => {
      if (!el || el.dataset.vpInit === 'true') return;
      el.dataset.vpInit = 'true';
      el.classList.add('variable-proximity');
      if (!el.getAttribute('aria-label')) {
        el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
      }
      const letters = wrapTextNodes(el, cfg.fromFontVariationSettings);
      if (!letters.length) return;
      instances.push({
        el,
        letters,
        levels: new Float32Array(letters.length),
        targets: new Float32Array(letters.length),
        written: new Array(letters.length),
        moved: new Array(letters.length),
        visible: true
      });
    });

    if (!instances.length) return null;

    if ('IntersectionObserver' in global) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          const inst = instances.find((item) => item.el === entry.target);
          if (inst) inst.visible = entry.isIntersecting;
        });
      });
      instances.forEach((inst) => io.observe(inst.el));
    }

    const pointer = { x: 0, y: 0, active: false };
    let raf = 0;
    let lastTime = 0;
    let dirty = true;

    const tick = (now) => {
      raf = 0;
      const delta = lastTime ? Math.min(now - lastTime, 64) : 16;
      lastTime = now;
      const ease = cfg.smoothing > 0 ? 1 - Math.exp(-delta / (cfg.smoothing * 400)) : 1;
      let settling = false;

      for (let i = 0; i < instances.length; i++) {
        const inst = instances[i];
        if (!inst.visible) continue;

        if (dirty) {
          inst.targets.fill(0);
          if (pointer.active) {
            const area = inst.el.getBoundingClientRect();
            const dx = Math.max(area.left - pointer.x, 0, pointer.x - area.right);
            const dy = Math.max(area.top - pointer.y, 0, pointer.y - area.bottom);
            if (dx * dx + dy * dy < cfg.radius * cfg.radius) {
              for (let j = 0; j < inst.letters.length; j++) {
                const rect = inst.letters[j].getBoundingClientRect();
                const dist = Math.hypot(
                  pointer.x - (rect.left + rect.width * 0.5),
                  pointer.y - (rect.top + rect.height * 0.5)
                );
                inst.targets[j] = strengthAt(dist, cfg.radius, cfg.falloff);
              }
            }
          }
        }

        for (let j = 0; j < inst.letters.length; j++) {
          const target = inst.targets[j];
          const current = inst.levels[j];
          let next = current + (target - current) * ease;
          if (Math.abs(target - next) < 0.002) {
            next = target;
          } else {
            settling = true;
          }
          inst.levels[j] = next;

          const settings = next === 0 ? cfg.fromFontVariationSettings : settingsAt(next);
          if (inst.written[j] !== settings) {
            inst.written[j] = settings;
            inst.letters[j].style.fontVariationSettings = settings;
          }

          if (transformed) {
            const shift =
              next === 0
                ? ''
                : `translateY(${(-rise * next).toFixed(3)}em) scale(${(1 + growth * next).toFixed(3)})`;
            if (inst.moved[j] !== shift) {
              inst.moved[j] = shift;
              inst.letters[j].style.transform = shift;
            }
          }
        }
      }

      dirty = false;
      if (settling) {
        raf = requestAnimationFrame(tick);
      } else {
        lastTime = 0;
      }
    };

    const schedule = () => {
      dirty = true;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    global.addEventListener(
      'mousemove',
      (e) => {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.active = true;
        schedule();
      },
      { passive: true }
    );
    global.addEventListener('scroll', schedule, { passive: true });
    global.document.documentElement.addEventListener('mouseleave', () => {
      pointer.active = false;
      schedule();
    });

    return { count: instances.length };
  }

  global.VariableProximity = { init };
})(window);

/**
 * ============================================================================
 * HERO SWARM CINEMATIC RECONSTRUCTION ENGINE
 * Professional 11-Cursor Collaborative Hero Typography & Frame Reconstruction
 *
 * Architecture & Motion Design:
 * - Master Timeline: Exactly 4.5 seconds (0 - 4500ms) with strict phase synchronization:
 *   [0-300ms]   Initial frame & text composition preparation (zero jitter)
 *   [300-650ms] Staggered curved-path cursor entrances
 *   [650-900ms] Settling into initial holding positions & frame anchors
 *   [900-2700ms] Letter-by-letter typing driven by central timing reference
 *   [2700-3200ms] Final character hold & subtle settle damping
 *   [3200-3600ms] Controlled, intentional convergence into final formation
 *   [3600-4100ms] Coordinated simultaneous departure outwards along individual vectors
 *   [4100-4500ms] Soft translucent paper overlay cross-fade & live interactive hand-off
 *
 * 11-Cursor System Roster:
 * - 1 Primary Cursor: AKS (Active master typing head & caret)
 * - 5 Collaborative Cursors: Syntax (Title L1), Type (Title L2), Inspect (Copy S1),
 *   Pixel (Copy S2), Trace (Aside Metadata) anticipating typing progression
 * - 5 Support Cursors: Kernel (Title Frame), Design (Copy Frame), Grid (Aside Frame),
 *   Vector (Atom Calipers), Core (Atom Nucleus Seating)
 *
 * Performance:
 * - Upfront character geometry pre-calculation (zero DOM layout thrashing during 60fps loop)
 * - Viewport bounds clamping & responsive scaling for desktop and mobile devices
 * ============================================================================
 */

(function () {
  'use strict';

  // --- 1. Vector & Easing Helpers ---
  function smoothstep(t) {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  }

  function smootherstep(t) {
    const c = Math.max(0, Math.min(1, t));
    return c * c * c * (c * (c * 6 - 15) + 10);
  }

  class Vec2 {
    constructor(x = 0, y = 0) {
      this.x = x;
      this.y = y;
    }
    set(x, y) {
      this.x = x;
      this.y = y;
      return this;
    }
    add(v) {
      this.x += v.x;
      this.y += v.y;
      return this;
    }
    sub(v) {
      this.x -= v.x;
      this.y -= v.y;
      return this;
    }
    mult(n) {
      this.x *= n;
      this.y *= n;
      return this;
    }
    mag() {
      return Math.hypot(this.x, this.y);
    }
    dist(v) {
      return Math.hypot(this.x - v.x, this.y - v.y);
    }
    copy() {
      return new Vec2(this.x, this.y);
    }
  }

  // --- 2. Swarm Agent Representation with Second-Order Spring Dynamics ---
  class SwarmAgent {
    constructor(name, color, startPos, roleType = 'collaborative') {
      this.name = name;
      this.color = color;
      this.pos = startPos.copy();
      this.target = startPos.copy();
      this.startPos = startPos.copy();
      this.vel = new Vec2(0, 0);
      this.scale = 1;
      this.angle = 0;
      this.clicking = false;
      this.stiffness = 0.085;
      this.damping = 0.74;
      this.maxSpeed = 24;
      this.visible = false;
      this.roleType = roleType; // 'primary', 'collaborative', 'support'
      this.opacity = 0;
    }

    setTarget(x, y, stiffness = 0.085, damping = 0.74, maxSpeed = 24) {
      if (!isNaN(x) && x !== null) this.target.x = x;
      if (!isNaN(y) && y !== null) this.target.y = y;
      this.stiffness = stiffness;
      this.damping = damping;
      this.maxSpeed = maxSpeed;
    }

    update() {
      // Second-order critically damped spring physics for buttery smooth, natural movement
      const fx = (this.target.x - this.pos.x) * this.stiffness;
      const fy = (this.target.y - this.pos.y) * this.stiffness;

      this.vel.x = (this.vel.x + fx) * this.damping;
      this.vel.y = (this.vel.y + fy) * this.damping;

      const spd = this.vel.mag();
      if (spd > this.maxSpeed) {
        this.vel.mult(this.maxSpeed / spd);
      }

      this.pos.x += this.vel.x;
      this.pos.y += this.vel.y;

      // Natural subtle dynamic banking into horizontal velocity vector (max ~6deg)
      const targetAngle = Math.max(-0.11, Math.min(0.11, this.vel.x * 0.007));
      this.angle += (targetAngle - this.angle) * 0.16;
    }

    render(ctx) {
      if (!this.visible || this.opacity <= 0.01) return;

      const x = Math.round(this.pos.x);
      const y = Math.round(this.pos.y);

      ctx.save();
      ctx.globalAlpha = this.opacity;
      ctx.translate(x, y);
      ctx.rotate(this.angle);
      ctx.scale(this.scale, this.scale);

      // Natural elevation shadow
      ctx.shadowColor = 'rgba(23, 24, 22, 0.22)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;

      // Figma-style vector cursor arrow
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 16.5);
      ctx.lineTo(4.2, 12.3);
      ctx.lineTo(7.5, 19.5);
      ctx.lineTo(10.5, 18.2);
      ctx.lineTo(7.2, 11.2);
      ctx.lineTo(13.5, 11.2);
      ctx.closePath();

      ctx.fillStyle = this.color;
      ctx.fill();

      ctx.lineWidth = 1.25;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      // Reset shadow for text badge
      ctx.shadowColor = 'transparent';

      // Collaborator Pill Badge
      const badgeText = this.name;
      ctx.font = '600 10px "DM Mono", monospace';
      const textWidth = ctx.measureText(badgeText).width;
      const padX = 6;
      const badgeH = 17;
      const badgeW = textWidth + padX * 2;
      const badgeX = 13;
      const badgeY = 12;

      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 4);
      } else {
        ctx.rect(badgeX, badgeY, badgeW, badgeH);
      }
      ctx.fillStyle = this.color;
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2);

      // Click ripple effect if clicking
      if (this.clicking) {
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  // --- 3. Hero Swarm Orchestrator ---
  class HeroSwarmController {
    constructor() {
      this.overlay = null;
      this.canvas = null;
      this.ctx = null;
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.rafId = null;
      this.startTime = null;
      this.duration = 4500; // Exactly 4.5 seconds per master timeline specification
      this.agents = [];
      this.hasPlayed = false;
      this.isFinished = false;
      this.onCompleteCallback = null;

      // Element Rects
      this.rects = {
        eyebrow: null,
        title: null,
        copy: null,
        aside: null,
        atom: null,
        header: null
      };

      // Element References
      this.elements = {
        eyebrow: null,
        title: null,
        bottom: null,
        copy: null,
        aside: null,
        atom: null,
        header: null
      };

      // Sentence Typist Trackers with Pre-Calculated Geometry
      this.trackers = {
        eyebrow: null,
        title1: null,
        title2: null,
        copy1: null,
        copy2: null,
        aside: null
      };

      // Active Typing Carets
      this.carets = [];

      // Construction Frame Progress Trackers
      this.ops = {
        eyebrowBox: 0,
        titleBox: 0,
        copyBox: 0,
        asideBox: 0,
        atomRings: 0,
        atomCrosshair: 0,
        atomOpacity: 0,
        guidesAlpha: 0
      };
    }

    measureHeroElements() {
      const hero = document.querySelector('.hero');
      if (!hero) return false;

      const eyebrow = hero.querySelector('.eyebrow');
      const title = hero.querySelector('.hero-title');
      const bottom = hero.querySelector('.hero-bottom');
      const copy = hero.querySelector('.hero-copy');
      const aside = hero.querySelector('.hero-aside');
      const atom = hero.querySelector('.hero-art');
      const header = document.querySelector('.site-header');

      // Ensure parents are untransformed so rects are measured at exact natural pixel positions
      if (eyebrow) { eyebrow.style.transform = 'none'; }
      if (title) { title.style.transform = 'none'; }
      if (bottom) { bottom.style.transform = 'none'; bottom.style.opacity = '1'; }
      if (copy) { copy.style.transform = 'none'; }
      if (aside) { aside.style.transform = 'none'; }

      this.elements = { eyebrow, title, bottom, copy, aside, atom, header };

      const getSafeRect = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          x: Math.round(r.left),
          y: Math.round(r.top),
          width: Math.round(r.width),
          height: Math.round(r.height),
          cx: Math.round(r.left + r.width / 2),
          cy: Math.round(r.top + r.height / 2)
        };
      };

      this.rects = {
        eyebrow: getSafeRect(eyebrow),
        title: getSafeRect(title),
        copy: getSafeRect(copy),
        aside: getSafeRect(aside),
        atom: getSafeRect(atom),
        header: getSafeRect(header)
      };

      return true;
    }

    setupDOM() {
      window.scrollTo(0, 0);
      document.body.style.overflow = 'hidden';
      document.body.classList.add('swarm-typing-active');

      // 1. Last-Frame Overlay (starts transparent so live building is 100% visible)
      this.overlay = document.createElement('div');
      this.overlay.className = 'hero-swarm-overlay';
      document.body.appendChild(this.overlay);

      // 2. High-DPI Canvas for 11 cursors, frames & badges
      this.canvas = document.createElement('canvas');
      this.canvas.className = 'hero-swarm-canvas';
      this.canvas.setAttribute('aria-hidden', 'true');
      this.resizeCanvas();
      document.body.appendChild(this.canvas);
      this.ctx = this.canvas.getContext('2d');

      // 3. Prepare hero element container visibility & untransformed baseline BEFORE character measuring
      const el = this.elements;
      if (el.bottom) {
        el.bottom.style.opacity = '1';
        el.bottom.style.transform = 'none';
        el.bottom.style.transition = 'none';
      }
      if (el.eyebrow) {
        el.eyebrow.style.opacity = '1';
        el.eyebrow.style.clipPath = '';
      }
      if (el.title) {
        el.title.style.opacity = '1';
        el.title.style.clipPath = '';
      }
      if (el.copy) {
        el.copy.style.opacity = '1';
        el.copy.style.clipPath = '';
      }
      if (el.aside) {
        el.aside.style.opacity = '1';
        el.aside.style.clipPath = '';
      }
      if (el.atom) {
        el.atom.style.opacity = '0';
        el.atom.style.transition = 'opacity 0.4s ease, transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
      }
      if (el.header) {
        el.header.style.opacity = '0';
        el.header.style.transition = 'opacity 0.4s ease';
      }

      // 4. Prepare character wrapping & upfront pre-calculated geometric bounds
      this.setupTypingTrackers();
    }

    setupTypingTrackers() {
      const el = this.elements;

      const wrapCharsInTextNode = (textNode, segName, charList) => {
        const text = textNode.nodeValue;
        if (!text || text.length === 0) return;
        // Avoid standalone inter-tag newline whitespace producing collapsed empty boxes
        if (text.trim().length === 0 && text.indexOf('\n') !== -1) return;

        const frag = document.createDocumentFragment();
        for (let i = 0; i < text.length; i++) {
          const span = document.createElement('span');
          span.className = 'swarm-char';
          span.textContent = text[i];
          span.style.opacity = '0';
          span.style.display = 'inline';
          span.dataset.seg = segName;
          frag.appendChild(span);
          charList.push(span);
        }
        textNode.parentNode.replaceChild(frag, textNode);
      };

      const createTracker = (targetEl, origHTML, chars) => {
        // Pre-compute & cache exact character coordinates upfront (prevents DOM layout thrashing during RAF)
        let lastValidRect = null;
        const charRects = chars.map((span) => {
          const r = span.getBoundingClientRect();
          if (r.width > 0 || r.height > 0 || r.left > 0 || r.top > 0) {
            lastValidRect = {
              x: Math.round(r.left),
              y: Math.round(r.top),
              left: Math.round(r.left),
              top: Math.round(r.top),
              right: Math.round(r.right),
              bottom: Math.round(r.bottom),
              width: Math.round(r.width),
              height: Math.round(r.height)
            };
            return lastValidRect;
          }
          if (lastValidRect) {
            return { ...lastValidRect };
          }
          const elR = targetEl ? targetEl.getBoundingClientRect() : { left: 50, top: 50, width: 20, height: 20 };
          return {
            x: Math.round(elR.left),
            y: Math.round(elR.top),
            left: Math.round(elR.left),
            top: Math.round(elR.top),
            right: Math.round(elR.left + 10),
            bottom: Math.round(elR.top + 20),
            width: 10,
            height: 20
          };
        });

        return {
          el: targetEl,
          originalHTML: origHTML,
          chars,
          rects: charRects,
          revealCount: 0,
          setCount(count) {
            const c = Math.min(Math.max(count, 0), chars.length);
            for (let i = 0; i < c; i++) {
              chars[i].style.opacity = '1';
            }
            for (let i = c; i < chars.length; i++) {
              chars[i].style.opacity = '0';
            }
            this.revealCount = c;
            if (c > 0 && c <= chars.length) {
              return { span: chars[c - 1], rect: this.rects[c - 1] };
            }
            return { span: chars[0] || null, rect: this.rects[0] || null };
          },
          restore() {
            if (targetEl && origHTML) targetEl.innerHTML = origHTML;
          }
        };
      };

      // 1. Eyebrow
      if (el.eyebrow) {
        const orig = el.eyebrow.innerHTML;
        const chars = [];
        Array.from(el.eyebrow.childNodes).forEach(node => {
          if (node.nodeType === 3) wrapCharsInTextNode(node, 'eyebrow', chars);
        });
        this.trackers.eyebrow = createTracker(el.eyebrow, orig, chars);
      }

      // 2. Title (split into Line 1 and Line 2 by <br>)
      if (el.title) {
        const orig = el.title.innerHTML;
        const chars1 = [];
        const chars2 = [];
        let isLine2 = false;

        const walkTitle = (node) => {
          if (node.nodeType === 3) {
            wrapCharsInTextNode(node, isLine2 ? 'title-2' : 'title-1', isLine2 ? chars2 : chars1);
          } else if (node.nodeType === 1) {
            if (node.tagName === 'BR') {
              isLine2 = true;
              return;
            }
            Array.from(node.childNodes).forEach(walkTitle);
          }
        };
        Array.from(el.title.childNodes).forEach(walkTitle);

        this.trackers.title1 = createTracker(el.title, orig, chars1);
        this.trackers.title2 = createTracker(el.title, orig, chars2);
      }

      // 3. Copy (split into Sentence 1 and Sentence 2)
      if (el.copy) {
        const orig = el.copy.innerHTML;
        const chars1 = [];
        const chars2 = [];
        let isSentence2 = false;

        const walkCopy = (node) => {
          if (node.nodeType === 3) {
            wrapCharsInTextNode(node, isSentence2 ? 'copy-2' : 'copy-1', isSentence2 ? chars2 : chars1);
          } else if (node.nodeType === 1) {
            if (node.tagName === 'EM') {
              Array.from(node.childNodes).forEach(child => {
                if (child.nodeType === 3) wrapCharsInTextNode(child, 'copy-1', chars1);
              });
              isSentence2 = true;
              return;
            }
            Array.from(node.childNodes).forEach(walkCopy);
          }
        };
        Array.from(el.copy.childNodes).forEach(walkCopy);

        this.trackers.copy1 = createTracker(el.copy, orig, chars1);
        this.trackers.copy2 = createTracker(el.copy, orig, chars2);
      }

      // 4. Aside
      if (el.aside) {
        const orig = el.aside.innerHTML;
        const chars = [];

        const walkAside = (node) => {
          if (node.nodeType === 3) {
            wrapCharsInTextNode(node, 'aside', chars);
          } else if (node.nodeType === 1) {
            Array.from(node.childNodes).forEach(walkAside);
          }
        };
        Array.from(el.aside.childNodes).forEach(walkAside);

        this.trackers.aside = createTracker(el.aside, orig, chars);
      }
    }

    resizeCanvas() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (this.canvas) {
        this.canvas.width = this.width * this.dpr;
        this.canvas.height = this.height * this.dpr;
        this.canvas.style.width = this.width + 'px';
        this.canvas.style.height = this.height + 'px';
      }
    }

    /**
     * 11 Cursors Structured by Clear Operational Roles:
     * - 1 Primary Typing Head (AKS)
     * - 5 Collaborative Advance Cursors (Syntax, Type, Inspect, Pixel, Trace)
     * - 5 Structural Support & Frame Cursors (Kernel, Design, Grid, Vector, Core)
     */
    initAgents() {
      const W = this.width;
      const H = this.height;
      const isMobile = W <= 768;
      const globalScale = isMobile ? 0.82 : 1.0;

      this.agents = [
        // 1. PRIMARY CURSOR: Master Typing Lead & Caret Head
        new SwarmAgent('AKS', '#F26A21', new Vec2(-80, H * 0.22), 'primary'),

        // COLLABORATIVE CURSORS (5 Agents anticipating upcoming words & sequences)
        new SwarmAgent('Syntax', '#242424', new Vec2(W * 0.28, -80), 'collaborative'),   // Title Line 1 advance
        new SwarmAgent('Type', '#D85816', new Vec2(-90, H * 0.48), 'collaborative'),     // Title Line 2 advance
        new SwarmAgent('Inspect', '#F26A21', new Vec2(-80, H * 0.82), 'collaborative'),  // Copy S1 advance
        new SwarmAgent('Pixel', '#B8450A', new Vec2(W * 0.62, H + 80), 'collaborative'), // Copy S2 advance
        new SwarmAgent('Trace', '#2E2E2E', new Vec2(W * 0.85, -80), 'collaborative'),    // Aside Card advance

        // SUPPORT CURSORS (5 Agents maintaining coordinated bounding frames, calipers & structure)
        new SwarmAgent('Kernel', '#171717', new Vec2(W + 90, H * 0.16), 'support'),     // Headline Bounding Frame
        new SwarmAgent('Design', '#333333', new Vec2(W * 0.45, H + 80), 'support'),     // Description Bounding Frame
        new SwarmAgent('Grid', '#202020', new Vec2(W + 90, H * 0.82), 'support'),       // Aside Card Frame
        new SwarmAgent('Vector', '#E45B14', new Vec2(W + 90, H * 0.58), 'support'),     // Atom Orbit Calipers
        new SwarmAgent('Core', '#1A1A1A', new Vec2(-90, H * 0.72), 'support')           // Atom Nucleus Seating
      ];

      this.agents.forEach(ag => { ag.scale = globalScale; });
    }

    start(options = {}) {
      if (this.hasPlayed || sessionStorage.getItem('hero_swarm_played') === '1') {
        this.hasPlayed = true;
        this.isFinished = true;
        this.revealHeroImmediately();
        if (typeof options.onComplete === 'function') options.onComplete();
        return;
      }

      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      // Note: Full mobile support is active; only bypass if user explicitly requested reduced motion
      if (prefersReduced) {
        this.hasPlayed = true;
        this.isFinished = true;
        sessionStorage.setItem('hero_swarm_played', '1');
        this.revealHeroImmediately();
        if (typeof options.onComplete === 'function') options.onComplete();
        return;
      }

      this.onCompleteCallback = options.onComplete || null;
      this.hasPlayed = true;
      sessionStorage.setItem('hero_swarm_played', '1');

      this.measureHeroElements();
      this.setupDOM();
      this.initAgents();

      this.startTime = performance.now();
      this.loop = this.loop.bind(this);
      this.rafId = requestAnimationFrame(this.loop);
    }

    revealHeroImmediately() {
      document.body.style.overflow = '';
      document.body.classList.remove('swarm-typing-active');

      if (this.trackers) {
        if (this.trackers.eyebrow) this.trackers.eyebrow.restore();
        if (this.trackers.title1) this.trackers.title1.restore();
        if (this.trackers.copy1) this.trackers.copy1.restore();
        if (this.trackers.aside) this.trackers.aside.restore();
      }

      const hero = document.querySelector('.hero');
      if (hero) {
        const els = hero.querySelectorAll('.eyebrow, .hero-title, .hero-bottom, .hero-copy, .hero-aside, .hero-art');
        els.forEach((el) => {
          el.style.opacity = '1';
          el.style.clipPath = '';
          el.style.transform = '';
          el.style.transition = '';
        });
      }
      const siteHeader = document.querySelector('.site-header');
      if (siteHeader) {
        siteHeader.style.opacity = '1';
        siteHeader.style.transition = '';
      }
    }

    loop(now) {
      const elapsed = now - this.startTime;
      const progress = Math.min(elapsed / this.duration, 1);

      this.carets = []; // Reset active typing carets for current frame
      this.updateChoreography(elapsed);
      this.render();

      if (progress < 1) {
        this.rafId = requestAnimationFrame(this.loop);
      } else {
        this.finish();
      }
    }

    /**
     * Master Timeline Choreography Implementation:
     * - [0-300ms]: Initial intro frame establishment (zero jitter, text composition prepared)
     * - [300-650ms]: Staggered, individual curved entrance paths
     * - [650-900ms]: Settling into initial holding positions
     * - [900-2700ms]: Active letter-by-letter typing driven by central timing reference
     * - [2700-3200ms]: Final character hold & subtle settle damping
     * - [3200-3600ms]: Coordinated final formation convergence
     * - [3600-4100ms]: Simultaneous coordinated departure outwards
     * - [4100-4500ms]: Smooth overlay cross-fade & live interactive hand-off
     */
    updateChoreography(elapsed) {
      const W = this.width;
      const H = this.height;
      const r = this.rects;
      const el = this.elements;
      const tr = this.trackers;

      // Safe viewport boundary clamping helper (ensures cursors stay strictly within viewport on mobile)
      const clampX = (val, pad = 12) => Math.max(pad, Math.min(W - pad, val));
      const clampY = (val, pad = 12) => Math.max(pad, Math.min(H - pad, val));

      // Agents Map
      const agAKS = this.agents[0];     // Primary typing lead
      const agSyntax = this.agents[1];  // Collaborative: Title L1 advance
      const agType = this.agents[2];    // Collaborative: Title L2 advance
      const agInspect = this.agents[3]; // Collaborative: Copy S1 advance
      const agPixel = this.agents[4];   // Collaborative: Copy S2 advance
      const agTrace = this.agents[5];   // Collaborative: Aside metadata advance
      const agKernel = this.agents[6];  // Support: Headline Bounding Frame
      const agDesign = this.agents[7];  // Support: Description Bounding Frame
      const agGrid = this.agents[8];    // Support: Aside Card Frame
      const agVector = this.agents[9];  // Support: Atom Orbit Calipers
      const agCore = this.agents[10];   // Support: Atom Nucleus

      // -------------------------------------------------------------
      // INTERVAL 1: 0–300ms (Initial intro frame, composition prep, zero movement)
      // -------------------------------------------------------------
      if (elapsed < 300) {
        this.ops.guidesAlpha = 0;
        this.agents.forEach(ag => {
          ag.visible = false;
          ag.opacity = 0;
        });
        return;
      }

      // -------------------------------------------------------------
      // INTERVAL 2: 300–650ms (Staggered individual entrance paths)
      // -------------------------------------------------------------
      if (elapsed < 650) {
        const pIntro = (elapsed - 300) / 350;
        this.ops.guidesAlpha = pIntro * 0.35;

        // Reveal agents with natural staggered entry
        this.agents.forEach((ag, idx) => {
          const delay = idx * 0.045; // ~15ms stagger per agent
          const localP = Math.min(Math.max((pIntro - delay) / (1 - delay), 0), 1);
          if (localP > 0) {
            ag.visible = true;
            ag.opacity = Math.min(localP * 1.5, 1);
          }
        });

        // Individual curved entry targets with subtle perpendicular arc
        const arc = Math.sin(pIntro * Math.PI) * 18;
        if (r.eyebrow) agAKS.setTarget(clampX(r.eyebrow.x + 10), clampY(r.eyebrow.y - 15 - arc), 0.08, 0.75, 20);
        if (r.title) {
          agSyntax.setTarget(clampX(r.title.x + 15), clampY(r.title.y + 15 - arc), 0.08, 0.75, 20);
          agType.setTarget(clampX(r.title.x + 30), clampY(r.title.y + r.title.height * 0.6 + arc), 0.08, 0.75, 20);
          agKernel.setTarget(clampX(r.title.x + 40 + arc), clampY(r.title.y + 30), 0.08, 0.75, 20);
        }
        if (r.copy) {
          agInspect.setTarget(clampX(r.copy.x + 15), clampY(r.copy.y + 15 - arc), 0.08, 0.75, 20);
          agPixel.setTarget(clampX(r.copy.x + 25), clampY(r.copy.y + r.copy.height * 0.5 + arc), 0.08, 0.75, 20);
          agDesign.setTarget(clampX(r.copy.x + 40 - arc), clampY(r.copy.y + 30), 0.08, 0.75, 20);
        }
        if (r.aside) {
          agTrace.setTarget(clampX(r.aside.x + 15), clampY(r.aside.y + 15 - arc), 0.08, 0.75, 20);
          agGrid.setTarget(clampX(r.aside.x + 35 + arc), clampY(r.aside.y + 30), 0.08, 0.75, 20);
        }
        if (r.atom) {
          agVector.setTarget(clampX(r.atom.cx - 45 - arc), clampY(r.atom.cy - 45), 0.08, 0.75, 18);
          agCore.setTarget(clampX(r.atom.cx + 20), clampY(r.atom.cy + 20 + arc), 0.08, 0.75, 18);
        }
      }

      // -------------------------------------------------------------
      // INTERVAL 3: 650–900ms (Settling into positions & initial frame anchors)
      // -------------------------------------------------------------
      else if (elapsed < 900) {
        const pSettle = (elapsed - 650) / 250;
        const spSettle = smoothstep(pSettle);
        this.ops.guidesAlpha = 0.35 + spSettle * 0.25;

        this.agents.forEach(ag => {
          ag.visible = true;
          ag.opacity = 1;
        });

        // 1. Initial Frame Anchors (Support Cursors establish starting bounding handles)
        if (r.title) {
          const initW = Math.min(65, r.title.width * 0.18) * spSettle;
          const initH = Math.min(40, r.title.height * 0.3) * spSettle;
          this.ops.titleBox = spSettle * 0.15;
          agKernel.clicking = true;
          agKernel.setTarget(clampX(r.title.x + initW), clampY(r.title.y + initH), 0.11, 0.74, 18);
        }
        if (r.copy) {
          const initW = Math.min(55, r.copy.width * 0.15) * spSettle;
          const initH = Math.min(32, r.copy.height * 0.28) * spSettle;
          this.ops.copyBox = spSettle * 0.15;
          agDesign.clicking = true;
          agDesign.setTarget(clampX(r.copy.x + initW), clampY(r.copy.y + initH), 0.11, 0.74, 18);
        }
        if (r.aside) {
          const initW = Math.min(50, r.aside.width * 0.18) * spSettle;
          const initH = Math.min(32, r.aside.height * 0.25) * spSettle;
          this.ops.asideBox = spSettle * 0.15;
          agGrid.clicking = true;
          agGrid.setTarget(clampX(r.aside.x + initW), clampY(r.aside.y + initH), 0.11, 0.74, 18);
        }
        if (r.eyebrow) {
          const initW = Math.min(45, r.eyebrow.width * 0.3) * spSettle;
          this.ops.eyebrowBox = spSettle * 0.2;
        }

        // Cursors settle right at character 0 coordinates with smooth cushioning
        if (r.eyebrow) agAKS.setTarget(clampX(r.eyebrow.x + 2), clampY(r.eyebrow.y + r.eyebrow.height * 0.5), 0.11, 0.74, 18);
        if (r.title) {
          agSyntax.setTarget(clampX(r.title.x + 2), clampY(r.title.y + r.title.height * 0.22), 0.11, 0.74, 18);
          agType.setTarget(clampX(r.title.x + 2), clampY(r.title.y + r.title.height * 0.72), 0.11, 0.74, 18);
        }
        if (r.copy) {
          agInspect.setTarget(clampX(r.copy.x + 2), clampY(r.copy.y + 12), 0.11, 0.74, 18);
          agPixel.setTarget(clampX(r.copy.x + 2), clampY(r.copy.y + r.copy.height * 0.55), 0.11, 0.74, 18);
        }
        if (r.aside) agTrace.setTarget(clampX(r.aside.x + 2), clampY(r.aside.y + 14), 0.11, 0.74, 18);
        if (r.atom) {
          agVector.setTarget(clampX(r.atom.cx - 35), clampY(r.atom.cy - 35), 0.09, 0.76, 16);
          agCore.setTarget(clampX(r.atom.cx), clampY(r.atom.cy), 0.09, 0.76, 16);
        }
      }

      // -------------------------------------------------------------
      // INTERVAL 4: 900–2700ms (Letter-by-Letter Reconstruction, Central Timing Clock)
      // -------------------------------------------------------------
      else if (elapsed < 2700) {
        // Master clock progress strictly normalized across 1800ms
        const p = Math.min((elapsed - 900) / 1800, 1);
        const sp = smoothstep(p); // Smooth organic curve for liquid frames and fluid cursor tracking
        this.ops.guidesAlpha = 0.65;

        // Release initial click states
        agKernel.clicking = false;
        agDesign.clicking = false;
        agGrid.clicking = false;

        // A. Eyebrow Text & Frame Sizing
        if (r.eyebrow && tr.eyebrow && tr.eyebrow.chars.length > 0) {
          const total = tr.eyebrow.chars.length;
          const count = Math.min(total, Math.floor(p * total) + 1);
          const { rect } = tr.eyebrow.setCount(count);
          this.ops.eyebrowBox = 0.2 + sp * 0.8;

          if (rect) {
            agAKS.setTarget(clampX(rect.right + 2), clampY(rect.top + rect.height * 0.5), 0.15, 0.72, 22);
            if (p < 0.98) {
              this.carets.push({ x: rect.right, y: rect.top, h: rect.height, color: '#F26A21' });
            }
          }
        }

        // B. Headline Lines 1 & 2 + Support Frame Adjuster (Kernel)
        if (r.title) {
          // Kernel expands the Title Frame smoothly in sync with typing
          const frameP = 0.15 + sp * 0.85;
          this.ops.titleBox = frameP;
          const curW = r.title.width * frameP;
          const curH = r.title.height * frameP;
          agKernel.setTarget(clampX(r.title.x + curW + 8), clampY(r.title.y + curH + 6), 0.12, 0.74, 20);

          // Line 1: Syntax anticipates & guides "I build"
          if (tr.title1 && tr.title1.chars.length > 0) {
            const total = tr.title1.chars.length;
            const count = Math.min(total, Math.floor(p * total) + 1);
            const { rect } = tr.title1.setCount(count);
            if (rect) {
              agSyntax.setTarget(clampX(rect.right + 2), clampY(rect.top + rect.height * 0.55), 0.15, 0.72, 22);
              if (p < 0.98) {
                this.carets.push({ x: rect.right, y: rect.top, h: rect.height, color: '#242424' });
              }
            }
          }

          // Line 2: Type anticipates & guides "digital things."
          if (tr.title2 && tr.title2.chars.length > 0) {
            const total = tr.title2.chars.length;
            const count = Math.min(total, Math.floor(p * total) + 1);
            const { rect } = tr.title2.setCount(count);
            if (rect) {
              agType.setTarget(clampX(rect.right + 2), clampY(rect.top + rect.height * 0.6), 0.15, 0.72, 22);
              if (p < 0.98) {
                this.carets.push({ x: rect.right, y: rect.top, h: rect.height, color: '#D85816' });
              }
            }
          }
        }

        // C. Description Sentences 1 & 2 + Support Frame Adjuster (Design)
        if (r.copy) {
          // Design expands the Copy Statement Frame smoothly
          const frameP = 0.15 + sp * 0.85;
          this.ops.copyBox = frameP;
          const curW = r.copy.width * frameP;
          const curH = r.copy.height * frameP;
          agDesign.setTarget(clampX(r.copy.x + curW + 8), clampY(r.copy.y + curH + 6), 0.12, 0.74, 20);

          // Sentence 1: Inspect anticipates & guides S1
          if (tr.copy1 && tr.copy1.chars.length > 0) {
            const total = tr.copy1.chars.length;
            const count = Math.min(total, Math.floor(p * total) + 1);
            const { rect } = tr.copy1.setCount(count);
            if (rect) {
              agInspect.setTarget(clampX(rect.right + 2), clampY(rect.top + rect.height * 0.55), 0.15, 0.72, 22);
              if (p < 0.98) {
                this.carets.push({ x: rect.right, y: rect.top, h: rect.height, color: '#F26A21' });
              }
            }
          }

          // Sentence 2: Pixel anticipates & guides S2
          if (tr.copy2 && tr.copy2.chars.length > 0) {
            const total = tr.copy2.chars.length;
            const count = Math.min(total, Math.floor(p * total) + 1);
            const { rect } = tr.copy2.setCount(count);
            if (rect) {
              agPixel.setTarget(clampX(rect.right + 2), clampY(rect.top + rect.height * 0.55), 0.15, 0.72, 22);
              if (p < 0.98) {
                this.carets.push({ x: rect.right, y: rect.top, h: rect.height, color: '#B8450A' });
              }
            }
          }
        }

        // D. Aside Metadata Card + Support Frame Adjuster (Grid)
        if (r.aside) {
          const frameP = 0.15 + sp * 0.85;
          this.ops.asideBox = frameP;
          const curW = r.aside.width * frameP;
          const curH = r.aside.height * frameP;
          agGrid.setTarget(clampX(r.aside.x + curW + 8), clampY(r.aside.y + curH + 6), 0.12, 0.74, 20);

          // Trace anticipates & guides Aside Metadata
          if (tr.aside && tr.aside.chars.length > 0) {
            const total = tr.aside.chars.length;
            const count = Math.min(total, Math.floor(p * total) + 1);
            const { rect } = tr.aside.setCount(count);
            if (rect) {
              agTrace.setTarget(clampX(rect.right + 2), clampY(rect.top + rect.height * 0.6), 0.15, 0.72, 22);
              if (p < 0.98) {
                this.carets.push({ x: rect.right, y: rect.top, h: rect.height, color: '#2E2E2E' });
              }
            }
          }
        }

        // E. 3D Atom Orbital Calipers (Vector) & Nucleus Seating (Core)
        if (r.atom && el.atom) {
          this.ops.atomRings = Math.min(sp * 1.25, 1);
          this.ops.atomCrosshair = Math.min(sp * 1.5, 1);
          this.ops.atomOpacity = Math.min(sp * 1.4, 1);
          el.atom.style.opacity = String(this.ops.atomOpacity);

          const radius = Math.min(r.atom.width, r.atom.height) * 0.4;
          const angle = p * Math.PI * 2.2;
          agVector.setTarget(clampX(r.atom.cx + Math.cos(angle) * radius), clampY(r.atom.cy + Math.sin(angle) * radius), 0.12, 0.74, 20);

          agCore.setTarget(clampX(r.atom.cx), clampY(r.atom.cy), 0.10, 0.76, 16);
          agCore.clicking = p > 0.88 && p < 0.98;
        }

        // Header reveals softly
        if (el.header) el.header.style.opacity = String(Math.min(sp * 1.8, 1));
      }

      // -------------------------------------------------------------
      // INTERVAL 5: 2700–3200ms (Hold Completed Text, Subtle Settle, Zero Bouncing)
      // -------------------------------------------------------------
      else if (elapsed < 3200) {
        // Lock all character counts to 100% visible
        if (tr.eyebrow) tr.eyebrow.setCount(tr.eyebrow.chars.length);
        if (tr.title1) tr.title1.setCount(tr.title1.chars.length);
        if (tr.title2) tr.title2.setCount(tr.title2.chars.length);
        if (tr.copy1) tr.copy1.setCount(tr.copy1.chars.length);
        if (tr.copy2) tr.copy2.setCount(tr.copy2.chars.length);
        if (tr.aside) tr.aside.setCount(tr.aside.chars.length);

        if (el.atom) el.atom.style.opacity = '1';
        if (el.header) el.header.style.opacity = '1';

        this.ops.eyebrowBox = 1;
        this.ops.titleBox = 1;
        this.ops.copyBox = 1;
        this.ops.asideBox = 1;
        this.ops.atomRings = 1;
        this.ops.atomCrosshair = 1;
        this.ops.guidesAlpha = 0.55;

        // Micro-damping: smooth subtle breathing settle, no abrupt bounces
        const pSettle = (elapsed - 2700) / 500;
        const settleOffset = Math.sin(pSettle * Math.PI) * 1.5;

        if (r.eyebrow) agAKS.setTarget(clampX(r.eyebrow.x + r.eyebrow.width + 4), clampY(r.eyebrow.y + r.eyebrow.height * 0.5 + settleOffset), 0.08, 0.78, 10);
        if (r.title) {
          agSyntax.setTarget(clampX(r.title.x + r.title.width * 0.42), clampY(r.title.y + r.title.height * 0.22 - settleOffset), 0.08, 0.78, 10);
          agType.setTarget(clampX(r.title.x + r.title.width - 12), clampY(r.title.y + r.title.height * 0.72 + settleOffset), 0.08, 0.78, 10);
          agKernel.setTarget(clampX(r.title.x + r.title.width + 8), clampY(r.title.y + r.title.height + 6), 0.08, 0.78, 10);
        }
        if (r.copy) {
          agInspect.setTarget(clampX(r.copy.x + r.copy.width * 0.55), clampY(r.copy.y + 12 - settleOffset), 0.08, 0.78, 10);
          agPixel.setTarget(clampX(r.copy.x + r.copy.width - 24), clampY(r.copy.y + r.copy.height * 0.55 + settleOffset), 0.08, 0.78, 10);
          agDesign.setTarget(clampX(r.copy.x + r.copy.width + 8), clampY(r.copy.y + r.copy.height + 6), 0.08, 0.78, 10);
        }
        if (r.aside) {
          agTrace.setTarget(clampX(r.aside.x + r.aside.width - 15), clampY(r.aside.y + r.aside.height * 0.75 + settleOffset), 0.08, 0.78, 10);
          agGrid.setTarget(clampX(r.aside.x + r.aside.width + 8), clampY(r.aside.y + r.aside.height + 6), 0.08, 0.78, 10);
        }
        if (r.atom) {
          agVector.setTarget(clampX(r.atom.cx + 45), clampY(r.atom.cy - 35), 0.08, 0.78, 10);
          agCore.setTarget(clampX(r.atom.cx), clampY(r.atom.cy), 0.08, 0.78, 10);
        }
      }

      // -------------------------------------------------------------
      // INTERVAL 6: 3200–3600ms (Controlled Final Formation Convergence)
      // -------------------------------------------------------------
      else if (elapsed < 3600) {
        const pForm = (elapsed - 3200) / 400;
        this.ops.guidesAlpha = Math.max(0, 0.55 - pForm * 0.4);

        // Bring all 11 cursors into a deliberate, harmonious balanced formation across composition
        if (r.title && r.copy && r.aside) {
          // Top orbit
          agAKS.setTarget(clampX(r.title.x - 28), clampY(r.title.y - 12), 0.10, 0.76, 18);
          agKernel.setTarget(clampX(r.title.x + r.title.width + 18), clampY(r.title.y - 14), 0.10, 0.76, 18);
          agSyntax.setTarget(clampX(r.title.x + r.title.width * 0.35), clampY(r.title.y - 18), 0.10, 0.76, 18);
          agType.setTarget(clampX(r.title.x + r.title.width * 0.75), clampY(r.title.y - 18), 0.10, 0.76, 18);

          // Middle tier
          agVector.setTarget(clampX(W * 0.88), clampY(H * 0.38), 0.10, 0.76, 18);
          agCore.setTarget(clampX(W * 0.78), clampY(H * 0.48), 0.10, 0.76, 18);

          // Bottom tier
          agInspect.setTarget(clampX(r.copy.x - 24), clampY(r.copy.y + r.copy.height * 0.5), 0.10, 0.76, 18);
          agDesign.setTarget(clampX(r.copy.x + r.copy.width * 0.45), clampY(r.copy.y + r.copy.height + 20), 0.10, 0.76, 18);
          agPixel.setTarget(clampX(r.copy.x + r.copy.width + 18), clampY(r.copy.y + r.copy.height * 0.5), 0.10, 0.76, 18);
          agGrid.setTarget(clampX(r.aside.x - 20), clampY(r.aside.y + r.aside.height + 18), 0.10, 0.76, 18);
          agTrace.setTarget(clampX(r.aside.x + r.aside.width + 20), clampY(r.aside.y + r.aside.height + 18), 0.10, 0.76, 18);
        }
      }

      // -------------------------------------------------------------
      // INTERVAL 7: 3600–4100ms (Coordinated Simultaneous Departure Sweep)
      // -------------------------------------------------------------
      else if (elapsed < 4100) {
        const pDepart = (elapsed - 3600) / 500;
        this.ops.guidesAlpha = Math.max(0, 0.15 - pDepart * 0.3);

        // Exactly at 3600ms, all 11 cursors accelerate outwards to screen boundaries with coordinated velocity
        agAKS.setTarget(-160, H * 0.12, 0.07, 0.78, 30);          // Top-left
        agSyntax.setTarget(W * 0.35, -160, 0.07, 0.78, 28);       // Top
        agType.setTarget(W * 0.72, -160, 0.07, 0.78, 30);         // Top-right
        agKernel.setTarget(W + 160, H * 0.15, 0.07, 0.78, 30);    // Right
        agVector.setTarget(W + 180, H * 0.42, 0.07, 0.78, 30);    // Right
        agCore.setTarget(-160, H * 0.52, 0.07, 0.78, 28);          // Left
        agInspect.setTarget(-160, H * 0.85, 0.07, 0.78, 28);       // Bottom-left
        agDesign.setTarget(W * 0.38, H + 160, 0.07, 0.78, 28);     // Bottom
        agPixel.setTarget(W * 0.65, H + 160, 0.07, 0.78, 28);      // Bottom
        agGrid.setTarget(W + 160, H * 0.82, 0.07, 0.78, 30);       // Bottom-right
        agTrace.setTarget(W * 0.88, H + 160, 0.07, 0.78, 28);      // Bottom

        // Trigger last-frame soft overlay crossfade at ~3900ms
        if (pDepart > 0.6) {
          if (this.overlay) this.overlay.classList.add('is-last-frame');
          if (this.canvas) this.canvas.classList.add('is-exiting');
        }
      }

      // -------------------------------------------------------------
      // INTERVAL 8: 4100–4500ms (Clean Dissolve into Live Portfolio)
      // -------------------------------------------------------------
      else {
        // Complete transition handoff cleanly
        this.agents.forEach(ag => { ag.visible = false; });
        if (this.overlay) this.overlay.classList.add('is-last-frame');
        if (this.canvas) this.canvas.classList.add('is-exiting');
      }

      this.agents.forEach(ag => ag.update());
    }

    render() {
      const ctx = this.ctx;
      if (!ctx) return;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.width, this.height);

      const r = this.rects;

      // 1. Subtle Architectural Alignment Rulers
      if (this.ops.guidesAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = this.ops.guidesAlpha;
        ctx.strokeStyle = '#D8D8D1';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 4]);

        if (r.eyebrow) {
          ctx.beginPath();
          ctx.moveTo(0, r.eyebrow.y);
          ctx.lineTo(this.width, r.eyebrow.y);
          ctx.stroke();
        }

        if (r.title) {
          ctx.beginPath();
          ctx.moveTo(r.title.x, 0);
          ctx.lineTo(r.title.x, this.height);
          ctx.stroke();
        }

        ctx.restore();
      }

      // 2. Eyebrow Bounding Box
      if (this.ops.eyebrowBox > 0 && r.eyebrow) {
        this.drawBoundingBox(
          r.eyebrow.x - 6,
          r.eyebrow.y - 4,
          r.eyebrow.width + 12,
          r.eyebrow.height + 8,
          this.ops.eyebrowBox,
          '#F26A21',
          'STATUS · READY'
        );
      }

      // 3. Hero Title Bounding Box & Dimensions (Adjusted by Kernel)
      if (this.ops.titleBox > 0 && r.title) {
        const curW = Math.round(r.title.width * this.ops.titleBox);
        const curH = Math.round(r.title.height * this.ops.titleBox);
        this.drawBoundingBox(
          r.title.x - 8,
          r.title.y - 6,
          r.title.width + 16,
          r.title.height + 12,
          this.ops.titleBox,
          '#171717',
          `${curW} × ${curH}px`
        );
      }

      // 4. Atom Orbits Alignment Calipers & Crosshairs (Calibrated by Vector & Core)
      if (this.ops.atomRings > 0 && r.atom) {
        this.drawAtomGuides(
          r.atom.cx,
          r.atom.cy,
          Math.min(r.atom.width, r.atom.height) * 0.42,
          this.ops.atomRings,
          this.ops.atomCrosshair,
          '#F26A21'
        );
      }

      // 5. Description (.hero-copy) Bounding Box & Dimensions (Adjusted by Design)
      if (this.ops.copyBox > 0 && r.copy) {
        const curW = Math.round(r.copy.width * this.ops.copyBox);
        const curH = Math.round(r.copy.height * this.ops.copyBox);
        this.drawBoundingBox(
          r.copy.x - 8,
          r.copy.y - 6,
          r.copy.width + 16,
          r.copy.height + 12,
          this.ops.copyBox,
          '#242424',
          `STATEMENT · ${curW} × ${curH}px`
        );
      }

      // 6. Aside Card (.hero-aside) Bounding Box & Dimensions (Adjusted by Grid)
      if (this.ops.asideBox > 0 && r.aside) {
        const curW = Math.round(r.aside.width * this.ops.asideBox);
        this.drawBoundingBox(
          r.aside.x - 8,
          r.aside.y - 6,
          r.aside.width + 16,
          r.aside.height + 12,
          this.ops.asideBox,
          '#F26A21',
          `GATEWAY · ${curW}px`
        );
      }

      // 7. Active Typing Carets (Letter-by-Letter Real Blinking Carets)
      this.carets.forEach((c) => {
        this.drawCaret(c.x, c.y, c.h, c.color);
      });

      // 8. Render All 11 Multiplayer Cursors
      this.agents.forEach(ag => ag.render(ctx));

      ctx.restore();
    }

    drawCaret(x, y, height, color) {
      const now = performance.now();
      // Silky sinusoidal pulse between 0.35 and 1.0 (continuous harmonic wave, zero harsh strobe)
      const breath = 0.35 + 0.65 * Math.pow(Math.sin(now * 0.0075), 2);
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = breath;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.25;
      ctx.lineCap = 'round';
      ctx.shadowColor = color;
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.moveTo(x + 1, y + 2);
      ctx.lineTo(x + 1, y + height - 2);
      ctx.stroke();
      ctx.restore();
    }

    drawBoundingBox(x, y, w, h, progress, color, label) {
      if (progress <= 0) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 4]);

      const curW = w * progress;
      const curH = h * progress;

      ctx.strokeRect(x, y, curW, curH);

      if (progress > 0.22) {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = color;
        ctx.setLineDash([]);
        ctx.lineWidth = 1.25;

        const s = 6;
        const hs = s / 2;
        const drawHandle = (hx, hy) => {
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(hx - hs, hy - hs, s, s, 1.5);
          } else {
            ctx.rect(hx - hs, hy - hs, s, s);
          }
          ctx.fill();
          ctx.stroke();
        };

        // Four corner anchor handles
        drawHandle(x, y);
        drawHandle(x + curW, y);
        drawHandle(x, y + curH);
        drawHandle(x + curW, y + curH);
      }

      // Dynamic Dimension Pill Badge with crisp typography
      if (label && progress > 0.28) {
        ctx.font = '600 9.5px "DM Mono", monospace';
        const tw = ctx.measureText(label).width;
        const pw = Math.round(tw + 14);
        const ph = 18;
        const bx = Math.max(x, x + curW - pw);
        const by = y + curH + 4;

        ctx.fillStyle = color;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(bx, by, pw, ph, 3);
        } else {
          ctx.rect(bx, by, pw, ph);
        }
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + pw / 2, by + ph / 2);
      }

      ctx.restore();
    }

    drawAtomGuides(cx, cy, radius, ringsProgress, crosshairProgress, color) {
      const ctx = this.ctx;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);

      // Orbital Caliper Outer Ring
      if (ringsProgress > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius * ringsProgress, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Inclined Caliper Ellipse
      if (ringsProgress > 0.3) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(35 * Math.PI / 180);
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * ringsProgress, radius * 0.45 * ringsProgress, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Alignment Crosshairs & Nucleus Target
      if (crosshairProgress > 0) {
        ctx.setLineDash([2, 3]);
        const chLen = radius * 1.15 * crosshairProgress;

        ctx.beginPath();
        ctx.moveTo(cx - chLen, cy);
        ctx.lineTo(cx + chLen, cy);
        ctx.moveTo(cx, cy - chLen);
        ctx.lineTo(cx, cy + chLen);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(cx, cy, 6 * crosshairProgress, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();

        // Target Dimension Badge
        ctx.font = '600 9px "DM Mono", monospace';
        const badge = 'QUANTUM CORE · 3D';
        const tw = ctx.measureText(badge).width;
        ctx.fillStyle = '#171717';
        ctx.fillRect(cx - tw / 2 - 4, cy + radius * 0.5, tw + 8, 15);
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badge, cx, cy + radius * 0.5 + 7.5);
      }

      ctx.restore();
    }

    finish() {
      if (this.isFinished) return;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }

      this.isFinished = true;

      // Ensure last-frame overlay is established for butter-smooth transition
      if (this.overlay) {
        this.overlay.classList.add('is-last-frame');
      }

      // Restore clean original HTML across all elements under the soft veil
      document.body.classList.remove('swarm-typing-active');
      if (this.trackers) {
        if (this.trackers.eyebrow) this.trackers.eyebrow.restore();
        if (this.trackers.title1) this.trackers.title1.restore();
        if (this.trackers.copy1) this.trackers.copy1.restore();
        if (this.trackers.aside) this.trackers.aside.restore();
      }

      // Establish clean permanent styles for all hero elements under the soft veil
      const hero = document.querySelector('.hero');
      if (hero) {
        const els = hero.querySelectorAll('.eyebrow, .hero-title, .hero-bottom, .hero-copy, .hero-aside, .hero-art');
        els.forEach((el) => {
          el.style.opacity = '1';
          el.style.clipPath = '';
          el.style.transform = '';
          el.style.transition = '';
        });
      }
      const siteHeader = document.querySelector('.site-header');
      if (siteHeader) {
        siteHeader.style.opacity = '1';
        siteHeader.style.transition = '';
      }

      // Smoothly dissolve the last-frame overlay out into the live interactive website
      setTimeout(() => {
        if (this.overlay) {
          this.overlay.classList.remove('is-last-frame');
          this.overlay.classList.add('is-dissolving');
        }

        setTimeout(() => {
          if (this.overlay && this.overlay.parentNode) {
            this.overlay.parentNode.removeChild(this.overlay);
            this.overlay = null;
          }
          if (this.canvas && this.canvas.parentNode) {
            this.canvas.parentNode.removeChild(this.canvas);
            this.canvas = null;
          }

          document.body.style.overflow = '';

          if (typeof this.onCompleteCallback === 'function') {
            this.onCompleteCallback();
          }
        }, 550);
      }, 120);
    }
  }

  const heroSwarm = new HeroSwarmController();
  window.HeroSwarm = heroSwarm;

})();

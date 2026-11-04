/**
 * ============================================================================
 * HERO SWARM CINEMATIC RECONSTRUCTION ENGINE
 * Autonomous multiplayer-style cursor swarm simulating collaborative design-tool
 * reconstruction of the hero section on initial page entrance.
 *
 * Attribution:
 * Concept inspired by Joel Califa's Swarm & Dhvanil Patel's Swarm Cursors.
 * Clean-room implementation in Vanilla JavaScript & HTML5 Canvas. Zero external dependencies.
 *
 * Collaborative Mechanics:
 * - 11 Active Multiplayer Collaborators covering all hero components
 * - Synchronous frame drag & clip-path text reveals (zero break / zero disconnect)
 * - Real character-by-character carets tracking frame expansion
 * - 3D atom orbital calipers, crosshairs, and nucleus placement
 * - Dimension pill badges & dynamic guidelines
 * - Last-frame cinematic translucent overlay cross-fade for butter-smooth handoff
 * - Palette: Warm Paper #F5F4EF · Charcoal #171717 / #242424 · Burnt Orange #F26A21
 * ============================================================================
 */

(function () {
  'use strict';

  // --- 1. Vector Physics Helper ---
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

  // --- 2. Swarm Agent Representation ---
  class SwarmAgent {
    constructor(name, color, startPos) {
      this.name = name;
      this.color = color;
      this.pos = startPos.copy();
      this.target = startPos.copy();
      this.scale = 1;
      this.clicking = false;
      this.maxSpeed = 18;
      this.ease = 0.095;
      this.visible = true;
    }

    setTarget(x, y, maxSpeed = 18, ease = 0.095) {
      this.target.set(x, y);
      this.maxSpeed = maxSpeed;
      this.ease = ease;
    }

    update() {
      const dx = this.target.x - this.pos.x;
      const dy = this.target.y - this.pos.y;
      this.pos.x += dx * this.ease;
      this.pos.y += dy * this.ease;
    }

    render(ctx) {
      if (!this.visible) return;

      const x = Math.round(this.pos.x);
      const y = Math.round(this.pos.y);

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(this.scale, this.scale);

      // Soft natural elevation shadow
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
      this.duration = 4200; // tuned duration for full 11-cursor orchestration (ms)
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
        copy: null,
        aside: null,
        atom: null,
        header: null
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

      // 3. Prepare hero elements: visible in styling, clipped to 0 width initially
      const el = this.elements;
      if (el.bottom) {
        el.bottom.style.opacity = '1';
        el.bottom.style.transform = 'none';
        el.bottom.style.transition = 'none';
      }
      if (el.eyebrow) {
        el.eyebrow.style.opacity = '1';
        el.eyebrow.style.clipPath = 'inset(0 100% 0 0)';
      }
      if (el.title) {
        el.title.style.opacity = '1';
        el.title.style.clipPath = 'inset(0 100% 0 0)';
      }
      if (el.copy) {
        el.copy.style.opacity = '1';
        el.copy.style.clipPath = 'inset(0 100% 0 0)';
      }
      if (el.aside) {
        el.aside.style.opacity = '1';
        el.aside.style.clipPath = 'inset(0 100% 0 0)';
      }
      if (el.atom) {
        el.atom.style.opacity = '0';
        el.atom.style.transition = 'opacity 0.4s ease, transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
      }
      if (el.header) {
        el.header.style.opacity = '0';
        el.header.style.transition = 'opacity 0.4s ease';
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
     * 11 Active Multiplayer Collaborators covering every task
     */
    initAgents() {
      const W = this.width;
      const H = this.height;

      this.agents = [
        new SwarmAgent('AKS', '#F26A21', new Vec2(-80, H * 0.25)),       // 1. Lead Architect (Burnt Orange)
        new SwarmAgent('Kernel', '#171717', new Vec2(W + 80, H * 0.15)),  // 2. Systems (Charcoal)
        new SwarmAgent('Syntax', '#242424', new Vec2(W * 0.3, -80)),      // 3. Code & Line 1 (Dark Charcoal)
        new SwarmAgent('Type', '#D85816', new Vec2(-90, H * 0.45)),       // 4. Typography & Line 2 (Rust Orange)
        new SwarmAgent('Vector', '#E45B14', new Vec2(W + 90, H * 0.65)),  // 5. Geometry & Atom Orbit (Deep Orange)
        new SwarmAgent('Core', '#1A1A1A', new Vec2(-90, H * 0.75)),       // 6. Quantum Nucleus (Pitch Charcoal)
        new SwarmAgent('Motion', '#2E2E2E', new Vec2(W * 0.85, -80)),     // 7. Dynamics & Orbit 2 (Charcoal)
        new SwarmAgent('Design', '#333333', new Vec2(W * 0.55, H + 80)),  // 8. Description Frame (Medium Charcoal)
        new SwarmAgent('Inspect', '#F26A21', new Vec2(-80, H * 0.85)),    // 9. Description Typing (Orange)
        new SwarmAgent('Grid', '#202020', new Vec2(W + 90, H * 0.85)),    // 10. Aside Card Frame (Deep Charcoal)
        new SwarmAgent('Pixel', '#B8450A', new Vec2(W * 0.75, H + 80))    // 11. Aside Typing & CTA (Warm Amber)
      ];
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
      const isCoarse = window.matchMedia('(pointer: coarse)').matches;

      if (prefersReduced || isCoarse) {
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

      this.carets = []; // Reset active typing carets for this frame
      this.updateChoreography(elapsed);
      this.render();

      if (progress < 1) {
        this.rafId = requestAnimationFrame(this.loop);
      } else {
        this.finish();
      }
    }

    updateChoreography(elapsed) {
      const W = this.width;
      const H = this.height;
      const r = this.rects;
      const el = this.elements;

      const ag0 = this.agents[0];  // AKS
      const ag1 = this.agents[1];  // Kernel
      const ag2 = this.agents[2];  // Syntax
      const ag3 = this.agents[3];  // Type
      const ag4 = this.agents[4];  // Vector
      const ag5 = this.agents[5];  // Core
      const ag6 = this.agents[6];  // Motion
      const ag7 = this.agents[7];  // Design
      const ag8 = this.agents[8];  // Inspect
      const ag9 = this.agents[9];  // Grid
      const ag10 = this.agents[10]; // Pixel

      // --- PHASE 1: Entry & Flocking (0 - 450ms) ---
      if (elapsed < 450) {
        const p = elapsed / 450;
        this.ops.guidesAlpha = p * 0.45;

        ag0.setTarget(W * 0.22, H * 0.26, 18, 0.09);
        ag1.setTarget(W * 0.45, H * 0.32, 18, 0.09);
        ag2.setTarget(W * 0.35, H * 0.42, 18, 0.09);
        ag3.setTarget(W * 0.28, H * 0.52, 18, 0.09);
        ag4.setTarget(W * 0.72, H * 0.38, 18, 0.09);
        ag5.setTarget(W * 0.68, H * 0.55, 18, 0.09);
        ag6.setTarget(W * 0.82, H * 0.45, 18, 0.09);
        ag7.setTarget(W * 0.25, H * 0.72, 18, 0.09);
        ag8.setTarget(W * 0.38, H * 0.76, 18, 0.09);
        ag9.setTarget(W * 0.72, H * 0.75, 18, 0.09);
        ag10.setTarget(W * 0.82, H * 0.82, 18, 0.09);
      }

      // --- PHASE 2: Eyebrow & Headline Synchronous Frame + Text Reveal (450 - 1700ms) ---
      else if (elapsed < 1700) {
        // 1. Eyebrow Frame & Typing (450 - 1100ms)
        if (r.eyebrow && el.eyebrow) {
          const ebP = Math.min(Math.max((elapsed - 450) / 650, 0), 1);
          this.ops.eyebrowBox = ebP;
          el.eyebrow.style.clipPath = `inset(0 ${Math.max(0, (1 - ebP) * 100)}% 0 0)`;

          const ebRight = r.eyebrow.x + r.eyebrow.width * ebP;
          ag0.setTarget(ebRight + 3, r.eyebrow.y + r.eyebrow.height * 0.5, 16, 0.15);
          if (ebP > 0 && ebP < 1) {
            this.carets.push({ x: ebRight, y: r.eyebrow.y, h: r.eyebrow.height, color: '#F26A21' });
          }
        }

        // 2. Headline Frame Drag (650 - 1450ms)
        if (r.title && el.title) {
          const titleP = Math.min(Math.max((elapsed - 650) / 800, 0), 1);
          this.ops.titleBox = titleP;
          el.title.style.clipPath = `inset(0 ${Math.max(0, (1 - titleP) * 100)}% 0 0)`;

          const tX = r.title.x;
          const tY = r.title.y;
          const tW = r.title.width;
          const tH = r.title.height;
          const leadRight = tX + tW * titleP;

          // Kernel drags bottom-right corner handle of title frame
          ag1.setTarget(leadRight, tY + tH * titleP, 16, 0.12);

          // Syntax types Line 1
          ag2.setTarget(leadRight, tY + tH * 0.3, 18, 0.15);
          // Type types Line 2 ("digital things.")
          ag3.setTarget(leadRight, tY + tH * 0.75, 18, 0.15);

          if (titleP > 0 && titleP < 1) {
            this.carets.push({ x: leadRight, y: tY + tH * 0.15, h: tH * 0.35, color: '#F26A21' });
            this.carets.push({ x: leadRight, y: tY + tH * 0.55, h: tH * 0.4, color: '#171717' });
          }
        }

        // Pre-position Atom team
        if (r.atom) {
          ag4.setTarget(r.atom.cx - 50, r.atom.cy - 50, 12, 0.08);
          ag5.setTarget(r.atom.cx, r.atom.cy, 12, 0.08);
          ag6.setTarget(r.atom.cx + 50, r.atom.cy + 50, 12, 0.08);
        }
      }

      // --- PHASE 3: Description, Aside Card & 3D Atom Synchronous Construction (1700 - 3100ms) ---
      else if (elapsed < 3100) {
        // Lock Eyebrow & Title to 100% complete
        if (el.eyebrow) el.eyebrow.style.clipPath = '';
        if (el.title) el.title.style.clipPath = '';
        this.ops.eyebrowBox = 1;
        this.ops.titleBox = 1;

        const p = (elapsed - 1700) / 1400;

        // 1. Description (.hero-copy) Synchronous Frame & Text Reveal (1700 - 2700ms)
        if (r.copy && el.copy) {
          const copyP = Math.min(Math.max((elapsed - 1700) / 1000, 0), 1);
          this.ops.copyBox = copyP;
          el.copy.style.clipPath = `inset(0 ${Math.max(0, (1 - copyP) * 100)}% 0 0)`;

          const copyRight = r.copy.x + r.copy.width * copyP;
          const copyBottom = r.copy.y + r.copy.height;

          // Design drags frame corner
          ag7.setTarget(copyRight, copyBottom, 16, 0.12);
          // Inspect leads the typing reveal edge with caret
          ag8.setTarget(copyRight, r.copy.y + r.copy.height * 0.5, 18, 0.15);

          if (copyP > 0 && copyP < 1) {
            this.carets.push({ x: copyRight, y: r.copy.y, h: r.copy.height, color: '#F26A21' });
          }
        }

        // 2. Aside Card (.hero-aside) Synchronous Frame & Detail Reveal (1900 - 2900ms)
        if (r.aside && el.aside) {
          const asideP = Math.min(Math.max((elapsed - 1900) / 1000, 0), 1);
          this.ops.asideBox = asideP;
          el.aside.style.clipPath = `inset(0 ${Math.max(0, (1 - asideP) * 100)}% 0 0)`;

          const asideRight = r.aside.x + r.aside.width * asideP;
          const asideBottom = r.aside.y + r.aside.height;

          // Grid drags frame corner
          ag9.setTarget(asideRight, asideBottom, 16, 0.12);
          // Pixel leads detail typing & clicks CTA link
          ag10.setTarget(asideRight, r.aside.y + r.aside.height * 0.65, 18, 0.15);
          ag10.clicking = asideP > 0.8 && asideP < 0.95;

          if (asideP > 0 && asideP < 1) {
            this.carets.push({ x: asideRight, y: r.aside.y, h: r.aside.height, color: '#171717' });
          }
        }

        // 3. Atom Precision Construction: Vector, Core & Motion (1700 - 2900ms)
        if (r.atom && el.atom) {
          this.ops.atomRings = Math.min(p * 1.3, 1);
          this.ops.atomCrosshair = Math.min(p * 1.6, 1);
          this.ops.atomOpacity = Math.min(p * 1.5, 1);
          el.atom.style.opacity = String(this.ops.atomOpacity);

          const radius = Math.min(r.atom.width, r.atom.height) * 0.38;
          const angle1 = p * Math.PI * 2;
          const angle2 = -p * Math.PI * 2;

          // Vector orbits outer ring
          ag4.setTarget(r.atom.cx + Math.cos(angle1) * radius, r.atom.cy + Math.sin(angle1) * radius, 16, 0.15);
          // Motion orbits inner inclined ring
          ag6.setTarget(r.atom.cx + Math.cos(angle2) * (radius * 0.6), r.atom.cy + Math.sin(angle2) * (radius * 0.6), 16, 0.15);
          // Core seats nucleus with precision click
          ag5.setTarget(r.atom.cx, r.atom.cy, 12, 0.1);
          ag5.clicking = p > 0.35 && p < 0.75;
        }

        // Header reveals smoothly
        if (el.header) el.header.style.opacity = '1';
      }

      // --- PHASE 4: Exit & Last-Frame Overlay Transition (3100 - 4200ms) ---
      else {
        // Normalize all elements to 100% visible
        if (el.eyebrow) el.eyebrow.style.clipPath = '';
        if (el.title) el.title.style.clipPath = '';
        if (el.copy) el.copy.style.clipPath = '';
        if (el.aside) el.aside.style.clipPath = '';
        if (el.atom) el.atom.style.opacity = '1';

        this.ops.eyebrowBox = 1;
        this.ops.titleBox = 1;
        this.ops.copyBox = 1;
        this.ops.asideBox = 1;

        const p = Math.min((elapsed - 3100) / 1100, 1);
        this.ops.guidesAlpha = Math.max(0, 1 - p * 2.5);

        // All 11 cursors accelerate outwards to screen boundaries in a coordinated sweep
        ag0.setTarget(-160, H * 0.15, 26, 0.09); // Top-left
        ag1.setTarget(W + 160, -80, 28, 0.09);   // Top-right
        ag2.setTarget(W * 0.35, -160, 24, 0.09); // Top
        ag3.setTarget(-160, H * 0.45, 26, 0.09); // Left
        ag4.setTarget(W + 180, H * 0.45, 26, 0.09); // Right
        ag5.setTarget(-160, H * 0.8, 26, 0.09);  // Bottom-left
        ag6.setTarget(W * 0.85, -160, 26, 0.09); // Top-right
        ag7.setTarget(W * 0.4, H + 160, 24, 0.09); // Bottom
        ag8.setTarget(-160, H * 0.9, 26, 0.09);  // Bottom-left
        ag9.setTarget(W + 160, H * 0.85, 26, 0.09); // Bottom-right
        ag10.setTarget(W * 0.85, H + 160, 24, 0.09); // Bottom

        // Activate last-frame overlay at 3450ms (~35% of exit) to seamlessly bridge handoff
        if (p > 0.35) {
          if (this.overlay) this.overlay.classList.add('is-last-frame');
          if (this.canvas) this.canvas.classList.add('is-exiting');
        }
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

      // 1. Subtle Alignment Rulers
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

      // 3. Hero Title Bounding Box & Dimensions
      if (this.ops.titleBox > 0 && r.title) {
        this.drawBoundingBox(
          r.title.x - 8,
          r.title.y - 6,
          r.title.width + 16,
          r.title.height + 12,
          this.ops.titleBox,
          '#171717',
          `${Math.round(r.title.width)} × ${Math.round(r.title.height)}`
        );
      }

      // 4. Atom Orbits Alignment Calipers & Crosshairs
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

      // 5. Description (.hero-copy) Bounding Box & Dimensions
      if (this.ops.copyBox > 0 && r.copy) {
        this.drawBoundingBox(
          r.copy.x - 8,
          r.copy.y - 6,
          r.copy.width + 16,
          r.copy.height + 12,
          this.ops.copyBox,
          '#242424',
          `STATEMENT · ${Math.round(r.copy.width)}px`
        );
      }

      // 6. Aside Card (.hero-aside) Bounding Box & Dimensions
      if (this.ops.asideBox > 0 && r.aside) {
        this.drawBoundingBox(
          r.aside.x - 8,
          r.aside.y - 6,
          r.aside.width + 16,
          r.aside.height + 12,
          this.ops.asideBox,
          '#F26A21',
          'GATEWAY · SELECTED WORK'
        );
      }

      // 7. Active Typing Carets
      this.carets.forEach((c) => {
        this.drawCaret(c.x, c.y, c.h, c.color);
      });

      // 8. Render All 11 Multiplayer Cursors
      this.agents.forEach(ag => ag.render(ctx));

      ctx.restore();
    }

    drawCaret(x, y, height, color) {
      if (Math.floor(performance.now() / 240) % 2 === 0) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.25;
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

      if (progress > 0.45) {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([]);
        const handles = [
          [x, y],
          [x + curW, y],
          [x, y + curH],
          [x + curW, y + curH]
        ];
        handles.forEach(([hx, hy]) => {
          ctx.fillRect(hx - 3, hy - 3, 6, 6);
          ctx.strokeRect(hx - 3, hy - 3, 6, 6);
        });
      }

      if (progress > 0.65 && label) {
        ctx.setLineDash([]);
        ctx.font = '600 9px "DM Mono", monospace';
        const tw = ctx.measureText(label).width;
        const pw = tw + 10;
        const ph = 16;
        const px = x + curW / 2 - pw / 2;
        const py = y - ph - 4;

        ctx.fillStyle = color;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(px, py, pw, ph, 3);
        } else {
          ctx.rect(px, py, pw, ph);
        }
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, px + pw / 2, py + ph / 2);
      }

      ctx.restore();
    }

    drawAtomGuides(cx, cy, radius, progressRings, progressCrosshair, color) {
      const ctx = this.ctx;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 4]);

      ctx.beginPath();
      ctx.arc(cx, cy, radius * progressRings, 0, Math.PI * 2);
      ctx.stroke();

      if (progressRings > 0.4) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.48 * progressRings, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (progressCrosshair > 0) {
        ctx.setLineDash([]);
        const crossLen = 18 * progressCrosshair;
        ctx.beginPath();
        ctx.moveTo(cx - crossLen, cy);
        ctx.lineTo(cx + crossLen, cy);
        ctx.moveTo(cx, cy - crossLen);
        ctx.lineTo(cx, cy + crossLen);
        ctx.stroke();

        ctx.font = '600 9px "DM Mono", monospace';
        const coord = `ATOM · R:${Math.round(radius)}px`;
        const tw = ctx.measureText(coord).width;
        const pw = tw + 8;
        const ph = 15;
        const px = cx + 8;
        const py = cy - 20;

        ctx.fillStyle = color;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(px, py, pw, ph, 3);
        } else {
          ctx.rect(px, py, pw, ph);
        }
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(coord, px + pw / 2, py + ph / 2);
      }

      ctx.restore();
    }

    finish() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }

      this.isFinished = true;

      // Ensure last-frame overlay is established for a butter-smooth transition
      if (this.overlay) {
        this.overlay.classList.add('is-last-frame');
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

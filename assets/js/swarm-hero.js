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
 * - Real character-by-character letter typing with dedicated sentence typists
 * - Active frame adjust cursors creating frames and dynamically resizing them to wrap typing text
 * - All cursors and adjusters finish their work at the exact same synchronized moment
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
        bottom: null,
        copy: null,
        aside: null,
        atom: null,
        header: null
      };

      // Sentence Typist Trackers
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

      // 3. Prepare character wrapping for letter-by-letter display
      this.setupTypingTrackers();

      // 4. Prepare hero element container visibility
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
    }

    setupTypingTrackers() {
      const el = this.elements;

      const wrapCharsInTextNode = (textNode, segName, charList) => {
        const text = textNode.nodeValue;
        if (!text || text.length === 0) return;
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

      const createTracker = (targetEl, origHTML, chars) => ({
        el: targetEl,
        originalHTML: origHTML,
        chars,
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
            return chars[c - 1];
          }
          return chars[0] || null;
        },
        restore() {
          if (targetEl && origHTML) targetEl.innerHTML = origHTML;
        }
      });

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
     * 11 Active Multiplayer Collaborators covering every task
     */
    initAgents() {
      const W = this.width;
      const H = this.height;

      this.agents = [
        new SwarmAgent('AKS', '#F26A21', new Vec2(-80, H * 0.25)),       // 1. Lead Architect: Eyebrow Frame & Typist (Burnt Orange)
        new SwarmAgent('Kernel', '#171717', new Vec2(W + 80, H * 0.15)),  // 2. Systems: Title Frame Adjuster (Pitch Charcoal)
        new SwarmAgent('Syntax', '#242424', new Vec2(W * 0.3, -80)),      // 3. Code: Title Line 1 Typist (Dark Charcoal)
        new SwarmAgent('Type', '#D85816', new Vec2(-90, H * 0.45)),       // 4. Typography: Title Line 2 Typist (Rust Orange)
        new SwarmAgent('Design', '#333333', new Vec2(W * 0.55, H + 80)),  // 5. Layout: Copy Frame Adjuster (Medium Charcoal)
        new SwarmAgent('Inspect', '#F26A21', new Vec2(-80, H * 0.85)),    // 6. Writing: Copy Sentence 1 Typist (Burnt Orange)
        new SwarmAgent('Pixel', '#B8450A', new Vec2(W * 0.75, H + 80)),   // 7. Details: Copy Sentence 2 Typist (Warm Amber)
        new SwarmAgent('Grid', '#202020', new Vec2(W + 90, H * 0.85)),    // 8. Alignment: Aside Frame Adjuster (Deep Charcoal)
        new SwarmAgent('Trace', '#2E2E2E', new Vec2(W * 0.85, -80)),     // 9. Metadata: Aside Content Typist (Charcoal)
        new SwarmAgent('Vector', '#E45B14', new Vec2(W + 90, H * 0.65)),  // 10. Geometry: Atom Orbit Calipers (Deep Orange)
        new SwarmAgent('Core', '#1A1A1A', new Vec2(-90, H * 0.75))        // 11. Quantum: Atom Nucleus Placement (Pitch Charcoal)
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
      const tr = this.trackers;

      const ag0 = this.agents[0];  // AKS: Eyebrow Adjuster & Typist
      const ag1 = this.agents[1];  // Kernel: Title Frame Adjuster
      const ag2 = this.agents[2];  // Syntax: Title Line 1 Typist
      const ag3 = this.agents[3];  // Type: Title Line 2 Typist
      const ag4 = this.agents[4];  // Design: Copy Frame Adjuster
      const ag5 = this.agents[5];  // Inspect: Copy Sentence 1 Typist
      const ag6 = this.agents[6];  // Pixel: Copy Sentence 2 Typist
      const ag7 = this.agents[7];  // Grid: Aside Frame Adjuster
      const ag8 = this.agents[8];  // Trace: Aside Metadata Typist
      const ag9 = this.agents[9];  // Vector: Atom Caliper
      const ag10 = this.agents[10]; // Core: Atom Nucleus

      // --- PHASE 1: Entry & Initial Flocking (0 - 380ms) ---
      if (elapsed < 380) {
        const p = elapsed / 380;
        this.ops.guidesAlpha = p * 0.45;

        // Position adjusters near their initial frame starting corners
        if (r.eyebrow) ag0.setTarget(r.eyebrow.x, r.eyebrow.y, 20, 0.1);
        if (r.title) ag1.setTarget(r.title.x, r.title.y, 20, 0.1);
        if (r.title) ag2.setTarget(r.title.x + 20, r.title.y + 15, 20, 0.1);
        if (r.title) ag3.setTarget(r.title.x + 20, r.title.y + r.title.height * 0.6, 20, 0.1);
        if (r.copy) ag4.setTarget(r.copy.x, r.copy.y, 20, 0.1);
        if (r.copy) ag5.setTarget(r.copy.x + 10, r.copy.y + 10, 20, 0.1);
        if (r.copy) ag6.setTarget(r.copy.x + 10, r.copy.y + r.copy.height * 0.5, 20, 0.1);
        if (r.aside) ag7.setTarget(r.aside.x, r.aside.y, 20, 0.1);
        if (r.aside) ag8.setTarget(r.aside.x + 10, r.aside.y + 10, 20, 0.1);
        if (r.atom) ag9.setTarget(r.atom.cx - 60, r.atom.cy - 60, 18, 0.1);
        if (r.atom) ag10.setTarget(r.atom.cx, r.atom.cy, 18, 0.1);
      }

      // --- PHASE 2: Adjust Cursors Create Initial Frames (380 - 750ms) ---
      else if (elapsed < 750) {
        const pCreate = (elapsed - 380) / 370;
        this.ops.guidesAlpha = 0.45 + pCreate * 0.2;

        // 1. Eyebrow initial frame
        if (r.eyebrow) {
          const initW = Math.min(50, r.eyebrow.width * 0.35) * pCreate;
          const initH = r.eyebrow.height * pCreate;
          this.ops.eyebrowBox = pCreate * 0.25;
          ag0.clicking = true;
          ag0.setTarget(r.eyebrow.x + initW, r.eyebrow.y + initH, 18, 0.15);
        }

        // 2. Title initial frame
        if (r.title) {
          const initW = Math.min(70, r.title.width * 0.2) * pCreate;
          const initH = Math.min(45, r.title.height * 0.35) * pCreate;
          this.ops.titleBox = pCreate * 0.2;
          ag1.clicking = true;
          ag1.setTarget(r.title.x + initW, r.title.y + initH, 18, 0.15);

          // Typists arrive at the very first character
          ag2.setTarget(r.title.x + 4, r.title.y + r.title.height * 0.25, 18, 0.15);
          ag3.setTarget(r.title.x + 4, r.title.y + r.title.height * 0.72, 18, 0.15);
        }

        // 3. Copy initial frame
        if (r.copy) {
          const initW = Math.min(60, r.copy.width * 0.18) * pCreate;
          const initH = Math.min(35, r.copy.height * 0.3) * pCreate;
          this.ops.copyBox = pCreate * 0.18;
          ag4.clicking = true;
          ag4.setTarget(r.copy.x + initW, r.copy.y + initH, 18, 0.15);

          // Typists arrive at starting positions
          ag5.setTarget(r.copy.x + 4, r.copy.y + 12, 18, 0.15);
          ag6.setTarget(r.copy.x + 4, r.copy.y + r.copy.height * 0.55, 18, 0.15);
        }

        // 4. Aside initial frame
        if (r.aside) {
          const initW = Math.min(50, r.aside.width * 0.2) * pCreate;
          const initH = Math.min(35, r.aside.height * 0.25) * pCreate;
          this.ops.asideBox = pCreate * 0.2;
          ag7.clicking = true;
          ag7.setTarget(r.aside.x + initW, r.aside.y + initH, 18, 0.15);
          ag8.setTarget(r.aside.x + 4, r.aside.y + 14, 18, 0.15);
        }

        // Atom prep
        if (r.atom) {
          ag9.setTarget(r.atom.cx - 40, r.atom.cy - 40, 16, 0.1);
          ag10.setTarget(r.atom.cx, r.atom.cy, 14, 0.1);
        }
      }

      // --- PHASE 3: Synchronized Letter-by-Letter Typing + Dynamic Frame Adjustment (750 - 3200ms) ---
      else if (elapsed < 3200) {
        // Universal typing progress (0.0 -> 1.0)
        const p = Math.min((elapsed - 750) / 2450, 1);
        this.ops.guidesAlpha = 0.65;

        // Release initial click states
        ag0.clicking = false;
        ag1.clicking = false;
        ag4.clicking = false;
        ag7.clicking = false;

        // -------------------------------------------------------------
        // 1. Eyebrow: AKS Types Status Letter-by-Letter & Adjusts Frame
        // -------------------------------------------------------------
        if (r.eyebrow && tr.eyebrow && tr.eyebrow.chars.length > 0) {
          const total = tr.eyebrow.chars.length;
          const count = Math.min(total, Math.floor(p * total) + 1);
          const currentSpan = tr.eyebrow.setCount(count);

          // Frame adjusts to enclose the typed text
          const frameP = 0.25 + p * 0.75;
          this.ops.eyebrowBox = frameP;

          if (currentSpan) {
            const rect = currentSpan.getBoundingClientRect();
            const caretX = Math.round(rect.right);
            const caretY = Math.round(rect.top);
            const caretH = Math.round(rect.height);

            // AKS leads letter typing
            ag0.setTarget(caretX + 2, caretY + caretH * 0.5, 20, 0.2);
            if (p < 0.98) {
              this.carets.push({ x: caretX, y: caretY, h: caretH, color: '#F26A21' });
            }
          }
        }

        // -------------------------------------------------------------
        // 2. Title: Syntax Types Line 1, Type Types Line 2, Kernel Adjusts Frame
        // -------------------------------------------------------------
        if (r.title) {
          // Dynamic Frame Adjustment by Kernel
          const frameP = 0.2 + p * 0.8;
          this.ops.titleBox = frameP;
          const curW = r.title.width * frameP;
          const curH = r.title.height * frameP;
          // Kernel stays on the bottom-right handle of the expanding frame
          ag1.setTarget(r.title.x + curW + 8, r.title.y + curH + 6, 18, 0.15);

          // Line 1: Syntax types "I build" letter by letter
          if (tr.title1 && tr.title1.chars.length > 0) {
            const total = tr.title1.chars.length;
            const count = Math.min(total, Math.floor(p * total) + 1);
            const currentSpan = tr.title1.setCount(count);

            if (currentSpan) {
              const rect = currentSpan.getBoundingClientRect();
              const caretX = Math.round(rect.right);
              const caretY = Math.round(rect.top);
              const caretH = Math.round(rect.height);

              ag2.setTarget(caretX + 2, caretY + caretH * 0.55, 20, 0.2);
              if (p < 0.98) {
                this.carets.push({ x: caretX, y: caretY, h: caretH, color: '#242424' });
              }
            }
          }

          // Line 2: Type types "digital things." letter by letter
          if (tr.title2 && tr.title2.chars.length > 0) {
            const total = tr.title2.chars.length;
            const count = Math.min(total, Math.floor(p * total) + 1);
            const currentSpan = tr.title2.setCount(count);

            if (currentSpan) {
              const rect = currentSpan.getBoundingClientRect();
              const caretX = Math.round(rect.right);
              const caretY = Math.round(rect.top);
              const caretH = Math.round(rect.height);

              ag3.setTarget(caretX + 2, caretY + caretH * 0.6, 20, 0.2);
              if (p < 0.98) {
                this.carets.push({ x: caretX, y: caretY, h: caretH, color: '#D85816' });
              }
            }
          }
        }

        // -------------------------------------------------------------
        // 3. Description: Inspect Types S1, Pixel Types S2, Design Adjusts Frame
        // -------------------------------------------------------------
        if (r.copy) {
          // Dynamic Frame Adjustment by Design
          const frameP = 0.18 + p * 0.82;
          this.ops.copyBox = frameP;
          const curW = r.copy.width * frameP;
          const curH = r.copy.height * frameP;
          // Design holds bottom-right handle to expand the statement frame
          ag4.setTarget(r.copy.x + curW + 8, r.copy.y + curH + 6, 18, 0.15);

          // Sentence 1: Inspect types letter by letter
          if (tr.copy1 && tr.copy1.chars.length > 0) {
            const total = tr.copy1.chars.length;
            const count = Math.min(total, Math.floor(p * total) + 1);
            const currentSpan = tr.copy1.setCount(count);

            if (currentSpan) {
              const rect = currentSpan.getBoundingClientRect();
              const caretX = Math.round(rect.right);
              const caretY = Math.round(rect.top);
              const caretH = Math.round(rect.height);

              ag5.setTarget(caretX + 2, caretY + caretH * 0.55, 20, 0.2);
              if (p < 0.98) {
                this.carets.push({ x: caretX, y: caretY, h: caretH, color: '#F26A21' });
              }
            }
          }

          // Sentence 2: Pixel types letter by letter
          if (tr.copy2 && tr.copy2.chars.length > 0) {
            const total = tr.copy2.chars.length;
            const count = Math.min(total, Math.floor(p * total) + 1);
            const currentSpan = tr.copy2.setCount(count);

            if (currentSpan) {
              const rect = currentSpan.getBoundingClientRect();
              const caretX = Math.round(rect.right);
              const caretY = Math.round(rect.top);
              const caretH = Math.round(rect.height);

              ag6.setTarget(caretX + 2, caretY + caretH * 0.55, 20, 0.2);
              if (p < 0.98) {
                this.carets.push({ x: caretX, y: caretY, h: caretH, color: '#B8450A' });
              }
            }
          }
        }

        // -------------------------------------------------------------
        // 4. Aside Card: Trace Types Metadata & CTA, Grid Adjusts Frame
        // -------------------------------------------------------------
        if (r.aside) {
          // Dynamic Frame Adjustment by Grid
          const frameP = 0.2 + p * 0.8;
          this.ops.asideBox = frameP;
          const curW = r.aside.width * frameP;
          const curH = r.aside.height * frameP;
          // Grid holds bottom-right handle
          ag7.setTarget(r.aside.x + curW + 8, r.aside.y + curH + 6, 18, 0.15);

          // Aside content: Trace types letter by letter
          if (tr.aside && tr.aside.chars.length > 0) {
            const total = tr.aside.chars.length;
            const count = Math.min(total, Math.floor(p * total) + 1);
            const currentSpan = tr.aside.setCount(count);

            if (currentSpan) {
              const rect = currentSpan.getBoundingClientRect();
              const caretX = Math.round(rect.right);
              const caretY = Math.round(rect.top);
              const caretH = Math.round(rect.height);

              ag8.setTarget(caretX + 2, caretY + caretH * 0.6, 20, 0.2);
              if (p < 0.98) {
                this.carets.push({ x: caretX, y: caretY, h: caretH, color: '#2E2E2E' });
              }
            }
          }
        }

        // -------------------------------------------------------------
        // 5. 3D Atom Precision Calibration: Vector & Core
        // -------------------------------------------------------------
        if (r.atom && el.atom) {
          this.ops.atomRings = Math.min(p * 1.25, 1);
          this.ops.atomCrosshair = Math.min(p * 1.5, 1);
          this.ops.atomOpacity = Math.min(p * 1.4, 1);
          el.atom.style.opacity = String(this.ops.atomOpacity);

          const radius = Math.min(r.atom.width, r.atom.height) * 0.4;
          const angle = p * Math.PI * 2.2;

          // Vector orbits outer caliper
          ag9.setTarget(r.atom.cx + Math.cos(angle) * radius, r.atom.cy + Math.sin(angle) * radius, 18, 0.15);

          // Core seats central nucleus
          ag10.setTarget(r.atom.cx, r.atom.cy, 14, 0.12);
          ag10.clicking = p > 0.85 && p < 0.98;
        }

        // Header reveals smoothly
        if (el.header) el.header.style.opacity = String(Math.min(p * 1.8, 1));
      }

      // --- PHASE 4: Simultaneous Finish & Exit with Soft Cross-fade (3200 - 4200ms) ---
      else {
        // All tasks finished simultaneously at 3200ms! All characters 100% visible
        if (tr.eyebrow) tr.eyebrow.setCount(tr.eyebrow.chars.length);
        if (tr.title1) tr.title1.setCount(tr.title1.chars.length);
        if (tr.title2) tr.title2.setCount(tr.title2.chars.length);
        if (tr.copy1) tr.copy1.setCount(tr.copy1.chars.length);
        if (tr.copy2) tr.copy2.setCount(tr.copy2.chars.length);
        if (tr.aside) tr.aside.setCount(tr.aside.chars.length);

        if (el.atom) el.atom.style.opacity = '1';

        this.ops.eyebrowBox = 1;
        this.ops.titleBox = 1;
        this.ops.copyBox = 1;
        this.ops.asideBox = 1;
        this.ops.atomRings = 1;
        this.ops.atomCrosshair = 1;

        const pExit = Math.min((elapsed - 3200) / 1000, 1);
        this.ops.guidesAlpha = Math.max(0, 1 - pExit * 2.5);

        // All 11 cursors accelerate outwards to screen boundaries in a synchronized sweep
        ag0.setTarget(-160, H * 0.15, 26, 0.09); // Top-left
        ag1.setTarget(W + 160, -80, 28, 0.09);   // Top-right
        ag2.setTarget(W * 0.35, -160, 24, 0.09); // Top
        ag3.setTarget(-160, H * 0.45, 26, 0.09); // Left
        ag4.setTarget(W * 0.4, H + 160, 24, 0.09); // Bottom
        ag5.setTarget(-160, H * 0.85, 26, 0.09); // Bottom-left
        ag6.setTarget(W * 0.65, H + 160, 24, 0.09); // Bottom
        ag7.setTarget(W + 160, H * 0.85, 26, 0.09); // Bottom-right
        ag8.setTarget(W * 0.85, H + 160, 24, 0.09); // Bottom
        ag9.setTarget(W + 180, H * 0.45, 26, 0.09); // Right
        ag10.setTarget(-160, H * 0.65, 26, 0.09); // Left

        // Activate last-frame overlay at 3450ms (~25% of exit) to seamlessly bridge handoff
        if (pExit > 0.25) {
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

      if (progress > 0.25) {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = color;
        ctx.setLineDash([]);
        ctx.lineWidth = 1.5;

        // Top-left corner
        ctx.fillRect(x - 3, y - 3, 6, 6);
        ctx.strokeRect(x - 3, y - 3, 6, 6);

        // Top-right corner
        ctx.fillRect(x + curW - 3, y - 3, 6, 6);
        ctx.strokeRect(x + curW - 3, y - 3, 6, 6);

        // Bottom-left corner
        ctx.fillRect(x - 3, y + curH - 3, 6, 6);
        ctx.strokeRect(x - 3, y + curH - 3, 6, 6);

        // Bottom-right corner (the handle being pulled by the adjust cursor)
        ctx.fillRect(x + curW - 3, y + curH - 3, 6, 6);
        ctx.strokeRect(x + curW - 3, y + curH - 3, 6, 6);
      }

      // Dynamic Dimension Pill Badge
      if (label && progress > 0.3) {
        ctx.font = '600 9px "DM Mono", monospace';
        const tw = ctx.measureText(label).width;
        const pw = Math.round(tw + 14);
        const ph = 17;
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

      // Ensure last-frame overlay is established for a butter-smooth transition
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

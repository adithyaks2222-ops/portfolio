/**

 * Adithya K S · Editorial Portfolio Client Script

 * Features:

 *  0. Premium Resource-Aware Full-Screen Loading Experience

 *  1. Dynamic Projects Showcase Population from projects.js

 *  2. Mobile Menu Toggle & Keyboard Accessibility

 *  3. Fully Reversible Two-Way GSAP ScrollTrigger Assembly & Reveal Engine

 *  4. Single-Open FAQ Accordion

 *  5. Active Navigation Link Highlighting & In-Page Scroll Spy

 *  6. Smooth Back-to-Top Navigation

 *  7. Dynamic Copyright Year

 *  8. 3D Curved Infinite Logo Marquee Engine

 *  9. Interactive About Headline Coordinated State

 * 10. Interactive Word Hover for Gray Typography

 */

document.addEventListener("DOMContentLoaded", () => {

  // ==========================================================================
  // 0. PREMIUM RESOURCE-AWARE LOADING EXPERIENCE

  // Real resource milestones: DOM Ready (30%) -> Fonts (65%) -> Images (85%) -> Load (100%)

  // ==========================================================================

  function initPreloader(onComplete) {

    const preloader = document.getElementById("site-preloader");

    if (!preloader) {

      if (typeof onComplete === "function") onComplete();

      return;

    }



    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {

      preloader.classList.add("is-loaded");

      document.body.style.overflow = "";

      if (typeof onComplete === "function") onComplete();

      return;

    }



    document.body.style.overflow = "hidden";

    const progressBar = document.getElementById("preloader-progress-bar");

    const statusText = document.getElementById("preloader-status-text");

    const percentText = document.getElementById("preloader-percentage");



    let currentProgress = 0;

    let targetProgress = 20;

    let isComplete = false;

    const startTime = performance.now();



    function setTarget(pct, status) {

      targetProgress = Math.max(targetProgress, pct);

      if (status && statusText) {

        statusText.textContent = status;

      }

    }



    // Smooth RAF progress animator

    function updateProgress() {

      if (currentProgress < targetProgress) {

        const step = (targetProgress - currentProgress) * 0.14;

        currentProgress += Math.max(step, 0.45);

        if (currentProgress > targetProgress) currentProgress = targetProgress;

      }



      const displayPct = Math.min(100, Math.floor(currentProgress));

      if (progressBar) progressBar.style.width = `${displayPct}%`;

      if (percentText) percentText.textContent = `${displayPct}%`;



      if (displayPct >= 100 && !isComplete) {

        isComplete = true;

        finishPreloader();

        return;

      }



      if (!isComplete) {

        requestAnimationFrame(updateProgress);

      }

    }



    function finishPreloader() {

      if (statusText) statusText.textContent = "READY";

      if (percentText) percentText.textContent = "100%";

      if (progressBar) progressBar.style.width = "100%";



      // Graceful exit transition

      setTimeout(() => {
        preloader.classList.add("is-loaded");
        preloader.style.pointerEvents = "none";
        preloader.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";

        if (typeof ScrollTrigger !== "undefined") {
          ScrollTrigger.refresh();
        }

        if (typeof onComplete === "function") {
          onComplete();
        }

        setTimeout(() => {
          preloader.style.display = "none";
        }, 800);
      }, 350);

    }



    requestAnimationFrame(updateProgress);



    // Milestone 1: DOM Ready (30%)

    setTarget(30, "INITIALIZING LAYOUT");



    // Milestone 2: Critical Web Fonts Loaded (55%)
    const fontsGate = (document.fonts && document.fonts.ready)
      ? document.fonts.ready.then(() => {
        setTarget(55, "TYPEFACES LOADED");
      }).catch(() => {
        setTarget(55, "ASSETS PREPARED");
      })
      : new Promise((resolve) => setTimeout(() => { setTarget(55, "TYPEFACES LOADED"); resolve(); }, 200));

    // Milestone 3: All Portfolio Images & SVGs Loaded + Decoded (80%)
    const allImgs = Array.from(document.querySelectorAll("img"));
    const mediaGate = Promise.all(
      allImgs.map((img) => {
        if (img.complete) {
          return typeof img.decode === "function" ? img.decode().catch(() => { }) : Promise.resolve();
        }
        return new Promise((resolve) => {
          const done = () => {
            if (typeof img.decode === "function") {
              img.decode().catch(() => { }).finally(resolve);
            } else {
              resolve();
            }
          };
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", resolve, { once: true });
        });
      })
    ).then(() => {
      setTarget(80, "MEDIA PREPARED");
    });

    // Milestone 4: Full Window Load (95%) -> Complete (100%)
    const windowLoadGate = document.readyState === "complete"
      ? Promise.resolve()
      : new Promise((resolve) => window.addEventListener("load", resolve, { once: true }));

    windowLoadGate.then(() => setTarget(92, "FINALIZING EXPERIENCE"));

    const safetyTimeout = new Promise((resolve) => setTimeout(resolve, 8000));

    Promise.race([
      Promise.all([fontsGate, mediaGate, windowLoadGate]),
      safetyTimeout
    ]).then(() => {
      const elapsed = performance.now() - startTime;
      const delay = Math.max(350 - elapsed, 40);
      setTimeout(() => setTarget(100, "READY"), delay);
    });

  }



  // 1. Dynamic Projects Showcase Population from projects.js

  if (typeof renderProjectShowcase === "function") {

    const isSubpage = window.location.pathname.includes("/pages/");

    const prefix = isSubpage ? "../" : "";

    renderProjectShowcase("projects-showcase-container", prefix);

  }



  // ==========================================================================
  // SIGNATURE INTERACTION: SOPHISTICATED LIQUID CURSOR NAVIGATION
  // Liquid drop follows pointer inside navbar, stretches, absorbs hovered links,
  // fills with solid charcoal (#242424), and contracts smoothly upon exit.
  // ==========================================================================
  function initNavLiquidCursor() {
    const nav = document.querySelector(".main-nav");
    if (!nav) return;

    if (typeof window.GooeyNav !== "undefined") {
      const links = Array.from(nav.querySelectorAll("a"));
      const initialIdx = Math.max(0, links.findIndex((a) => a.classList.contains("active")));
      window.__gooeyNav = window.GooeyNav.mount(nav, {
        initialActiveIndex: initialIdx,
        pillColor: "#F26A21",
        colors: ["#F26A21", "#FF803F"],
        particleCount: 10,
        spread: 110,
        animationTime: 800,
        timeVariance: 280,
        gooeyness: 0.55,
        wobble: 0.22,
        hoverEffect: true
      });
      return;
    }

    if (typeof gsap === "undefined") return;

    // Respect touch devices and reduced-motion preferences
    if (window.matchMedia("(hover: none)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    // Ensure single shared liquid indicator exists inside nav
    let pill = nav.querySelector(".nav-liquid-pill");
    if (!pill) {
      pill = document.createElement("div");
      pill.className = "nav-liquid-pill";
      pill.setAttribute("aria-hidden", "true");
      nav.appendChild(pill);
    }

    const navLinks = Array.from(nav.querySelectorAll("a"));
    if (!navLinks.length) return;

    let isInsideNav = false;
    let activeTarget = null;

    let mouseX = 0;
    let mouseY = 0;
    let lastX = 0;
    let lastY = 0;

    // Pointer enters navigation container: drop appears
    nav.addEventListener("pointerenter", (e) => {
      isInsideNav = true;
      const navRect = nav.getBoundingClientRect();
      mouseX = e.clientX - navRect.left;
      mouseY = e.clientY - navRect.top;
      lastX = mouseX;
      lastY = mouseY;

      if (!activeTarget) {
        gsap.killTweensOf(pill);
        gsap.set(pill, {
          x: mouseX,
          y: mouseY,
          width: 14,
          height: 14,
          borderRadius: "50%",
          scale: 0.3,
          rotation: 0
        });
        gsap.to(pill, {
          opacity: 1,
          scale: 1,
          duration: 0.22,
          ease: "power2.out"
        });
      }
    });

    // Pointer moves inside nav container
    nav.addEventListener("pointermove", (e) => {
      if (!isInsideNav) return;
      const navRect = nav.getBoundingClientRect();
      const currentX = e.clientX - navRect.left;
      const currentY = e.clientY - navRect.top;

      const vx = currentX - lastX;
      const vy = currentY - lastY;
      lastX = currentX;
      lastY = currentY;
      mouseX = currentX;
      mouseY = currentY;

      // Free-floating droplet state (in whitespace between links)
      if (!activeTarget) {
        const speed = Math.hypot(vx, vy);
        const stretch = Math.min(1.4, 1 + speed * 0.03);
        const squeeze = 1 / Math.sqrt(stretch);
        const angle = Math.atan2(vy, vx) * (180 / Math.PI);

        gsap.to(pill, {
          x: mouseX,
          y: mouseY,
          width: 14,
          height: 14,
          borderRadius: "50%",
          scaleX: stretch,
          scaleY: squeeze,
          rotation: angle,
          opacity: 1,
          duration: 0.18,
          ease: "power2.out",
          overwrite: "auto"
        });
      }
    });

    // Pointer leaves nav container
    nav.addEventListener("pointerleave", () => {
      isInsideNav = false;
      activeTarget = null;
      navLinks.forEach((link) => link.classList.remove("is-hovered"));

      gsap.killTweensOf(pill);
      gsap.to(pill, {
        opacity: 0,
        scale: 0.1,
        duration: 0.2,
        ease: "power2.inOut",
        onComplete: () => {
          gsap.set(pill, {
            width: 14,
            height: 14,
            borderRadius: "50%",
            scale: 0,
            opacity: 0,
            rotation: 0
          });
        }
      });
    });

    // Liquid attraction to navigation items
    function lockToLink(link) {
      activeTarget = link;
      navLinks.forEach((l) => {
        if (l !== link) l.classList.remove("is-hovered");
      });
      link.classList.add("is-hovered");

      const targetX = link.offsetLeft + link.offsetWidth * 0.5;
      const targetY = link.offsetTop + link.offsetHeight * 0.5;
      const targetW = link.offsetWidth + 6;
      const targetH = link.offsetHeight + 4;

      gsap.killTweensOf(pill);
      gsap.to(pill, {
        x: targetX,
        y: targetY,
        width: targetW,
        height: targetH,
        borderRadius: "8px",
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
        opacity: 1,
        duration: 0.28,
        ease: "power3.out",
        overwrite: "auto"
      });
    }

    // Exit from navigation item: contract back to liquid droplet
    function unlockFromLink(link) {
      if (activeTarget === link) {
        activeTarget = null;
        link.classList.remove("is-hovered");

        if (isInsideNav) {
          gsap.killTweensOf(pill);
          gsap.to(pill, {
            x: mouseX,
            y: mouseY,
            width: 14,
            height: 14,
            borderRadius: "50%",
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            opacity: 1,
            duration: 0.28,
            ease: "back.out(1.5)",
            overwrite: "auto"
          });
        }
      }
    }

    // Bind link interactions
    navLinks.forEach((link) => {
      link.addEventListener("pointerenter", () => {
        isInsideNav = true;
        lockToLink(link);
      });

      link.addEventListener("pointerleave", () => {
        unlockFromLink(link);
      });

      link.addEventListener("focus", () => {
        isInsideNav = true;
        lockToLink(link);
      });

      link.addEventListener("blur", () => {
        unlockFromLink(link);
      });
    });
  }

  initNavLiquidCursor();

  // ==========================================================================
  // PREMIUM LIQUID SMOOTH SCROLLING ENGINE
  // ==========================================================================
  // 2. LIQUID SMOOTH SCROLLING & ANCHOR NAVIGATION
  // Frame-rate independent inertial wheel glide + smooth anchor links
  // ==========================================================================
  function initLiquidSmoothScroll() {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isFinePointer = window.matchMedia("(pointer: fine)").matches;

    if (typeof gsap !== "undefined") {
      gsap.ticker.lagSmoothing(0);
    }

    if (typeof ScrollTrigger !== "undefined") {
      ScrollTrigger.config({ limitCallbacks: true, ignoreMobileResize: true });
    }

    document.documentElement.style.scrollBehavior = "auto";
    document.body.style.scrollBehavior = "auto";

    let activeGlide = null;
    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let rafId = null;
    let lastTime = 0;
    let isTickingScroll = false;

    function getMaxScroll() {
      return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }

    function stopWheelLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTime = 0;
    }

    function tickWheel(now) {
      if (!lastTime) lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const maxScroll = getMaxScroll();
      targetY = Math.max(0, Math.min(maxScroll, targetY));

      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.35) {
        currentY = targetY;
        isTickingScroll = true;
        window.scrollTo(0, currentY);
        isTickingScroll = false;
        if (typeof ScrollTrigger !== "undefined") ScrollTrigger.update();
        stopWheelLoop();
        return;
      }

      const factor = 1 - Math.exp(-dt * 11.5);
      currentY += diff * factor;

      isTickingScroll = true;
      window.scrollTo(0, currentY);
      isTickingScroll = false;
      if (typeof ScrollTrigger !== "undefined") ScrollTrigger.update();

      rafId = requestAnimationFrame(tickWheel);
    }

    function hasScrollableAncestor(el, deltaY) {
      let node = el;
      while (node && node !== document.body && node !== document.documentElement) {
        const style = window.getComputedStyle(node);
        const oy = style.overflowY;
        if ((oy === "auto" || oy === "scroll") && node.scrollHeight > node.clientHeight + 1) {
          const atTop = node.scrollTop <= 0 && deltaY < 0;
          const atBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 1 && deltaY > 0;
          if (!atTop && !atBottom) return true;
        }
        node = node.parentElement;
      }
      return false;
    }

    if (!prefersReducedMotion && isFinePointer) {
      window.addEventListener("wheel", (e) => {
        if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
        if (hasScrollableAncestor(e.target, e.deltaY)) return;

        e.preventDefault();

        if (activeGlide) {
          activeGlide.kill();
          activeGlide = null;
          window.__navGlideActive = false;
        }

        let delta = e.deltaY;
        if (e.deltaMode === 1) delta *= 16;
        else if (e.deltaMode === 2) delta *= window.innerHeight * 0.85;

        if (rafId === null) {
          currentY = window.scrollY;
          targetY = window.scrollY;
        }

        targetY = Math.max(0, Math.min(getMaxScroll(), targetY + delta));

        if (rafId === null) {
          lastTime = 0;
          rafId = requestAnimationFrame(tickWheel);
        }
      }, { passive: false });

      window.addEventListener("scroll", () => {
        if (isTickingScroll || window.__navGlideActive) return;
        if (rafId === null) {
          currentY = window.scrollY;
          targetY = window.scrollY;
        }
      }, { passive: true });
    }

    function smoothGlideTo(destY) {
      const target = Math.max(0, Math.min(getMaxScroll(), destY));
      stopWheelLoop();

      if (prefersReducedMotion || typeof gsap === "undefined") {
        window.scrollTo({ top: target, behavior: "auto" });
        currentY = target;
        targetY = target;
        return;
      }

      if (activeGlide) activeGlide.kill();
      window.__navGlideActive = true;
      const state = { y: window.scrollY };
      activeGlide = gsap.to(state, {
        y: target,
        duration: 0.85,
        ease: "power3.out",
        onUpdate: () => {
          currentY = state.y;
          targetY = state.y;
          window.scrollTo(0, state.y);
          if (typeof ScrollTrigger !== "undefined") ScrollTrigger.update();
        },
        onComplete: () => {
          window.scrollTo(0, target);
          currentY = target;
          targetY = target;
          window.__navGlideActive = false;
          activeGlide = null;
          if (typeof ScrollTrigger !== "undefined") ScrollTrigger.update();
        }
      });
    }

    document.addEventListener("click", (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link) return;
      const href = link.getAttribute("href");
      if (!href) return;

      if (href === "#top" || href === "#") {
        e.preventDefault();
        smoothGlideTo(0);
        return;
      }

      const targetEl = document.querySelector(href);
      if (targetEl) {
        e.preventDefault();
        const headerHeight = 75;
        const rect = targetEl.getBoundingClientRect();
        const destY = Math.max(0, rect.top + window.scrollY - headerHeight);
        smoothGlideTo(destY);

        if (history.pushState) {
          history.pushState(null, "", href);
        }
      }
    });
  }

  initLiquidSmoothScroll();


  // 2. Mobile Menu Toggle

  const menuButton = document.querySelector(".menu-toggle");

  const nav = document.querySelector(".main-nav");



  if (menuButton && nav) {

    menuButton.addEventListener("click", () => {

      const isOpen = nav.classList.toggle("open");

      menuButton.setAttribute("aria-expanded", String(isOpen));

    });



    nav.querySelectorAll("a").forEach((link) => {

      link.addEventListener("click", () => {

        nav.classList.remove("open");

        menuButton.setAttribute("aria-expanded", "false");

      });

    });



    document.addEventListener("keydown", (e) => {

      if (e.key === "Escape" && nav.classList.contains("open")) {

        nav.classList.remove("open");

        menuButton.setAttribute("aria-expanded", "false");

      }

    });



    document.addEventListener("click", (e) => {

      if (!nav.contains(e.target) && !menuButton.contains(e.target) && nav.classList.contains("open")) {

        nav.classList.remove("open");

        menuButton.setAttribute("aria-expanded", "false");

      }

    });

  }

  // 2b. Atom Nucleus Interactive LinkedIn Gateway
  const atomNucleus = document.querySelector(".atom-nucleus");
  if (atomNucleus) {
    const linkedInUrl = "https://www.linkedin.com/in/adithya-k-s-03a20i06/";
    atomNucleus.setAttribute("href", linkedInUrl);
    atomNucleus.setAttribute("target", "_blank");
    atomNucleus.setAttribute("rel", "noopener noreferrer");

    atomNucleus.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        window.open(linkedInUrl, "_blank", "noopener,noreferrer");
      }
    });
  }



  // ==========================================================================

  // 3. GSAP SCROLLTRIGGER ASSEMBLY & REVERSIBLE SCROLL-BACK ENGINE

  // Two-way reversible transitions: elements reveal on entrance and smoothly

  // re-enter when scrolling upward. No stuck states, no permanently hidden text.

  // ==========================================================================

  function initScrollAssembly() {

    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") {

      document.querySelectorAll(".reveal").forEach((element) => {

        element.classList.add("is-visible");

      });

      return;

    }



    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {

      document.querySelectorAll(".reveal").forEach((element) => {

        element.classList.add("is-visible");

      });

      return;

    }



    gsap.registerPlugin(ScrollTrigger);

    document.documentElement.classList.add("gsap-active");



    const isMobile = window.innerWidth <= 640;

    const isTablet = window.innerWidth <= 900 && !isMobile;

    let xMult = 1.0;
    if (isMobile) xMult = 0.45;
    else if (isTablet) xMult = 0.72;

    let rotMult = 1.0;
    if (isMobile) rotMult = 0.35;
    else if (isTablet) rotMult = 0.65;



    // Initial Hero Entrance Sequence (triggered once loading completes)

    function playHeroEntrance() {

      const hero = document.querySelector(".hero");

      if (!hero) return;



      const siteHeader = document.querySelector(".site-header");

      const eyebrow = hero.querySelector(".eyebrow");

      const title = hero.querySelector(".hero-title");

      const copy = hero.querySelector(".hero-copy");

      const aside = hero.querySelector(".hero-aside");

      const textLink = hero.querySelector(".text-link");

      const heroArt = hero.querySelector(".hero-art");

      const heroTl = gsap.timeline({ defaults: { ease: "power3.out" } });
      if (siteHeader) heroTl.fromTo(siteHeader, { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.65 }, 0);
      if (eyebrow) heroTl.fromTo(eyebrow, { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.55 }, 0.1);
      if (title) heroTl.fromTo(title, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.85 }, 0.18);
      if (copy) heroTl.fromTo(copy, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7 }, 0.34);
      if (aside) heroTl.fromTo(aside, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7 }, 0.42);
      if (textLink) heroTl.fromTo(textLink, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.55 }, 0.5);
      if (heroArt) heroTl.fromTo(heroArt, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 1.0, ease: "power2.out" }, 0.25);

      // Differential scroll-away parallax (foreground rises faster than portrait/background)
      const heroTitleEl = hero.querySelector(".hero-title");
      const heroBottomEl = hero.querySelector(".hero-bottom");
      if (heroTitleEl) {
        gsap.fromTo(heroTitleEl,
          { y: 0, opacity: 1 },
          {
            y: -52,
            opacity: 0.25,
            ease: "none",
            scrollTrigger: {
              trigger: hero,
              start: "top top",
              end: "bottom 20%",
              scrub: 0.6,
            }
          }
        );
      }
      if (heroBottomEl) {
        gsap.fromTo(heroBottomEl,
          { y: 0, opacity: 1 },
          {
            y: -30,
            opacity: 0.3,
            ease: "none",
            scrollTrigger: {
              trigger: hero,
              start: "top top",
              end: "bottom 20%",
              scrub: 0.6,
            }
          }
        );
      }

      if (heroArt) {
        gsap.fromTo(heroArt,
          { y: 0, opacity: 1, scale: 1 },
          {
            y: -18,
            scale: 0.94,
            opacity: 0.35,
            ease: "none",
            scrollTrigger: {
              trigger: hero,
              start: "top top",
              end: "bottom 20%",
              scrub: 0.6,
            }
          }
        );
      }

    }



    // 2. Ticker Entrance (Reversible)

    const ticker = document.querySelector(".ticker");

    if (ticker) {

      gsap.fromTo(ticker,

        { opacity: 0.3, scaleY: 0.95 },

        {

          opacity: 1,

          scaleY: 1,

          duration: 0.7,

          ease: "power2.out",

          scrollTrigger: {

            trigger: ticker,

            start: "top 95%",

            end: "bottom 15%",

            toggleActions: "play none none reverse",

          }

        }

      );

    }



    // 3. Subpage Header Entrance (if on subpages)

    const subpageHeader = document.querySelector(".subpage-header, .subpage-hero");

    if (subpageHeader) {

      const subTl = gsap.timeline({ defaults: { ease: "power2.out" } });

      const kicker = subpageHeader.querySelector(".section-kicker, .eyebrow");

      const title = subpageHeader.querySelector(".subpage-title");

      const intro = subpageHeader.querySelector(".subpage-intro");

      if (kicker) subTl.fromTo(kicker, { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.5 }, 0.1);

      if (title) subTl.fromTo(title, { opacity: 0, y: 25 }, { opacity: 1, y: 0, duration: 0.7 }, 0.2);

      if (intro) subTl.fromTo(intro, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.7 }, 0.3);

    }



    // 4. Section Heading Glides (Two-Way Reversible: reveals on scroll down & re-enters on scroll up)

    document.querySelectorAll("section:not(.hero):not(#about)").forEach((sec) => {

      const kicker = sec.querySelector(".section-kicker");

      const heading = sec.querySelector(".section-heading-row h2");

      const intro = sec.querySelector(".section-heading-row .section-intro");



      if (heading || intro) {

        const secHeadTl = gsap.timeline({

          scrollTrigger: {

            trigger: sec,

            start: "top 88%",

            end: "bottom 15%",

            toggleActions: "play none none reverse",

          }

        });



        if (kicker) secHeadTl.fromTo(kicker, { opacity: 0, y: 15 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, 0);

        if (heading) secHeadTl.fromTo(heading, { opacity: 0, x: -35 * xMult }, { opacity: 1, x: 0, duration: 0.7, ease: "power2.out" }, 0.05);

        if (intro) secHeadTl.fromTo(intro, { opacity: 0, x: 35 * xMult }, { opacity: 1, x: 0, duration: 0.7, ease: "power2.out" }, 0.1);

      }

    });



    // 5. 3D Curved Logo Marquee: Continuous Motion + Subtle Cutout Parallax
    const marqueeViewport = document.querySelector(".curved-marquee-viewport");

    if (marqueeViewport) {
      gsap.fromTo(marqueeViewport,
        { scale: 0.98, opacity: 0.75 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.75,
          ease: "power2.out",
          scrollTrigger: {
            trigger: "#perspective-experience",
            start: "top 86%",
            end: "bottom 15%",
            toggleActions: "play none none reverse",
          }
        }
      );

      // Subtle liquid parallax depth on central portrait cutout
      const stageCutout = marqueeViewport.querySelector(".stage-cutout");
      if (stageCutout) {
        gsap.to(stageCutout, {
          y: -28,
          ease: "none",
          scrollTrigger: {
            trigger: "#perspective-experience",
            start: "top bottom",
            end: "bottom top",
            scrub: 0.8,
          }
        });
      }
    }

    // 6. What I Do (Sequential Staggered Card Reveal matching Technical Foundations)
    const serviceCards = document.querySelectorAll(".services .service-card, #what-i-do .service-card");

    if (serviceCards.length > 0) {
      const svcTl = gsap.timeline({
        scrollTrigger: {
          trigger: ".service-grid",
          start: "top 85%",
          end: "bottom 15%",
          toggleActions: "play none none reverse",
        }
      });

      serviceCards.forEach((sCard, sIdx) => {
        let xOffset = 0;
        if (sIdx === 0) xOffset = -24;
        else if (sIdx === serviceCards.length - 1) xOffset = 24;
        svcTl.fromTo(sCard,
          { x: xOffset * xMult, y: 34, scale: 0.95, opacity: 0 },
          { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.7, ease: "power2.out" },
          0.08 + sIdx * 0.07
        );
      });
    }

    // 7. Selected Work — React Bits <CardSwap /> 3D Stack + Click-to-Expand Front Card (#work on homepage)

    const workSectionEl = document.querySelector("#work");
    const projectListEl = workSectionEl ? workSectionEl.querySelector(".project-list") : null;
    const projectCards = document.querySelectorAll(".project-list .project-card");

    if (projectListEl && projectCards.length > 0 && workSectionEl && typeof window.CardSwap !== "undefined") {
      const items = Array.from(projectCards).map((card) => {
        const titleEl = card.querySelector(".project-card-title");
        const titleText = titleEl
          ? Array.from(titleEl.childNodes)
            .filter((n) => n.nodeType === 3)
            .map((n) => n.textContent)
            .join("")
            .trim() || titleEl.textContent.replace("↗", "").trim()
          : "";
        const imgEl = card.querySelector(".project-preview-img");
        const badgeEl = card.querySelector(".project-status-badge");
        const descEl = card.querySelector(".project-one-liner");
        const pillsEl = card.querySelector(".project-tech-pills");
        return {
          title: titleText,
          image: imgEl ? imgEl.getAttribute("src") : "",
          alt: imgEl ? imgEl.getAttribute("alt") : titleText,
          href: card.getAttribute("href") || "#",
          badgeHtml: badgeEl ? badgeEl.outerHTML : "",
          description: descEl ? descEl.textContent.trim() : "",
          pillsHtml: pillsEl ? pillsEl.innerHTML : ""
        };
      });

      projectListEl.classList.remove("project-list");
      projectListEl.classList.add("work-swap-shell");
      projectListEl.innerHTML = `
        <div class="work-swap-meta">
          <div class="work-swap-counter-row">
            <span class="work-swap-counter">01 / ${String(items.length).padStart(2, "0")}</span>
            <span class="work-swap-badge-slot"></span>
          </div>
          <h3 class="work-swap-title"></h3>
          <p class="work-swap-desc"></p>
          <div class="work-swap-pills project-tech-pills"></div>
          <div class="work-swap-actions">
            <a class="work-swap-case-link" href="#">Open Case Study <span>↗</span></a>
            <div class="work-swap-nav">
              <button type="button" class="work-swap-btn work-swap-prev" aria-label="Previous project">←</button>
              <button type="button" class="work-swap-btn work-swap-next" aria-label="Next project">→</button>
            </div>
          </div>
          <span class="work-swap-hint">Click front card to expand · Click stacked cards or drag to swap</span>
        </div>
        <div class="work-swap-stage-wrap"></div>
      `;

      const counterEl = projectListEl.querySelector(".work-swap-counter");
      const badgeSlotEl = projectListEl.querySelector(".work-swap-badge-slot");
      const metaTitleEl = projectListEl.querySelector(".work-swap-title");
      const metaDescEl = projectListEl.querySelector(".work-swap-desc");
      const metaPillsEl = projectListEl.querySelector(".work-swap-pills");
      const caseLinkEl = projectListEl.querySelector(".work-swap-case-link");
      const prevBtn = projectListEl.querySelector(".work-swap-prev");
      const nextBtn = projectListEl.querySelector(".work-swap-next");
      const stageWrap = projectListEl.querySelector(".work-swap-stage-wrap");

      function syncMeta(index) {
        const item = items[index];
        if (!item) return;
        counterEl.textContent = `${String(index + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}`;
        badgeSlotEl.innerHTML = item.badgeHtml;
        metaTitleEl.textContent = item.title;
        metaDescEl.textContent = item.description;
        metaPillsEl.innerHTML = item.pillsHtml;
        caseLinkEl.setAttribute("href", item.href);
      }

      // Expanded overlay for clicking the front (first) card
      let expandBackdrop = document.querySelector(".card-swap-expand-backdrop");
      if (!expandBackdrop) {
        expandBackdrop = document.createElement("div");
        expandBackdrop.className = "card-swap-expand-backdrop";
        expandBackdrop.setAttribute("role", "dialog");
        expandBackdrop.setAttribute("aria-modal", "true");
        expandBackdrop.setAttribute("aria-label", "Expanded Project Preview");
        expandBackdrop.innerHTML = `
          <div class="card-swap-expanded-card">
            <div class="card-swap-expanded-media"><img src="" alt="" /></div>
            <div class="card-swap-expanded-body">
              <div>
                <div class="card-swap-expanded-top">
                  <span class="card-swap-expanded-badge"></span>
                  <button type="button" class="card-swap-close-btn" aria-label="Collapse expanded card">×</button>
                </div>
                <h3 class="card-swap-expanded-title"></h3>
                <p class="card-swap-expanded-desc"></p>
              </div>
              <div>
                <div class="card-swap-expanded-pills project-tech-pills"></div>
                <div class="card-swap-expanded-footer">
                  <a class="work-swap-case-link card-swap-expanded-link" href="#">View Full Case Study <span>↗</span></a>
                  <button type="button" class="work-swap-btn card-swap-collapse-text" style="width:auto;padding:0 14px;border-radius:999px;font-size:12px;">Collapse</button>
                </div>
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(expandBackdrop);
      }

      const expImg = expandBackdrop.querySelector(".card-swap-expanded-media img");
      const expBadge = expandBackdrop.querySelector(".card-swap-expanded-badge");
      const expTitle = expandBackdrop.querySelector(".card-swap-expanded-title");
      const expDesc = expandBackdrop.querySelector(".card-swap-expanded-desc");
      const expPills = expandBackdrop.querySelector(".card-swap-expanded-pills");
      const expLink = expandBackdrop.querySelector(".card-swap-expanded-link");
      const expCloseBtn = expandBackdrop.querySelector(".card-swap-close-btn");
      const expCollapseBtn = expandBackdrop.querySelector(".card-swap-collapse-text");

      let swapApi = null;

      function openExpanded(index) {
        const item = items[index];
        if (!item) return;
        expImg.src = item.image;
        expImg.alt = item.alt;
        expBadge.innerHTML = item.badgeHtml;
        expTitle.textContent = item.title;
        expDesc.textContent = item.description;
        expPills.innerHTML = item.pillsHtml;
        expLink.setAttribute("href", item.href);
        expandBackdrop.classList.add("is-open");
        swapApi?.setPaused(true);
      }

      function closeExpanded() {
        expandBackdrop.classList.remove("is-open");
        swapApi?.setPaused(false);
      }

      expCloseBtn.addEventListener("click", closeExpanded);
      expCollapseBtn.addEventListener("click", closeExpanded);
      expandBackdrop.addEventListener("click", (e) => {
        if (e.target === expandBackdrop) closeExpanded();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && expandBackdrop.classList.contains("is-open")) {
          closeExpanded();
        }
      });

      swapApi = window.CardSwap.create(stageWrap, items, {
        width: 480,
        height: 340,
        cardDistance: 0,
        verticalDistance: 72,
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
        dim: 0.32,
        cardRadius: 18,
        intro: true,
        onChange: syncMeta,
        onFrontCardClick: openExpanded
      });

      prevBtn.addEventListener("click", () => swapApi?.prev());
      nextBtn.addEventListener("click", () => swapApi?.next());

      gsap.fromTo(projectListEl,
        { y: 26, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.75,
          ease: "power2.out",
          scrollTrigger: {
            trigger: projectListEl,
            start: "top 86%",
            end: "bottom 15%",
            toggleActions: "play none none reverse"
          }
        }
      );
    } else if (projectCards.length > 0) {
      // Subpage (/pages/work.html) fallback entrance
      projectCards.forEach((card, idx) => {
        gsap.fromTo(
          card,
          { y: 28, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.7,
            delay: idx * 0.06,
            ease: "power2.out",
            scrollTrigger: {
              trigger: card,
              start: "top 88%",
              once: true
            }
          }
        );
      });
    }



    // All-Work CTA button

    const allWorkLink = document.querySelector(".all-work-link");

    if (allWorkLink) {

      gsap.fromTo(allWorkLink,

        { opacity: 0, y: 25 },

        {

          opacity: 1,

          y: 0,

          duration: 0.6,

          ease: "power2.out",

          scrollTrigger: {

            trigger: allWorkLink,

            start: "top 92%",

            end: "bottom 10%",

            toggleActions: "play none none reverse",

          }

        }

      );

    }



    // 8. Stack & Tools Section (Sequential Staggered Card Reveal, no pinning)
    const stackLayout = document.querySelector(".stack-layout");

    if (stackLayout) {
      const stackTl = gsap.timeline({
        scrollTrigger: {
          trigger: stackLayout,
          start: "top 85%",
          end: "bottom 15%",
          toggleActions: "play none none reverse",
        }
      });

      const stackFeature = stackLayout.querySelector(".stack-feature");
      if (stackFeature) {
        stackTl.fromTo(stackFeature,
          { y: 28, scale: 0.96, opacity: 0 },
          { y: 0, scale: 1, opacity: 1, duration: 0.75, ease: "power2.out" },
          0
        );
      }

      const stackGroups = stackLayout.querySelectorAll(".stack-group");
      if (stackGroups.length) {
        stackTl.fromTo(stackGroups,
          { y: 22, scale: 0.97, opacity: 0 },
          { y: 0, scale: 1, opacity: 1, duration: 0.65, stagger: 0.08, ease: "power2.out" },
          0.1
        );
      }

      const stackNote = stackLayout.querySelector(".stack-note");
      if (stackNote) {
        stackTl.fromTo(stackNote,
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.5, ease: "power1.out" },
          0.38
        );
      }
    }



    // 9. About Me Section (Editorial Masked Heading + Staggered Copy & Depth Reveal)
    const aboutSectionEl = document.getElementById("about");
    if (aboutSectionEl) {
      const aboutKicker = aboutSectionEl.querySelector(".section-kicker");
      const aboutHeading = aboutSectionEl.querySelector(".section-heading-row h2");
      const aboutIntro = aboutSectionEl.querySelector(".section-heading-row .section-intro");
      if (aboutHeading || aboutIntro) {
        const aboutHeadTl = gsap.timeline({
          scrollTrigger: {
            trigger: aboutSectionEl,
            start: "top 86%",
            end: "bottom 15%",
            toggleActions: "play none none reverse",
          }
        });
        if (aboutKicker) aboutHeadTl.fromTo(aboutKicker, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, 0);
        if (aboutHeading) aboutHeadTl.fromTo(aboutHeading, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" }, 0.05);
        if (aboutIntro) aboutHeadTl.fromTo(aboutIntro, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" }, 0.12);
      }
    }

    const aboutLayout = document.querySelector(".about-layout");

    if (aboutLayout) {
      const aboutTl = gsap.timeline({
        scrollTrigger: {
          trigger: aboutLayout,
          start: "top 84%",
          end: "bottom 15%",
          toggleActions: "play none none reverse",
        }
      });

      const statement = aboutLayout.querySelector(".about-statement");
      if (statement) {
        aboutTl.fromTo(statement,
          { y: 24, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.85, ease: "power3.out" },
          0
        );
      }

      const leadCopy = aboutLayout.querySelectorAll(".about-lead, .about-rotaract, .about-copy p");
      if (leadCopy.length) {
        aboutTl.fromTo(leadCopy,
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65, stagger: 0.08, ease: "power2.out" },
          0.12
        );
      }

      const facts = aboutLayout.querySelectorAll(".about-facts > div");
      if (facts.length) {
        aboutTl.fromTo(facts,
          { y: 22, scale: 0.96, opacity: 0 },
          { y: 0, scale: 1, opacity: 1, duration: 0.6, stagger: 0.08, ease: "power2.out" },
          0.24
        );
      }
    }



    // 9.1 Academic Pathway & Curriculum Grid (Two-way reversible assembly)
    const academicWrap = document.querySelector(".about-academic-wrap");
    if (academicWrap) {
      const acadTl = gsap.timeline({
        scrollTrigger: {
          trigger: academicWrap,
          start: "top 85%",
          end: "bottom 15%",
          toggleActions: "play none none reverse",
        }
      });

      const degreeCard = academicWrap.querySelector(".degree-hero-card");
      if (degreeCard) {
        acadTl.fromTo(degreeCard,
          { y: 30, scale: 0.96, opacity: 0 },
          { y: 0, scale: 1, opacity: 1, duration: 0.85, ease: "power2.out" },
          0.1
        );
      }

      const currCards = academicWrap.querySelectorAll(".curriculum-card");
      currCards.forEach((cCard, cIdx) => {
        let xOffset = 0;
        if (cIdx % 3 === 0) xOffset = -30;
        else if (cIdx % 3 === 2) xOffset = 30;
        acadTl.fromTo(cCard,
          { x: xOffset * xMult, y: 35, scale: 0.94, opacity: 0 },
          { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.7, ease: "power2.out" },
          0.2 + cIdx * 0.07
        );
      });
    }

    // 10. Process Section (Sequential steps matching Technical Foundations)
    const processGrid = document.querySelector(".process-grid");

    if (processGrid) {
      const processSteps = processGrid.querySelectorAll(".process-step");
      if (processSteps.length > 0) {
        const procTl = gsap.timeline({
          scrollTrigger: {
            trigger: processGrid,
            start: "top 85%",
            end: "bottom 15%",
            toggleActions: "play none none reverse",
          }
        });

        processSteps.forEach((step, pIdx) => {
          let xOffset = 0;
          if (pIdx === 0) xOffset = -24;
          else if (pIdx === processSteps.length - 1) xOffset = 24;
          procTl.fromTo(step,
            { x: xOffset * xMult, y: 32, scale: 0.95, opacity: 0 },
            { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.7, ease: "power2.out" },
            0.08 + pIdx * 0.07
          );
        });
      }
    }

    // Credentials / Certificates row (Clean staggered reveal matching Technical Foundations)
    const credentialsRow = document.querySelector(".credentials-row");
    if (credentialsRow) {
      const boxes = credentialsRow.querySelectorAll(".credential-box");
      if (boxes.length > 0) {
        const credTl = gsap.timeline({
          scrollTrigger: {
            trigger: credentialsRow,
            start: "top 85%",
            end: "bottom 15%",
            toggleActions: "play none none reverse",
          }
        });

        boxes.forEach((box, bIdx) => {
          let xOffset = 0;
          if (bIdx % 3 === 0) xOffset = -24;
          else if (bIdx % 3 === 2) xOffset = 24;
          credTl.fromTo(box,
            { x: xOffset * xMult, y: 30, scale: 0.95, opacity: 0 },
            { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.7, ease: "power2.out" },
            0.08 + bIdx * 0.07
          );
        });
      }
    }

    // 11. FAQ Section (Anchored heading + staggered accordion items)
    const faqLayout = document.querySelector(".faq-layout");
    if (faqLayout) {
      const faqTl = gsap.timeline({
        scrollTrigger: {
          trigger: faqLayout,
          start: "top 85%",
          end: "bottom 15%",
          toggleActions: "play none none reverse",
        }
      });

      const faqHeading = faqLayout.children[0];
      if (faqHeading) {
        faqTl.fromTo(faqHeading,
          { y: 28, scale: 0.96, opacity: 0 },
          { y: 0, scale: 1, opacity: 1, duration: 0.75, ease: "power2.out" },
          0.08
        );
      }

      const faqItems = faqLayout.querySelectorAll(".faq-list details");
      if (faqItems.length > 0) {
        faqTl.fromTo(faqItems,
          { y: 26, scale: 0.96, opacity: 0 },
          { y: 0, scale: 1, opacity: 1, duration: 0.7, stagger: 0.07, ease: "power2.out" },
          0.16
        );
      }
    }

    // 12. Contact Section (Cinematic Entrance, no pinning)
    const contactSection = document.querySelector(".contact-section");
    if (contactSection) {
      const contactTl = gsap.timeline({
        scrollTrigger: {
          trigger: contactSection,
          start: "top 84%",
          end: "bottom 15%",
          toggleActions: "play none none reverse",
        }
      });

      const contactMain = contactSection.querySelector(".contact-main");
      if (contactMain) {
        contactTl.fromTo(contactMain,
          { y: 28, scale: 0.97, opacity: 0 },
          { y: 0, scale: 1, opacity: 1, duration: 0.8, ease: "power2.out" },
          0
        );
      }

      const contactBottom = contactSection.querySelector(".contact-bottom");
      if (contactBottom) {
        contactTl.fromTo(contactBottom,
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.7, ease: "power2.out" },
          0.18
        );
      }
    }

    // 13. Site Footer (Natural upward reveal)
    const siteFooter = document.querySelector(".site-footer");
    if (siteFooter) {
      gsap.fromTo(siteFooter,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          ease: "power2.out",
          scrollTrigger: {
            trigger: siteFooter,
            start: "top 95%",
            end: "bottom bottom",
            toggleActions: "play none none reverse",
          }
        }
      );
    }







    // 15. Stack feature monolith liquid undercurrent fill

    const stackFeatureEl = document.querySelector(".stack-feature");

    if (stackFeatureEl && !stackFeatureEl.querySelector(".stack-liquid-fill")) {

      const liquidFill = document.createElement("div");

      liquidFill.className = "stack-liquid-fill";

      stackFeatureEl.prepend(liquidFill);

      gsap.fromTo(liquidFill, { scaleY: 0 }, {

        scaleY: 1,

        ease: "none",

        scrollTrigger: {

          trigger: stackFeatureEl,

          start: "top 85%",

          end: "bottom 65%",

          scrub: 0.8,

        }

      });

    }







    // Start hero entrance when preloader completes
    playHeroEntrance();



    // Recalculate coordinates once all assets have completely settled

    window.addEventListener("load", () => {

      ScrollTrigger.refresh();

    });

    if (document.fonts && document.fonts.ready) {

      document.fonts.ready.then(() => {

        ScrollTrigger.refresh();

      });

    }

  }



  // Kick off Scroll Assembly and Preloader
  initScrollAssembly();

  initPreloader(() => {
    if (typeof ScrollTrigger !== "undefined") ScrollTrigger.refresh();
  });



  // 3b. Lightfall WebGL2 background is mounted via assets/js/lightfall.js

  // 3b-2. Hero TechText ("i build\ndigital things")
  const heroTechEl = document.getElementById('hero-tech-text');
  if (heroTechEl && typeof window.TechText !== 'undefined') {
    window.__heroTechText = window.TechText.create(heroTechEl, {
      text: 'i build\ndigital things',
      fontWeight: 800,
      fontSize: 190,
      highlightWord: 'digital',
      highlightFill: '#111111',
      highlightStroke: '#F26A21',
      reveal: 'letter',
      dashLength: 4,
      dashGap: 2,
      specks: 15,
      clickKick: true,
      guides: true,
      color: '#F5F5F5',
      accentColor: '#F26A21'
    });
  }

  // 3c. FadeContent (React Bits port) — declarative & subpage content animations
  if (typeof FadeContent !== 'undefined') {
    const mobileFadeBlur = window.matchMedia('(max-width: 768px)').matches ? 0 : 6;
    FadeContent.autoInit();

    FadeContent.init('.subpage-hero', {
      effect: 'focus',
      duration: 0.9,
      ease: 'power2.out',
      stagger: 0.08,
      trigger: 'mount'
    });

    FadeContent.init('.detail-meta-grid', {
      effect: 'fade',
      blur: mobileFadeBlur,
      duration: 0.85,
      ease: 'power2.out',
      stagger: 0.06,
      threshold: 0.1
    });

    FadeContent.init('.detail-section-block', {
      effect: 'fade',
      blur: mobileFadeBlur,
      duration: 0.9,
      ease: 'power2.out',
      threshold: 0.12
    });

    FadeContent.init('.detail-feature-grid, .detail-stack-grid', {
      effect: 'focus',
      duration: 0.8,
      ease: 'power2.out',
      stagger: 0.07,
      threshold: 0.1
    });

    FadeContent.init('.credentials-header, .academic-subhead-row', {
      effect: 'fade',
      blur: mobileFadeBlur,
      duration: 0.85,
      ease: 'power2.out',
      threshold: 0.15
    });
  }

  // 3d. Tactile Glass Specular Sheen
  if (!window.matchMedia('(hover: none)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const glassTargets = document.querySelectorAll('.stack-feature, .degree-hero-card, .curriculum-card, .credential-box, .project-card');
    glassTargets.forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${(e.clientX - rect.left).toFixed(1)}px`);
        card.style.setProperty('--my', `${(e.clientY - rect.top).toFixed(1)}px`);
      }, { passive: true });
    });
  }

  // 4. FAQ Single-Open Accordion

  const questions = document.querySelectorAll(".faq-list details");

  questions.forEach((item) => {

    item.addEventListener("toggle", () => {

      if (item.open) {

        questions.forEach((other) => {

          if (other !== item) other.open = false;

        });

      }

    });

  });



  // 5. Active Navigation Link Highlighting

  const navLinks = document.querySelectorAll(".main-nav a");

  const currentPath = window.location.pathname.split("/").pop() || "index.html";



  let pageMatched = false;

  navLinks.forEach((link) => {

    const href = link.getAttribute("href") || "";

    const targetFile = href.split("/").pop().split("#")[0];

    if (targetFile && targetFile === currentPath && currentPath !== "index.html") {

      link.classList.add("active");

      pageMatched = true;

    }

  });



  // Scroll spy for in-page anchors if on home or anchor links exist
  if (!pageMatched) {
    const anchorLinks = Array.from(navLinks).filter((l) => (l.getAttribute("href") || "").startsWith("#"));
    const navSections = anchorLinks.map((link) => {
      const id = link.getAttribute("href");
      return id && id !== "#top" ? document.querySelector(id) : null;
    }).filter(Boolean);

    if (anchorLinks.length > 0 && navSections.length > 0) {
      let sectionData = [];
      const cacheSectionPositions = () => {
        sectionData = navSections.map((section) => {
          const top = section.getBoundingClientRect().top + window.scrollY;
          return {
            id: section.getAttribute("id"),
            top: top,
            height: section.offsetHeight
          };
        });
      };

      cacheSectionPositions();
      window.addEventListener("resize", cacheSectionPositions, { passive: true });
      if (typeof ScrollTrigger !== "undefined") {
        ScrollTrigger.addEventListener("refresh", cacheSectionPositions);
      }

      let navTicking = false;
      const updateActiveNavLink = () => {
        if (window.__navGlideActive) return;
        if (!navTicking) {
          requestAnimationFrame(() => {
            if (window.__navGlideActive) {
              navTicking = false;
              return;
            }
            const scrollPosition = window.scrollY + 250;
            let currentId = "";
            for (let i = 0; i < sectionData.length; i++) {
              const s = sectionData[i];
              if (scrollPosition >= s.top && scrollPosition < s.top + s.height) {
                currentId = s.id;
                break;
              }
            }

            let activeIdx = -1;
            anchorLinks.forEach((link, idx) => {
              const isMatch = link.getAttribute("href") === `#${currentId}`;
              link.classList.toggle("active", isMatch);
              if (isMatch) activeIdx = idx;
            });
            if (activeIdx >= 0 && window.__gooeyNav) {
              window.__gooeyNav.setActive(activeIdx);
            }
            navTicking = false;
          });
          navTicking = true;
        }
      };

      window.addEventListener("scroll", updateActiveNavLink, { passive: true });
      updateActiveNavLink();
    }
  }



  // (Back-to-top smoothly handled by initLiquidSmoothScroll)



  // 7. Current Year

  const yearEl = document.getElementById("year-stamp");

  if (yearEl) {

    yearEl.textContent = new Date().getFullYear();

  }



  // 8. 3D Curved Infinite Logo Marquee Curvature Engine

  function initCurvedMarquee() {

    const viewport = document.querySelector(".curved-marquee-viewport");

    if (!viewport) return;



    const cards = Array.from(viewport.querySelectorAll(".tech-marquee-card"));

    if (!cards.length) return;



    // Respect reduced motion

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {

      cards.forEach((card) => {

        card.style.transform = "none";

      });

      return;

    }



    let isVisible = false;

    let rafId = null;



    // IntersectionObserver guarantees 60fps performance by only computing when section is visible

    const observer = new IntersectionObserver(

      (entries) => {

        entries.forEach((entry) => {

          isVisible = entry.isIntersecting;

          if (isVisible && !rafId) {

            rafId = requestAnimationFrame(tick);

          } else if (!isVisible && rafId) {

            cancelAnimationFrame(rafId);

            rafId = null;

          }

        });

      },

      { threshold: 0.02 }

    );



    observer.observe(viewport);



    // Reusable Float32Array to eliminate per-frame garbage collection
    const centers = new Float32Array(cards.length);

    // Enhanced mobile touch feedback: tap to briefly highlight without sticking
    cards.forEach((card) => {
      let touchTimeout = null;
      card.addEventListener("touchstart", () => {
        card.classList.add("is-touched");
      }, { passive: true });

      card.addEventListener("touchend", () => {
        clearTimeout(touchTimeout);
        touchTimeout = setTimeout(() => {
          card.classList.remove("is-touched");
        }, 900);
      }, { passive: true });

      card.addEventListener("touchcancel", () => {
        card.classList.remove("is-touched");
      }, { passive: true });
    });

    function tick() {
      if (!isVisible) {
        rafId = null;
        return;
      }

      const winWidth = window.innerWidth;
      const isMobile = winWidth <= 768;
      const isSmallMobile = winWidth <= 480;

      const viewportCenter = winWidth * 0.5;
      const effectiveHalfWidth = isSmallMobile
        ? winWidth * 0.95
        : isMobile
          ? winWidth * 0.75
          : winWidth * 0.5;

      let maxRot = 34;
      let scaleFactor = 0.09;
      if (isSmallMobile) {
        maxRot = 16;
        scaleFactor = 0.04;
      } else if (isMobile) {
        maxRot = 22;
        scaleFactor = 0.06;
      }

      // Batch Pass 1: Read all card horizontal centers
      for (let i = 0; i < cards.length; i++) {
        const rect = cards[i].getBoundingClientRect();
        centers[i] = rect.left + rect.width * 0.5;
      }

      // Batch Pass 2: Compute and write 3D transforms with offscreen culling
      for (let i = 0; i < cards.length; i++) {
        const center = centers[i];

        // Skip cards well outside viewport to maximize mobile 60fps/120fps performance
        if (center < -120 || center > winWidth + 120) {
          continue;
        }

        const rawNormX = (center - viewportCenter) / effectiveHalfWidth;
        const normX = Math.max(-1.25, Math.min(1.25, rawNormX));
        const absNormX = Math.abs(normX);
        const scale = 0.94 + (absNormX * absNormX) * scaleFactor;
        const rotY = normX * -maxRot;

        cards[i].style.transform = `rotateY(${rotY.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      }

      rafId = requestAnimationFrame(tick);
    }



    rafId = requestAnimationFrame(tick);

  }



  initCurvedMarquee();



  // 9. Interactive About Section Headline & Right-Side Coordinated State

  const aboutTriggers = document.querySelectorAll(".about-trigger");

  aboutTriggers.forEach((trigger) => {

    const layout = trigger.closest(".about-layout");

    if (!layout) return;



    const activate = () => layout.classList.add("is-active");

    const deactivate = () => layout.classList.remove("is-active");



    trigger.addEventListener("mouseenter", activate);

    trigger.addEventListener("mouseleave", deactivate);

    trigger.addEventListener("focus", activate);

    trigger.addEventListener("blur", deactivate);

  });



  // 10. Interactive Word Hover for Gray Typography

  const graySelectors = [

    ".section-heading-row h2 span",

    ".faq-layout h2 span",

    ".about-statement h2 span",

    ".perspective-header h2 span",


    ".contact-main h2 span",

    ".subpage-intro",

    ".section-intro",

    ".hero-copy",

    ".eyebrow",

    ".section-kicker",

    ".tiny-label",

    ".hero-aside p",

    ".about-copy p",

    ".about-facts span",

    ".about-facts p",

    ".contact-bottom p",

    ".contact-overline",

    ".faq-list details p",

    ".credentials-row p",

    ".credential-box p",

    ".credential-box .badge",

    ".service-card p",

    ".process-step p",

    ".project-one-liner",

    ".detail-paragraph",

    ".detail-feature-card p",

    ".gallery-caption"

  ];



  function wrapWords(element) {

    if (!element || element.dataset.grayWordsWrapped === "true") return;

    element.dataset.grayWordsWrapped = "true";



    const childNodes = Array.from(element.childNodes);

    for (const node of childNodes) {

      if (node.nodeType === Node.TEXT_NODE) {

        const text = node.nodeValue;

        if (!text || !text.trim()) continue;



        const frag = document.createDocumentFragment();

        const tokens = text.split(/(\s+)/);

        for (const token of tokens) {

          if (!token) continue;

          if (/^\s+$/.test(token)) {

            frag.appendChild(document.createTextNode(token));

          } else {

            const span = document.createElement("span");

            span.className = "gray-word";

            span.textContent = token;

            frag.appendChild(span);

          }

        }

        element.replaceChild(frag, node);

      } else if (node.nodeType === Node.ELEMENT_NODE) {

        const tag = node.tagName.toLowerCase();

        if (tag !== "a" && tag !== "button" && tag !== "svg" && !node.classList.contains("gray-word")) {

          wrapWords(node);

        }

      }

    }

  }



  function applyGrayWordHover() {

    graySelectors.forEach((selector) => {

      document.querySelectorAll(selector).forEach((el) => {

        wrapWords(el);

      });

    });

  }



  applyGrayWordHover();

  if (typeof window.VariableProximity !== "undefined") {
    const CARD_ANCESTOR = ".service-card, .stack-feature, .stack-group, .degree-hero-card, .curriculum-card, .process-step, .credential-box, .work-swap-meta, .card-swap-slot, .card-swap-expanded-card, .faq-list details, #main-nav, #hero-tech-text";
    const vpTargets = Array.from(document.querySelectorAll(
      ".hero-copy, .hero-aside p, .section-kicker, .section-heading-row h2, .section-heading-row .section-intro, .about-statement h2, .about-lead, .about-rotaract, .about-copy p, .academic-subhead-row h3, .academic-lead p, .credentials-header h3, .credentials-header p, .faq-layout > div:first-child h2, .faq-layout > div:first-child p, .contact-overline, .contact-main h2, .contact-bottom p"
    )).filter((el) => !el.closest(CARD_ANCESTOR));

    window.VariableProximity.init(vpTargets, {
      fromFontVariationSettings: "'wght' 400, 'opsz' 9",
      toFontVariationSettings: "'wght' 850, 'opsz' 40",
      radius: 150,
      falloff: "gaussian",
      smoothing: 0.2,
      scale: 1.18,
      lift: 0.16
    });
  }

});


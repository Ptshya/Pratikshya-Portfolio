/**
 * Kinetic Typography & Scroll Physics Engine
 * - Masked staggered kinetic word reveals + palette accent highlights
 * - Scroll-velocity-reactive dual kinetic marquee
 * - Continuous scroll progress bar, dock circular scroll ring & card depth parallax
 * - IntersectionObserver staggered scroll reveals
 */
(() => {
  'use strict';

  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
  const lerp = (a, b, t) => a + (b - a) * t;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // =========================================================================
  // 1. Scroll Progress Bar & Orbital Dock Scroll Ring
  // =========================================================================
  const progressBar = document.createElement('div');
  progressBar.className = 'scroll-progress-bar';
  progressBar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(progressBar);

  document.querySelectorAll('.dock-btn[data-scroll-top]').forEach((btn) => {
    if (!btn.querySelector('.dock-scroll-ring')) {
      const svgNS = 'http://www.w3.org/2000/svg';
      const ring = document.createElementNS(svgNS, 'svg');
      ring.setAttribute('class', 'dock-scroll-ring');
      ring.setAttribute('viewBox', '0 0 44 44');
      ring.setAttribute('aria-hidden', 'true');
      const circle = document.createElementNS(svgNS, 'circle');
      circle.setAttribute('cx', '22');
      circle.setAttribute('cy', '22');
      circle.setAttribute('r', '20');
      ring.appendChild(circle);
      btn.appendChild(ring);
    }
  });

  // =========================================================================
  // 2. Kinetic Typography Splitter
  // =========================================================================
  function initKineticType() {
    const targets = Array.from(document.querySelectorAll('[data-kinetic-text]'));
    if (!targets.length) return;

    const roseWords = new Set(['memorable', 'identities', 'logic', 'meaningful', 'together.']);
    const mintWords = new Set(['visual', 'experiences.', 'expression.']);

    targets.forEach((el) => {
      const rawText = el.textContent.replace(/\s+/g, ' ').trim();
      if (!rawText) return;
      el.setAttribute('aria-label', rawText);

      const words = rawText.split(' ');
      el.textContent = '';

      words.forEach((word, idx) => {
        const mask = document.createElement('span');
        mask.className = 'kt-word-mask';
        mask.setAttribute('aria-hidden', 'true');

        const span = document.createElement('span');
        span.className = 'kt-word';
        span.textContent = word;
        span.style.setProperty('--kt-delay', `${idx * 55}ms`);

        const lower = word.toLowerCase();
        if (roseWords.has(lower)) span.classList.add('is-accent-rose');
        else if (mintWords.has(lower)) span.classList.add('is-accent-mint');

        mask.appendChild(span);
        el.appendChild(mask);
        if (idx < words.length - 1) {
          el.appendChild(document.createTextNode(' '));
        }
      });

      if (prefersReducedMotion) {
        el.classList.add('is-kinetic-ready');
      } else {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => el.classList.add('is-kinetic-ready'));
        });
      }
    });
  }

  // =========================================================================
  // 3. Staggered Scroll Reveals
  // =========================================================================
  function initScrollReveals() {
    const revealTargets = Array.from(
      document.querySelectorAll(
        '[data-scroll-reveal], .portfolio-section, .image-card, .about-section, .skill-category, .social-card, .highlight-card, .direct-contact-card'
      )
    );
    if (!revealTargets.length) return;

    revealTargets.forEach((el) => {
      el.setAttribute('data-scroll-reveal', '');
      const parent = el.parentElement;
      if (parent && (parent.matches('.imagegrid, .skills-grid, .social-links-grid, .grid-2col'))) {
        const siblings = Array.from(parent.children);
        const idx = siblings.indexOf(el);
        el.style.setProperty('--reveal-delay', `${(idx % 6) * 75}ms`);
      }
    });

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      revealTargets.forEach((el) => el.classList.add('is-revealed'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    revealTargets.forEach((el) => observer.observe(el));
  }

  // =========================================================================
  // 4. Velocity-Reactive Marquee & Scroll Parallax Loop
  // =========================================================================
  const marqueeWraps = Array.from(document.querySelectorAll('.marquee-track-wrap'));
  const marqueeState = marqueeWraps.map((wrap, idx) => {
    const baseTrack = wrap.querySelector('.marquee-track');
    const dir = idx % 2 === 0 ? -1 : 1;
    let hovered = false;
    wrap.addEventListener('mouseenter', () => { hovered = true; });
    wrap.addEventListener('mouseleave', () => { hovered = false; });
    return {
      wrap,
      baseTrack,
      tracks: baseTrack ? [baseTrack] : [],
      dir,
      offset: idx % 2 === 0 ? 0 : -50,
      isHovered: () => hovered,
    };
  });

  function syncMarqueeClones() {
    const viewportW = window.innerWidth || 1280;
    marqueeState.forEach((m) => {
      if (!m.baseTrack) return;
      const trackWidth = m.baseTrack.getBoundingClientRect().width;
      if (!trackWidth) return;
      const needed = Math.max(2, Math.ceil(viewportW / trackWidth) + 1);
      while (m.tracks.length < needed) {
        const clone = m.baseTrack.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        m.wrap.appendChild(clone);
        m.tracks.push(clone);
      }
    });
  }

  syncMarqueeClones();
  window.addEventListener('resize', syncMarqueeClones, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncMarqueeClones);
  }

  let lastScrollY = window.scrollY || 0;
  let smoothProgress = 0;
  let velocity = 0;

  function getScrollProgress() {
    const doc = document.documentElement;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    return clamp((window.scrollY || 0) / maxScroll, 0, 1);
  }

  function updateCardParallax() {
    if (prefersReducedMotion) return;
    const cards = document.querySelectorAll('.image-card');
    if (window.innerWidth < 640) {
      cards.forEach((card) => card.style.setProperty('--scroll-y', '0px'));
      return;
    }
    const vh = window.innerHeight || 800;

    cards.forEach((card, i) => {
      if (card.closest('.is-filtered-out')) return;
      const rect = card.getBoundingClientRect();
      const centerOffset = (rect.top + rect.height / 2 - vh / 2) / vh;
      const depth = i % 2 === 0 ? -12 : 12;
      const shiftY = clamp(centerOffset * depth, -16, 16);
      card.style.setProperty('--scroll-y', `${shiftY.toFixed(2)}px`);
    });
  }

  function tick() {
    const currentY = window.scrollY || 0;
    const deltaY = currentY - lastScrollY;
    lastScrollY = currentY;

    velocity = lerp(velocity, clamp(deltaY, -45, 45), 0.18);
    smoothProgress = lerp(smoothProgress, getScrollProgress(), 0.2);

    document.documentElement.style.setProperty('--scroll-progress', smoothProgress.toFixed(4));

    if (!prefersReducedMotion) {
      const skew = clamp(-velocity * 0.15, -5.5, 5.5);
      document.documentElement.style.setProperty('--scroll-skew', `${skew.toFixed(2)}deg`);

      marqueeState.forEach((m) => {
        const baseSpeed = m.isHovered() ? 0.025 : 0.095;
        const boost = Math.abs(velocity) * 0.016;
        m.offset += m.dir * (baseSpeed + boost);
        if (m.offset <= -100) m.offset += 100;
        if (m.offset >= 0) m.offset -= 100;
        m.tracks.forEach((t) => {
          t.style.transform = `translate3d(${m.offset.toFixed(3)}%, 0, 0)`;
        });
      });

      updateCardParallax();
    }

    requestAnimationFrame(tick);
  }

  initKineticType();
  initScrollReveals();
  requestAnimationFrame(tick);
})();

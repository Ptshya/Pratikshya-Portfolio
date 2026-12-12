/**
 * Magnetic Cursor, Geometry-Morphing Reticle, Orbital Dock,
 * Context-Aware Shapes, Magnetic Card Matrix & Ripples
 */
(() => {
  'use strict';

  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
  const lerp = (a, b, t) => a + (b - a) * t;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // =========================================================================
  // 1. Portfolio Category Filter & Lightbox (works on all pointer types)
  // =========================================================================
  function initPortfolioFilters() {
    const filterButtons = Array.from(document.querySelectorAll('.filter-pill[data-filter]'));
    const sections = Array.from(document.querySelectorAll('.portfolio-section[data-category]'));
    if (!filterButtons.length || !sections.length) return;

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.filter;
        filterButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        sections.forEach((sec) => {
          const match = filter === 'all' || sec.dataset.category === filter;
          sec.classList.toggle('is-filtered-out', !match);
        });
      });
    });
  }

  function initLightbox() {
    const cards = Array.from(document.querySelectorAll('.image-card'));
    if (!cards.length) return;

    const backdrop = document.createElement('div');
    backdrop.className = 'lightbox-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Artwork preview');
    backdrop.innerHTML = `
      <div class="lightbox-dialog">
        <img class="lightbox-media" src="" alt="">
        <div class="lightbox-meta">
          <div class="lightbox-title"></div>
          <div class="lightbox-controls">
            <button type="button" class="lightbox-btn" data-cursor="circle" data-action="prev" aria-label="Previous artwork">&#8592;</button>
            <button type="button" class="lightbox-btn" data-cursor="circle" data-action="next" aria-label="Next artwork">&#8594;</button>
            <button type="button" class="lightbox-btn" data-cursor="circle" data-action="close" aria-label="Close preview">&#10005;</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const mediaEl = backdrop.querySelector('.lightbox-media');
    const titleEl = backdrop.querySelector('.lightbox-title');
    let currentIndex = 0;

    const getVisibleCards = () =>
      cards.filter((card) => !card.closest('.is-filtered-out'));

    const showIndex = (idx) => {
      const visible = getVisibleCards();
      if (!visible.length) return;
      currentIndex = (idx + visible.length) % visible.length;
      const card = visible[currentIndex];
      const img = card.querySelector('img');
      const label = card.querySelector('.card-overlay span, .card-overlay Span');
      if (img) {
        mediaEl.src = img.currentSrc || img.src;
        mediaEl.alt = img.alt || 'Portfolio artwork';
      }
      titleEl.textContent = label ? label.textContent.trim() : 'Portfolio Work';
    };

    const openCard = (card) => {
      const visible = getVisibleCards();
      const idx = visible.indexOf(card);
      showIndex(idx >= 0 ? idx : 0);
      backdrop.classList.add('is-open');
    };

    const closeModal = () => {
      backdrop.classList.remove('is-open');
    };

    cards.forEach((card) => {
      card.addEventListener('click', () => openCard(card));
    });

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        closeModal();
        return;
      }
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'close') closeModal();
      if (action === 'prev') showIndex(currentIndex - 1);
      if (action === 'next') showIndex(currentIndex + 1);
    });

    document.addEventListener('keydown', (e) => {
      if (!backdrop.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeModal();
      if (e.key === 'ArrowLeft') showIndex(currentIndex - 1);
      if (e.key === 'ArrowRight') showIndex(currentIndex + 1);
    });
  }

  document.querySelectorAll('[data-scroll-top]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  });

  initPortfolioFilters();
  initLightbox();

  // =========================================================================
  // 2. Global & Local Ripples (safe even with reduced motion / touch)
  // =========================================================================
  const rippleLayer = document.createElement('div');
  rippleLayer.className = 'mc-ripple-layer';
  document.body.appendChild(rippleLayer);

  function spawnGlobalRipple(x, y, isEcho = false) {
    if (prefersReducedMotion) return;
    const ring = document.createElement('span');
    ring.className = isEcho ? 'mc-click-ripple is-echo' : 'mc-click-ripple';
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    rippleLayer.appendChild(ring);
    const cleanup = () => ring.remove();
    ring.addEventListener('animationend', cleanup, { once: true });
    setTimeout(cleanup, 950);
  }

  function spawnElementRipple(el, clientX, clientY) {
    if (prefersReducedMotion || !el) return;
    const style = getComputedStyle(el);
    if (style.overflow !== 'hidden') return;
    const rect = el.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.1;
    const ripple = document.createElement('span');
    ripple.className = 'mc-el-ripple';
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${clientX - rect.left}px`;
    ripple.style.top = `${clientY - rect.top}px`;
    el.appendChild(ripple);
    const cleanup = () => ripple.remove();
    ripple.addEventListener('animationend', cleanup, { once: true });
    setTimeout(cleanup, 700);
  }

  if (!hasFinePointer || prefersReducedMotion) {
    document.addEventListener('pointerdown', (e) => {
      spawnGlobalRipple(e.clientX, e.clientY, false);
    });
    return;
  }

  // =========================================================================
  // 3. Magnetic Cursor Engine (Fine Pointer + Motion Enabled)
  // =========================================================================
  document.body.classList.add('has-magnetic-cursor');

  const reticleEl = document.createElement('div');
  reticleEl.className = 'mc-reticle';
  reticleEl.innerHTML = `
    <div class="mc-reticle-orbit"></div>
    <div class="mc-reticle-corners">
      <span></span><span></span><span></span><span></span>
    </div>
    <span class="mc-reticle-label">VIEW</span>
  `;

  const dotEl = document.createElement('div');
  dotEl.className = 'mc-dot';

  document.body.appendChild(reticleEl);
  document.body.appendChild(dotEl);

  const labelEl = reticleEl.querySelector('.mc-reticle-label');

  // Target Selectors mapped to context-aware cursor shapes
  const TARGET_RULES = [
    {
      mode: 'circle',
      selector: '.dock-btn, .logo, .profile-pic, .lightbox-btn, [data-cursor="circle"]',
    },
    {
      mode: 'snap',
      selector:
        '.nav-link, .pill-btn, .filter-pill, .badge, .tag, .status-indicator, .email-link, [data-cursor="snap"]',
    },
    {
      mode: 'view',
      selector: '.image-card, [data-cursor="view"]',
    },
    {
      mode: 'link',
      selector: '.social-card, .text-link, [data-cursor="link"]',
    },
    {
      mode: 'text',
      selector:
        '.hero-title, .bio-lead, .bio-text p, .card-quote, .contact-subtext, .topic, [data-cursor="text"]',
    },
  ];

  // State maps for magnetic targets & matrix cards
  const magStates = new WeakMap();
  const cardStates = new WeakMap();

  const getMagState = (el) => {
    let s = magStates.get(el);
    if (!s) {
      s = { magX: 0, magY: 0, targetX: 0, targetY: 0, dockScale: 1, dockLift: 0, targetScale: 1, targetLift: 0 };
      magStates.set(el, s);
    }
    return s;
  };

  const getCardState = (el) => {
    let s = cardStates.get(el);
    if (!s) {
      s = {
        tiltX: 0,
        tiltY: 0,
        targetTiltX: 0,
        targetTiltY: 0,
        magX: 0,
        magY: 0,
        targetMagX: 0,
        targetMagY: 0,
        waveScale: 1,
        waveZ: 0,
        waveEnd: 0,
      };
      cardStates.set(el, s);
    }
    return s;
  };

  const pointer = {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
    visible: false,
    down: false,
  };

  const reticle = {
    x: pointer.x,
    y: pointer.y,
    w: 34,
    h: 34,
    r: 17,
    scale: 1,
  };

  const dot = {
    x: pointer.x,
    y: pointer.y,
    scale: 1,
  };

  let activeTarget = null;
  let activeMode = 'default';

  function parseRadiusPx(rawRadius, w, h) {
    if (!rawRadius) return 8;
    if (rawRadius.includes('%')) {
      const pct = parseFloat(rawRadius) / 100;
      return Math.min(w, h) * pct;
    }
    const px = parseFloat(rawRadius);
    if (Number.isNaN(px)) return 8;
    return Math.min(px, Math.min(w, h) / 2);
  }

  function isElementVisible(el) {
    if (!el || !el.isConnected) return false;
    if (el.closest('.is-filtered-out')) return false;
    const style = getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
  }

  function collectMagneticElements() {
    return Array.from(
      document.querySelectorAll(
        '.dock-btn, .logo, .profile-pic, .lightbox-btn, .nav-link, .pill-btn, .filter-pill, .badge, .tag, .status-indicator, .email-link, .social-card, [data-cursor="snap"], [data-cursor="circle"]'
      )
    ).filter(isElementVisible);
  }

  function resolvePointerContext() {
    const hovered = document.elementFromPoint(pointer.x, pointer.y);

    // 1. Direct hover check in priority order
    if (hovered) {
      for (const rule of TARGET_RULES) {
        const match = hovered.closest(rule.selector);
        if (match && isElementVisible(match)) {
          return { el: match, mode: rule.mode };
        }
      }
    }

    // 2. Proximity magnetic field check for snap buttons, pills & circular dock icons
    const fieldCandidates = document.querySelectorAll(
      '.dock-btn, .pill-btn, .filter-pill, .nav-link, .lightbox-btn, .email-link, [data-cursor="snap"], [data-cursor="circle"]'
    );
    let bestEl = null;
    let bestMode = 'default';
    let bestDist = Infinity;

    fieldCandidates.forEach((el) => {
      if (!isElementVisible(el)) return;
      const state = getMagState(el);
      const rect = el.getBoundingClientRect();
      const restLeft = rect.left - state.magX;
      const restTop = rect.top - state.magY - state.dockLift;
      const restRight = restLeft + rect.width;
      const restBottom = restTop + rect.height;

      const isCircle = el.matches('.dock-btn, .logo, .profile-pic, .lightbox-btn, [data-cursor="circle"]');
      const pad = isCircle ? 14 : 11;

      if (
        pointer.x >= restLeft - pad &&
        pointer.x <= restRight + pad &&
        pointer.y >= restTop - pad &&
        pointer.y <= restBottom + pad
      ) {
        const cx = restLeft + rect.width / 2;
        const cy = restTop + rect.height / 2;
        const d = Math.hypot(pointer.x - cx, pointer.y - cy);
        if (d < bestDist) {
          bestDist = d;
          bestEl = el;
          bestMode = isCircle ? 'circle' : 'snap';
        }
      }
    });

    if (bestEl) {
      return { el: bestEl, mode: bestMode };
    }

    return { el: null, mode: 'default' };
  }

  function updateOrbitalDock(dock) {
    const buttons = Array.from(dock.querySelectorAll('.dock-btn'));
    if (!buttons.length) return;

    const dockRect = dock.getBoundingClientRect();
    const nearDock =
      pointer.visible &&
      pointer.x >= dockRect.left - 80 &&
      pointer.x <= dockRect.right + 80 &&
      pointer.y >= dockRect.top - 90 &&
      pointer.y <= dockRect.bottom + 50;

    buttons.forEach((btn) => {
      const state = getMagState(btn);
      if (nearDock) {
        const rect = btn.getBoundingClientRect();
        const restCx = rect.left + rect.width / 2 - state.magX;
        const restCy = rect.top + rect.height / 2 - state.magY - state.dockLift;
        const dist = Math.hypot(pointer.x - restCx, pointer.y - restCy);
        const influence = Math.exp(-(dist * dist) / (2 * 62 * 62));
        state.targetScale = 1 + 0.22 * influence;
        state.targetLift = -8 * influence;
      } else {
        state.targetScale = 1;
        state.targetLift = 0;
      }

      state.dockScale = lerp(state.dockScale, state.targetScale, 0.2);
      state.dockLift = lerp(state.dockLift, state.targetLift, 0.2);
      btn.style.setProperty('--dock-scale', state.dockScale.toFixed(4));
      btn.style.setProperty('--dock-lift', `${state.dockLift.toFixed(2)}px`);
    });
  }

  function updateMagneticMatrices() {
    const matrices = document.querySelectorAll('[data-magnetic-matrix]');
    const now = performance.now();

    matrices.forEach((matrix) => {
      if (matrix.closest('.is-filtered-out')) return;
      const cards = Array.from(
        matrix.querySelectorAll('.image-card, .skill-category, .social-card, .highlight-card, .direct-contact-card')
      );
      if (!cards.length) return;

      const mRect = matrix.getBoundingClientRect();
      const nearMatrix =
        pointer.visible &&
        pointer.x >= mRect.left - 140 &&
        pointer.x <= mRect.right + 140 &&
        pointer.y >= mRect.top - 140 &&
        pointer.y <= mRect.bottom + 140;

      cards.forEach((card) => {
        const st = getCardState(card);
        const rect = card.getBoundingClientRect();
        const restCx = rect.left + rect.width / 2 - st.magX;
        const restCy = rect.top + rect.height / 2 - st.magY;

        if (nearMatrix) {
          const dx = pointer.x - restCx;
          const dy = pointer.y - restCy;
          const dist = Math.hypot(dx, dy);
          const isInside =
            pointer.x >= rect.left &&
            pointer.x <= rect.right &&
            pointer.y >= rect.top &&
            pointer.y <= rect.bottom;

          const nx = clamp(dx / (rect.width / 2), -1, 1);
          const ny = clamp(dy / (rect.height / 2), -1, 1);

          if (isInside) {
            st.targetTiltX = -ny * 6.5;
            st.targetTiltY = nx * 6.5;
            st.targetMagX = nx * 6;
            st.targetMagY = ny * 5;
            card.style.setProperty('--spot-x', `${(pointer.x - rect.left).toFixed(1)}px`);
            card.style.setProperty('--spot-y', `${(pointer.y - rect.top).toFixed(1)}px`);
            card.style.setProperty('--spot-opacity', '1');
            card.style.setProperty('--field-opacity', '1');
          } else {
            const fieldRadius = 420;
            const falloff = Math.max(0, 1 - dist / fieldRadius);
            st.targetTiltX = -ny * 2.2 * falloff;
            st.targetTiltY = nx * 2.2 * falloff;
            st.targetMagX = nx * 2.5 * falloff;
            st.targetMagY = ny * 2.5 * falloff;
            card.style.setProperty('--spot-x', `${(pointer.x - rect.left).toFixed(1)}px`);
            card.style.setProperty('--spot-y', `${(pointer.y - rect.top).toFixed(1)}px`);
            card.style.setProperty('--spot-opacity', (falloff * 0.35).toFixed(3));
            card.style.setProperty('--field-opacity', (falloff * 0.7).toFixed(3));
          }
        } else {
          st.targetTiltX = 0;
          st.targetTiltY = 0;
          st.targetMagX = 0;
          st.targetMagY = 0;
          card.style.setProperty('--spot-opacity', '0');
          card.style.setProperty('--field-opacity', '0');
        }

        // Matrix wave decay
        if (st.waveEnd > now) {
          const progress = 1 - (st.waveEnd - now) / 420;
          const pulse = Math.sin(progress * Math.PI);
          st.waveScale = 1 - 0.032 * pulse;
          st.waveZ = -12 * pulse;
        } else {
          st.waveScale = lerp(st.waveScale, 1, 0.2);
          st.waveZ = lerp(st.waveZ, 0, 0.2);
        }

        st.tiltX = lerp(st.tiltX, st.targetTiltX, 0.14);
        st.tiltY = lerp(st.tiltY, st.targetTiltY, 0.14);
        st.magX = lerp(st.magX, st.targetMagX, 0.16);
        st.magY = lerp(st.magY, st.targetMagY, 0.16);

        card.style.setProperty('--tilt-x', `${st.tiltX.toFixed(3)}deg`);
        card.style.setProperty('--tilt-y', `${st.tiltY.toFixed(3)}deg`);
        card.style.setProperty('--mag-x', `${st.magX.toFixed(2)}px`);
        card.style.setProperty('--mag-y', `${st.magY.toFixed(2)}px`);
        card.style.setProperty('--wave-scale', st.waveScale.toFixed(4));
        card.style.setProperty('--wave-z', `${st.waveZ.toFixed(2)}px`);
      });
    });
  }

  function triggerMatrixRipple(clickedCard, originX, originY) {
    const matrix = clickedCard.closest('[data-magnetic-matrix]');
    if (!matrix) return;
    const cards = Array.from(
      matrix.querySelectorAll('.image-card, .skill-category, .social-card, .highlight-card, .direct-contact-card')
    );
    cards.forEach((card) => {
      const rect = card.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dist = Math.hypot(cx - originX, cy - originY);
      const delay = Math.min(260, dist * 0.42);
      setTimeout(() => {
        const st = getCardState(card);
        st.waveEnd = performance.now() + 420;
      }, delay);
    });
  }

  function updateMagneticPulls() {
    const magneticEls = collectMagneticElements();
    magneticEls.forEach((el) => {
      // Skip matrix cards whose magX/magY is driven by updateMagneticMatrices
      if (el.matches('.social-card')) return;

      const state = getMagState(el);
      const isPulled = el === activeTarget && (activeMode === 'snap' || activeMode === 'circle');

      if (isPulled) {
        const rect = el.getBoundingClientRect();
        const restCx = rect.left + rect.width / 2 - state.magX;
        const restCy = rect.top + rect.height / 2 - state.magY - state.dockLift;
        const dx = pointer.x - restCx;
        const dy = pointer.y - restCy;

        const strength = parseFloat(el.dataset.magneticStrength) || (activeMode === 'circle' ? 0.36 : 0.24);
        const maxX = el.matches('.profile-pic') ? 12 : Math.min(15, rect.width * 0.18);
        const maxY = el.matches('.profile-pic') ? 12 : Math.min(11, rect.height * 0.28);

        state.targetX = clamp(dx * strength, -maxX, maxX);
        state.targetY = clamp(dy * strength, -maxY, maxY);
      } else {
        state.targetX = 0;
        state.targetY = 0;
      }

      const ease = isPulled ? 0.22 : 0.13;
      state.magX = lerp(state.magX, state.targetX, ease);
      state.magY = lerp(state.magY, state.targetY, ease);

      if (Math.abs(state.magX) < 0.02) state.magX = 0;
      if (Math.abs(state.magY) < 0.02) state.magY = 0;

      el.style.setProperty('--mag-x', `${state.magX.toFixed(2)}px`);
      el.style.setProperty('--mag-y', `${state.magY.toFixed(2)}px`);
    });
  }

  function setReticleClass(mode) {
    reticleEl.classList.toggle('is-snap', mode === 'snap');
    reticleEl.classList.toggle('is-circle', mode === 'circle');
    reticleEl.classList.toggle('is-view', mode === 'view');
    reticleEl.classList.toggle('is-text', mode === 'text');
    reticleEl.classList.toggle('is-link', mode === 'link');
    dotEl.classList.toggle('is-snap', mode === 'snap' || mode === 'circle');
    dotEl.classList.toggle('is-hidden', mode === 'view' || mode === 'text');
  }

  function tick() {
    if (pointer.visible) {
      const ctx = resolvePointerContext();
      activeTarget = ctx.el;
      activeMode = ctx.mode;
    } else {
      activeTarget = null;
      activeMode = 'default';
    }

    document.querySelectorAll('.orbital-dock').forEach(updateOrbitalDock);
    updateMagneticPulls();
    updateMagneticMatrices();

    if (pointer.visible) {
      let targetX = pointer.x;
      let targetY = pointer.y;
      let targetW = 34;
      let targetH = 34;
      let targetR = 17;
      let posEase = 0.18;
      let sizeEase = 0.2;

      if (activeTarget && (activeMode === 'snap' || activeMode === 'circle')) {
        const rect = activeTarget.getBoundingClientRect();
        targetX = rect.left + rect.width / 2;
        targetY = rect.top + rect.height / 2;

        if (activeMode === 'circle') {
          const diameter = Math.max(rect.width, rect.height);
          targetW = diameter;
          targetH = diameter;
          targetR = diameter / 2;
        } else {
          targetW = rect.width;
          targetH = rect.height;
          targetR = parseRadiusPx(getComputedStyle(activeTarget).borderTopLeftRadius, targetW, targetH);
        }
        posEase = 0.28;
        sizeEase = 0.26;
      } else if (activeTarget && activeMode === 'link') {
        if (activeTarget.matches('.social-card')) {
          const rect = activeTarget.getBoundingClientRect();
          targetX = rect.left + rect.width / 2;
          targetY = rect.top + rect.height / 2;
          targetW = rect.width;
          targetH = rect.height;
          targetR = parseRadiusPx(getComputedStyle(activeTarget).borderTopLeftRadius, targetW, targetH);
          posEase = 0.25;
          sizeEase = 0.24;
        } else {
          targetW = 46;
          targetH = 26;
          targetR = 13;
        }
      } else if (activeTarget && activeMode === 'view') {
        targetW = 76;
        targetH = 76;
        targetR = 38;
        labelEl.textContent = activeTarget.dataset.cursorLabel || 'VIEW';
        posEase = 0.2;
        sizeEase = 0.22;
      } else if (activeTarget && activeMode === 'text') {
        const lineH = parseFloat(getComputedStyle(activeTarget).lineHeight) || 32;
        targetW = 4;
        targetH = clamp(lineH * 0.92, 24, 52);
        targetR = 2;
        posEase = 0.32;
        sizeEase = 0.28;
      }

      setReticleClass(activeMode);

      reticle.x = lerp(reticle.x, targetX, posEase);
      reticle.y = lerp(reticle.y, targetY, posEase);
      reticle.w = lerp(reticle.w, targetW, sizeEase);
      reticle.h = lerp(reticle.h, targetH, sizeEase);
      reticle.r = lerp(reticle.r, targetR, sizeEase);
      reticle.scale = lerp(reticle.scale, pointer.down ? 0.93 : 1, 0.28);

      dot.x = lerp(dot.x, pointer.x, 0.55);
      dot.y = lerp(dot.y, pointer.y, 0.55);
      dot.scale = lerp(dot.scale, pointer.down ? 0.65 : 1, 0.3);

      reticleEl.style.width = `${reticle.w.toFixed(2)}px`;
      reticleEl.style.height = `${reticle.h.toFixed(2)}px`;
      reticleEl.style.borderRadius = `${reticle.r.toFixed(2)}px`;
      reticleEl.style.transform = `translate3d(${(reticle.x - reticle.w / 2).toFixed(2)}px, ${(
        reticle.y -
        reticle.h / 2
      ).toFixed(2)}px, 0) scale(${reticle.scale.toFixed(3)})`;

      dotEl.style.transform = `translate3d(${(dot.x - 3.5).toFixed(2)}px, ${(dot.y - 3.5).toFixed(
        2
      )}px, 0) scale(${dot.scale.toFixed(3)})`;
    }

    requestAnimationFrame(tick);
  }

  // Pointer Events
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (!pointer.visible) {
        pointer.visible = true;
        reticle.x = pointer.x;
        reticle.y = pointer.y;
        dot.x = pointer.x;
        dot.y = pointer.y;
        reticleEl.classList.add('is-visible');
        dotEl.classList.add('is-visible');
      }
    },
    { passive: true }
  );

  const hideCursor = () => {
    pointer.visible = false;
    pointer.down = false;
    reticleEl.classList.remove('is-visible');
    dotEl.classList.remove('is-visible');
    activeTarget = null;
    activeMode = 'default';
  };

  document.documentElement.addEventListener('mouseleave', hideCursor);
  window.addEventListener('blur', hideCursor);

  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    pointer.down = true;
    spawnGlobalRipple(e.clientX, e.clientY, false);

    if (activeTarget) {
      spawnElementRipple(activeTarget, e.clientX, e.clientY);
      if (activeMode === 'snap' || activeMode === 'circle' || activeMode === 'view') {
        setTimeout(() => spawnGlobalRipple(e.clientX, e.clientY, true), 65);
      }
    }

    const matrixCard = e.target.closest(
      '.image-card, .skill-category, .social-card, .highlight-card, .direct-contact-card'
    );
    if (matrixCard) {
      triggerMatrixRipple(matrixCard, e.clientX, e.clientY);
    }
  });

  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });

  requestAnimationFrame(tick);
})();

/* Reveal the workshop photos together with their captions. */
(() => {
  'use strict';
  const G = window.G || {};
  const row = document.querySelector('[data-arcade]');
  if (!row || !('IntersectionObserver' in window)) return;
  const arches = Array.from(row.querySelectorAll('.arch'));

  /* ---------- lightbox on a phone: the 800px copies of the full photos (build/images.py, RESPONSIVE_WIDTHS) ---------- */
  if (matchMedia('(max-width: 640px)').matches) {
    row.querySelectorAll('a[data-lightbox]').forEach((a) => a.setAttribute('href', a.getAttribute('href').replace(/\.webp$/, '-800.webp')));
  }

  /* ---------- lights on (without JS or with reduced motion the windows are simply lit) ---------- */
  if (!G.reducedMotion) {
    row.classList.add('is-dark');
    const wake = new IntersectionObserver((entries) => {
      if (!entries.some((en) => en.isIntersecting)) return;
      wake.disconnect();
      row.classList.add('is-waking');
      row.classList.remove('is-dark');
      // the stagger delay is only for this first sequence: hover must answer at once afterwards
      const step = parseFloat(getComputedStyle(row).getPropertyValue('--arch-step')) || 330;
      setTimeout(() => row.classList.remove('is-waking'), arches.length * step + 1400);
    }, { threshold: 0.3 });
    wake.observe(row);
  }
})();

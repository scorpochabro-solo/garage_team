window.GARAGE_LOCAL_CATALOG = true;
/* ============================================================
   core: helpers, header, mobile menu, reveal, modals, toast, phone mask
   ============================================================ */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const G = (window.G = window.G || {});
  G.$ = $; G.$$ = $$;
  G.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  G.canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- header ---------- */
  const header = $('[data-header]');
  const onScroll = () => { if (header) header.classList.toggle('is-scrolled', window.scrollY > 24); };
  addEventListener('scroll', onScroll, { passive: true });
  // Initial layout and restored scroll position are ready on pageshow, including back/forward.
  addEventListener('pageshow', onScroll);

  /* ---------- mobile menu ---------- */
  const burger = $('.burger');
  const menu = $('#mobile-menu');
  if (burger && menu) {
    const setOpen = (open) => {
      burger.setAttribute('aria-expanded', String(open));
      menu.classList.toggle('is-open', open);
      document.body.classList.toggle('no-scroll', open);
      document.body.classList.toggle('is-menu-open', open);   // hides the fixed mobile bar: the menu has its own call buttons
    };
    burger.addEventListener('click', () => setOpen(burger.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', (e) => { if (e.target.closest('a, button')) setOpen(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
    addEventListener('resize', () => { if (innerWidth > 1100) setOpen(false); }, { passive: true });
  }

  /* ---------- side index: open next to the content on wide screens, collapsed under it on phones ---------- */
  const sideIndex = $('[data-side-index]');
  if (sideIndex) {
    const wide = matchMedia('(min-width: 1001px)');
    const sync = () => { sideIndex.open = wide.matches; };
    sync();
    if (wide.addEventListener) wide.addEventListener('change', sync); else wide.addListener(sync);
    // next to the content the list is always shown: its title is a heading there, not a toggle
    sideIndex.querySelector('summary').addEventListener('click', (e) => { if (wide.matches) e.preventDefault(); });
  }

  /* ---------- active nav ---------- */
  const BASE = (document.documentElement.dataset.base || '').replace(/\/$/, '');
  const path = location.pathname.replace(new RegExp('^' + BASE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), '') || '/';
  $$('.nav__link, .mobile-menu__link').forEach((a) => {
    const href = (a.getAttribute('href') || '').replace(new RegExp('^' + BASE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), '');
    if (href === '/' || href === '') return;
    const base = href.replace(/\/$/, '').replace(/\.html$/, '');
    const cur = path.replace(/\/$/, '').replace(/\.html$/, '');
    if (base && (cur === base || cur.startsWith(base + '/'))) a.classList.add('is-active');
  });

  /* ---------- scroll reveal ---------- */
  const revealEls = $$('.reveal');
  if (revealEls.length) {
    if (G.reducedMotion || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-in'));
    } else {
      const io = new IntersectionObserver((entries) => {
        // Use the observer's layout snapshot. An initial synchronous read forces the entire
        // service page to be laid out while the rest of the form code is still starting up.
        for (const en of entries) {
          if (en.isIntersecting || en.boundingClientRect.top <= innerHeight) {
            en.target.classList.add('is-in');
            io.unobserve(en.target);
          } else {
            en.target.classList.add('is-waiting');
          }
        }
      }, { rootMargin: '0px 0px 80px 0px', threshold: 0 });
      revealEls.forEach(el => io.observe(el));
      // If the visitor arrived at an anchor, unhide its surroundings even after a late reflow.
      const sweep = () => revealEls
        .filter(el => !el.classList.contains('is-in') && el.getBoundingClientRect().top < innerHeight + 120)
        .forEach(el => el.classList.add('is-in'));
      setTimeout(sweep, 1200);
      addEventListener('load', () => setTimeout(sweep, 300));
    }
  }

  /* ---------- looping decorations (ticker, scroll hint) tick on every frame even when scrolled away: pause them off screen ---------- */
  const loops = $$('.ticker, .hero__scroll');
  if (loops.length && 'IntersectionObserver' in window) {
    const idle = new IntersectionObserver((entries) => entries.forEach((en) => en.target.classList.toggle('is-offscreen', !en.isIntersecting)));
    loops.forEach((el) => idle.observe(el));
  }

  /* ---------- count-up ---------- */
  const counters = $$('[data-countup]');
  if (counters.length) {
    const run = (el) => {
      const end = Number(el.dataset.countup);
      if (G.reducedMotion || !Number.isFinite(end)) { el.textContent = el.dataset.countup; return; }
      // the markup holds the final number: its width is kept while counting, otherwise a narrow fact card re-wrapped
      // «360 дн.» on every other frame and the whole first screen jumped (layout shift 0.2–0.6 at 1180–1300 px)
      el.style.display = 'inline-block';
      el.style.minWidth = `${el.getBoundingClientRect().width}px`;
      const dur = 1400; const t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - p, 3);
        el.textContent = String(Math.round(end * e));
        if (p < 1) requestAnimationFrame(step);
        else el.style.minWidth = '';   // the final number has that width anyway; a later resize must not keep it
      };
      requestAnimationFrame(step);
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { run(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.5 });
    // the width is measured in the real font: start once the web fonts are in (a failed font does not block it)
    const fontsIn = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fontsIn.catch(() => {}).then(() => counters.forEach((el) => io.observe(el)));
  }

  /* ---------- hero parallax ---------- */
  const heroPhoto = $('.hero__photo');
  if (heroPhoto && G.canHover && !G.reducedMotion) {
    let raf = 0;
    addEventListener('mousemove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        const x = (e.clientX / innerWidth - 0.5) * 14; const y = (e.clientY / innerHeight - 0.5) * 10;
        heroPhoto.style.transform = `scale(1.06) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        raf = 0;
      });
    }, { passive: true });
  }

  /* ---------- modals ---------- */
  G.openModal = (id, preset) => {
    const dlg = $('#modal-' + id);
    if (!dlg) return;
    if (preset) { Object.entries(preset).forEach(([k, v]) => { const f = dlg.querySelector(`[name="${k}"]`); if (f) f.value = v; }); }
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else { dlg.setAttribute('open', ''); }
    // with a mouse the cursor goes straight to the first field; on a phone that would throw the keyboard over the form
    // before it is read, so there the dialog keeps its own focus on the close button and the visitor taps a field
    const first = dlg.querySelector('input:not([type=hidden]):not([disabled]), select, textarea');
    if (first && G.canHover) setTimeout(() => first.focus(), 60);
  };
  G.closeModal = (dlg) => { if (!dlg) return; if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open'); };
  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-modal]');
    if (opener) {
      e.preventDefault();
      let preset = null;
      if (opener.dataset.preset) { try { preset = JSON.parse(opener.dataset.preset); } catch (_) { preset = null; } }
      G.openModal(opener.dataset.modal, preset);
      return;
    }
    const closer = e.target.closest('[data-close]');
    if (closer) { G.closeModal(closer.closest('dialog')); return; }
    if (e.target instanceof HTMLDialogElement) G.closeModal(e.target); // backdrop click
  });

  /* ---------- toast ---------- */
  let toastTimer = 0;
  G.toast = (msg, type = 'ok') => {
    let t = $('.toast');
    if (!t) { t = document.createElement('div'); t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.className = 'toast toast--' + type;
    t.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${type === 'ok' ? 'check' : 'hazard'}"/></svg><span></span>`;
    t.querySelector('span').textContent = msg;
    requestAnimationFrame(() => t.classList.add('is-visible'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-visible'), 4500);
  };

  /* ---------- phone mask ---------- */
  G.formatPhone = (raw) => {
    let d = String(raw).replace(/\D/g, '');
    if (!d) return '';
    if (d[0] === '8') d = '7' + d.slice(1);
    if (d[0] !== '7') d = '7' + d;
    d = d.slice(0, 11);
    let out = '+7';
    if (d.length > 1) out += ' (' + d.slice(1, 4);
    if (d.length >= 4) out += ') ' + d.slice(4, 7);
    if (d.length >= 7) out += '-' + d.slice(7, 9);
    if (d.length >= 9) out += '-' + d.slice(9, 11);
    return out;
  };
  G.validPhone = (v) => String(v).replace(/\D/g, '').length === 11;
  G.maskPhone = (input) => {
    input.setAttribute('inputmode', 'tel');
    input.addEventListener('input', (event) => {
      // Paste/autofill may insert a complete number after the prefix added by focus.
      const added = (event.data || '').replace(/\D/g, '');
      const digits = input.value.replace(/\D/g, '');
      const pasted = /^[78]\d{10}$/.test(added);
      const duplicatePrefix = !added && /^7[78]\d{10}$/.test(digits);
      input.value = G.formatPhone(pasted ? added : duplicatePrefix ? digits.slice(1) : digits);
    });
    input.addEventListener('focus', () => { if (!input.value) input.value = '+7 ('; });
    input.addEventListener('blur', () => { if (input.value === '+7 (' || input.value === '+7') input.value = ''; });
  };
  $$('input[data-phone]').forEach(G.maskPhone);

  /* ---------- field validation helpers ---------- */
  let errorCount = 0;
  G.setError = (input, on) => {
    const field = input.closest('.field');
    if (field) field.classList.toggle('is-error', !!on);
    const error = field?.querySelector('.field__error');
    if (error) {
      if (!error.id) error.id = 'field-error-' + (++errorCount);
      const ids = new Set((input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
      if (on) ids.add(error.id); else ids.delete(error.id);
      if (ids.size) input.setAttribute('aria-describedby', [...ids].join(' '));
      else input.removeAttribute('aria-describedby');
    }
    input.setAttribute('aria-invalid', on ? 'true' : 'false');
  };
  G.clearErrorsOnInput = (root) => {
    $$('input, select, textarea', root).forEach((el) => {
      el.addEventListener('input', () => G.setError(el, false));
      el.addEventListener('change', () => G.setError(el, false));
    });
  };

  /* ---------- generic POST ---------- */
  G.postForm = async (form) => {
    const body = new FormData(form);
    const action = form.getAttribute('action') || location.pathname;
    const res = await fetch(action, { method: 'POST', body, headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' }, credentials: 'same-origin' });
    if (!res.ok || res.redirected) throw new Error('HTTP ' + res.status);
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('json')) {
      const data = await res.json();
      if (!data || typeof data !== 'object') throw new Error('invalid_response');
      const created = data.data || data;
      const hasId = (typeof created.id === 'string' && created.id.trim() !== '') ||
        (typeof created.id === 'number' && created.id > 0);
      if (data.error || created.error || data.success === false || created.success === false ||
          data.ok === false || created.ok === false || (data.success !== true && !hasId)) {
        throw new Error('invalid_response');
      }
      return data;
    }
    throw new Error('invalid_response');
  };

  /* ---------- copyright year ---------- */
  $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
})();

/* Optional first-party events. No network, identifiers, full URLs, visitor input or replay.
   The collector, if ever enabled, must subscribe to the fixed gt:metric payload only. */
(() => {
  'use strict';
  const panel = document.querySelector('[data-metrics]');
  if (!panel) return;
  const status = panel.querySelector('[role=status]');
  const allow = panel.querySelector('[data-allow]');
  const decline = panel.querySelector('[data-decline]');
  const G = window.G;
  const key = 'garage.metrics.v1';
  const blocked = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
  const aliases = new Map([
    ['google','google'], ['yandex','yandex'], ['ya','yandex'], ['yandex_maps','yandex_maps'],
    ['google_maps','google_maps'], ['2gis','2gis'], ['vk','vk'], ['vkontakte','vk'],
    ['chatgpt.com','chatgpt'], ['chatgpt','chatgpt'], ['perplexity','perplexity'],
    ['gemini','gemini'], ['bing','bing'], ['alice','alice'], ['claude','claude']
  ]);
  const sites = new Map([
    ['maps.google.com','google_maps'], ['maps.yandex.ru','yandex_maps'], ['2gis.ru','2gis'],
    ['alice.yandex.ru','alice'], ['yandex.ru','yandex'], ['ya.ru','yandex'], ['yandex.com','yandex'],
    ['gemini.google.com','gemini'], ['google.com','google'], ['google.ru','google'],
    ['vk.com','vk'], ['vk.ru','vk'], ['chatgpt.com','chatgpt'], ['perplexity.ai','perplexity'],
    ['claude.ai','claude'], ['bing.com','bing']
  ]);
  const sources = new Set([...sites.values(), 'unknown']);
  const names = new Set(['page_view','request_click','callback_click','service_click','plan_choice',
    'phone_click','email_click','vk_click','route_click','phone_copy','address_copy','vcard_click',
    'request_start','callback_start','request_accepted','callback_accepted']);
  const validPath = p => typeof p === 'string' && /^\/(?:[a-z0-9_-]+\/)*(?:[a-z0-9_-]+\.html)?$/.test(p);
  // This value is fixed by the generator. Neither location.pathname nor an arbitrary referrer is emitted.
  const path = panel.dataset.metrics;
  if (!validPath(path)) return;
  const source = () => {
    const tag = new URLSearchParams(location.search).get('utm_source');
    if (tag) return aliases.get(tag.toLowerCase()) || 'unknown';
    try {
      const url = new URL(document.referrer);
      if (url.origin === location.origin) return 'internal';
      for (const [site, category] of sites) {
        if (url.hostname === site || url.hostname.endsWith('.' + site)) return category;
      }
    } catch (_) { /* Missing referrers do not prove direct traffic. */ }
    return 'unknown';
  };
  let session = null;
  let started = new WeakSet();
  const read = () => {
    try {
      const s = JSON.parse(sessionStorage.getItem(key));
      if (s && s.allowed === true && sources.has(s.first) && sources.has(s.last)) return s;
    } catch (_) { /* No persistent choice in this tab. */ }
    return null;
  };
  const emit = name => {
    if (!session || blocked() || !names.has(name)) return;
    const detail = Object.freeze({event:name, first_source:session.first, source:session.last, page:path});
    window.dispatchEvent(new CustomEvent('gt:metric', {detail}));
  };
  G.metric = emit;
  const configure = (yes, saved = null) => {
    session = null;
    started = new WeakSet();
    if (yes && !blocked()) {
      const origin = source();
      const last = origin === 'internal' ? (saved?.last || 'unknown') : origin;
      session = {allowed:true, first:saved?.first || last, last};
    }
    let message = session ? 'Статистика включена в этой вкладке.' : 'Статистика выключена.';
    try {
      if (session) sessionStorage.setItem(key, JSON.stringify(session));
      else if (sessionStorage.getItem(key)) sessionStorage.removeItem(key);
    } catch (_) {
      if (session) message = 'Статистика включена до перехода на другую страницу.';
    }
    allow.disabled = blocked() || !!session;
    status.textContent = blocked() ? 'Статистика выключена по настройкам браузера.' : message;
    if (session) emit('page_view');
  };
  panel.hidden = false;
  const initial = blocked() ? null : read();
  configure(!!initial, initial);
  allow.addEventListener('click', e => { if (e.isTrusted) configure(true); });
  decline.addEventListener('click', () => configure(false));
  addEventListener('pageshow', event => {
    if (event.persisted) {
      const saved = read();
      configure(!!saved, saved);
    }
  });
  const start = event => {
    if (!session || !event.isTrusted) return;
    const form = event.target.closest('form[data-rq], #modal-call form');
    if (!form || started.has(form)) return;
    started.add(form);
    emit(form.matches('[data-rq]') ? 'request_start' : 'callback_start');
  };
  document.addEventListener('input', start, true);
  document.addEventListener('change', start, true);
  document.addEventListener('click', event => {
    if (!session || !event.isTrusted) return;
    const a = event.target.closest('a,button');
    if (!a) return;
    if (a.matches('[href^="tel:"]')) emit('phone_click');
    else if (a.matches('[href^="mailto:"]')) emit('email_click');
    else if (a.matches('[href^="https://vk.com/"]')) emit('vk_click');
    else if (a.matches('.oc-go__btn--main,.map__label')) emit('route_click');
    else if (a.matches('[data-modal="call"]')) emit('callback_click');
    else if (a.matches('[href="#request"],[href$="/call/request/"]')) emit('request_click');
    else if (a.matches('[href*="/services/"]')) emit('service_click');
    else if (a.matches('.service-plan__choice')) emit('plan_choice');
    else if (a.matches('[data-oc-vcard]')) emit('vcard_click');
  }, true);
})();

/* ============================================================
   horizontal sliders (scroll-snap + drag) and lightbox
   ============================================================ */
(() => {
  'use strict';
  const G = window.G || {};

  /* ---------- sliders ---------- */
  document.querySelectorAll('[data-slider]').forEach((slider) => {
    const track = slider.querySelector('.slider__track');
    if (!track) return;
    // the arrows sit in the section heading, outside the slider, and name their track with aria-controls
    const control = (sel) => (track.id && document.querySelector(`${sel}[aria-controls="${track.id}"]`)) || slider.querySelector(sel);
    const prev = control('[data-prev]');
    const next = control('[data-next]');
    const behavior = G.reducedMotion ? 'auto' : 'smooth';
    const EDGE = 2;   // px of rounding slack at both ends
    // a page is the set of fully visible cards: "next" brings the first cut-off card to the left edge,
    // "prev" goes back until the current first card becomes the last visible one
    const starts = () => {
      const left = track.getBoundingClientRect().left - track.scrollLeft;
      return Array.from(track.children, (el) => {
        const r = el.getBoundingClientRect();
        return { start: r.left - left, end: r.right - left };
      });
    };
    const maxLeft = () => track.scrollWidth - track.clientWidth;
    const go = (dir) => {
      const x = track.scrollLeft;
      const cards = starts();
      let target;
      if (dir > 0) {
        const cut = cards.find((c) => c.end > x + track.clientWidth + EDGE);
        target = cut ? cut.start : maxLeft();
      } else {
        const back = cards.find((c) => c.start >= x - track.clientWidth - EDGE);
        target = back && back.start < x - EDGE ? back.start : 0;
      }
      track.scrollTo({ left: Math.max(0, Math.min(target, maxLeft())), behavior });
    };
    if (prev) prev.addEventListener('click', () => go(-1));
    if (next) next.addEventListener('click', () => go(1));
    const update = () => {
      const end = maxLeft();
      const left = track.scrollLeft;
      if (prev) prev.disabled = end <= EDGE || left <= EDGE;
      if (next) next.disabled = end <= EDGE || left >= end - EDGE;
    };
    track.addEventListener('scroll', update, { passive: true });
    // ResizeObserver also delivers the initial dimensions, after layout.
    if ('ResizeObserver' in window) new ResizeObserver(update).observe(track);
    else {
      addEventListener('resize', update, { passive: true });
      update();
    }

    let down = false, startX = 0, startLeft = 0, moved = false;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return;
      down = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
      track.classList.add('is-dragging');
    });
    addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      track.scrollLeft = startLeft - dx;
    });
    addEventListener('pointerup', () => { if (!down) return; down = false; track.classList.remove('is-dragging'); });
    track.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  });

  /* ---------- lightbox ---------- */
  const links = Array.from(document.querySelectorAll('a[data-lightbox]'));
  const dlg = document.getElementById('lightbox');
  if (!links.length || !dlg || typeof dlg.showModal !== 'function') return;
  const img = dlg.querySelector('.lightbox__img');
  const counter = dlg.querySelector('.lightbox__count');
  const groups = {};
  links.forEach((l) => { (groups[l.dataset.lightbox] = groups[l.dataset.lightbox] || []).push(l); });
  let group = [];
  let idx = 0;
  const show = (i) => {
    if (!group.length) return;
    idx = (i + group.length) % group.length;
    const l = group[idx];
    img.src = l.getAttribute('href');
    const thumb = l.querySelector('img');
    img.alt = thumb && thumb.alt ? thumb.alt : 'Фото работ автотехцентра Гараж';
    counter.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(group.length).padStart(2, '0')}`;
  };
  links.forEach((l) => l.addEventListener('click', (e) => {
    e.preventDefault();
    group = groups[l.dataset.lightbox];
    show(group.indexOf(l));
    if (!dlg.open) dlg.showModal();
  }));
  dlg.querySelector('[data-prev]').addEventListener('click', () => show(idx - 1));
  dlg.querySelector('[data-next]').addEventListener('click', () => show(idx + 1));
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(idx - 1);
    if (e.key === 'ArrowRight') show(idx + 1);
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.classList.contains('lightbox__stage')) dlg.close(); });
  let tx = 0;
  dlg.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
  dlg.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 40) show(dx < 0 ? idx + 1 : idx - 1);
  }, { passive: true });
  dlg.addEventListener('close', () => { img.removeAttribute('src'); });
})();

/* ============================================================
   request form (3 steps), callback modal, login modal
   Backend endpoints are the same as on the current garage.team:
   POST /call/request, POST /call, POST /findcar/requestmodels/id/<brand>,
   POST /findcar/requestsizes/, POST /login/popup, /email/lostpass, /sms/lostpass
   ============================================================ */
(() => {
  'use strict';
  const G = window.G || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const required = (fields) => {
    let ok = true;
    fields.forEach((f) => {
      if (!f || f.closest('[hidden]') || f.disabled) return;
      let bad;
      if (f.type === 'checkbox') bad = !f.checked;
      else if (f.tagName === 'SELECT') bad = !f.value || f.value === '-1';
      else if (f.dataset.phone !== undefined) bad = !G.validPhone(f.value);
      else bad = !f.value.trim();
      if (bad) ok = false;
      G.setError(f, bad);
    });
    return ok;
  };

  // Display a readable label but submit only the matched catalogue ID.
  const aliases = {
    BMW: 'бмв', Mercedes: 'мерседес мерс mercedesbenz', Audi: 'ауди', Volkswagen: 'фольксваген фольц vw',
    Toyota: 'тойота тоёта', Lexus: 'лексус', Porsche: 'порше порш', Volvo: 'вольво', Nissan: 'ниссан нисан',
    Hyundai: 'хендай хундай хёндай хенде', Kia: 'киа кия', Skoda: 'шкода', Renault: 'рено', Mazda: 'мазда',
    Honda: 'хонда', Mitsubishi: 'митсубиси мицубиси', Ford: 'форд', Chevrolet: 'шевроле', Chery: 'чери',
    Haval: 'хавал хавейл', Geely: 'джили', Subaru: 'субару', Infiniti: 'инфинити', ВАЗ: 'лада lada vaz'
  };
  const keyOf = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[\s.-]/g, '').replace(/[авекмнорстух]/g,
    c => 'abekmhopctyx'['авекмнорстух'.indexOf(c)]);

  function picker(input, onChange, isBrand = false) {
    const list = input.parentElement.querySelector('[role=listbox]');
    const id = input.parentElement.querySelector('input[type="hidden"]');
    const hint = input.placeholder;
    let items = [], matches = [], active = -1;
    const close = () => {
      active = -1;
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    };
    const reset = (rows = [], placeholder = hint) => {
      close();
      input.value = '';
      id.value = '-1';
      input.disabled = !rows.length;
      input.placeholder = placeholder;
      G.setError(input, false);
      items = rows.map(row => {
        const synonyms = isBrand && aliases[row.name] ? aliases[row.name].split(' ') : [];
        return { row, keys: [row.name, ...synonyms].map(keyOf) };
      });
    };
    const set = item => {
      const value = item ? String(item.row.id) : '-1';
      if (id.value === value) return;
      id.value = value;
      onChange?.(item?.row);
    };
    const choose = item => {
      input.value = item.row.name;
      G.setError(input, false);
      close();
      set(item);
    };
    const highlight = index => {
      if (active >= 0) list.children[active].setAttribute('aria-selected', 'false');
      active = index;
      const option = list.children[index];
      option.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', option.id);
      if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
      else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
    };
    const suggest = () => {
      const key = keyOf(input.value);
      close();
      if (!key && (isBrand || input.id === 'tecdoc_car_model')) return;
      const starts = item => item.keys.some(k => k.startsWith(key));
      matches = items.filter(item => item.keys.some(k => k.includes(key)))
        .sort((a, b) => Number(starts(b)) - Number(starts(a)));
      list.replaceChildren();
      for (const [i, item] of matches.entries()) {
        const el = document.createElement('div');
        el.id = list.id + '_' + i;
        el.dataset.carId = item.row.id;
        el.setAttribute('role', 'option');
        el.setAttribute('aria-selected', 'false');
        el.textContent = item.row.name;
        if (Number(item.row.year_start)) {
          const years = document.createElement('small');
          years.textContent = item.row.year_start + '–' + (Number(item.row.year_end) || 'н. в.');
          el.append(years);
        }
        el.addEventListener('click', () => choose(item));
        list.append(el);
      }
      if (!matches.length) {
        const empty = document.createElement('div');
        empty.setAttribute('role', 'status');
        empty.textContent = input.getAttribute('aria-required') === 'true'
          ? 'Нет совпадений. Проверьте ввод или укажите автомобиль вручную.'
          : 'Нет в списке. Передадим менеджеру ваш вариант.';
        list.append(empty);
      }
      list.hidden = false;
      list.scrollTop = 0;
      input.setAttribute('aria-expanded', 'true');
    };
    list.addEventListener('mousedown', e => e.preventDefault());
    input.addEventListener('input', () => {
      const key = keyOf(input.value);
      const exact = items.filter(item => item.keys.includes(key));
      set(exact.length === 1 ? exact[0] : null);
      suggest();
    });
    input.addEventListener('focus', suggest);
    input.addEventListener('click', () => { if (list.hidden) suggest(); });
    input.addEventListener('blur', () => {
      const item = items.find(item => String(item.row.id) === id.value);
      if (item) input.value = item.row.name;
      close();
    });
    input.addEventListener('keydown', e => {
      if (e.isComposing) return;
      if (e.key === 'Escape') close();
      if (e.key === 'Enter') {
        e.preventDefault();
        if (!list.hidden && matches.length) choose(matches[active < 0 ? 0 : active]);
      }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      if (list.hidden) suggest();
      if (list.hidden || !matches.length) return;
      e.preventDefault();
      highlight(e.key === 'ArrowDown' ? (active + 1) % matches.length : (active <= 0 ? matches.length : active) - 1);
    });
    return { reset, valid() {
      const valid = id.value !== '-1';
      if (!input.disabled) G.setError(input, !valid);
      return valid;
    } };
  }

  const postJSON = async (url, params) => {
    const res = await fetch(url, { method: 'POST', body: params ? new URLSearchParams(params) : undefined, headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' }, credentials: 'same-origin' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  };

  // Update only the line added by the helper. Notes and the preferred time belong to the visitor.
  function servicePlan(form, task) {
    const plan = $('[data-plan]');
    const topic = $('[data-rq-topic]', form);
    if (!topic) return;
    const service = task.defaultValue;
    let selected = '';
    const choices = plan ? $$('.service-plan__choice', plan) : [];
    const info = plan && $('[data-plan-info]', plan);
    const prompt = info?.textContent;
    const refresh = () => {
      const lines = task.value.split('\n');
      if (!lines.includes(selected)) selected = '';
      for (const choice of choices) choice.setAttribute('aria-pressed', String(choice.textContent === selected));
      if (info) info.textContent = selected ? 'Добавлено в заявку. На втором шаге текст можно изменить.' : prompt;
      topic.textContent = [service, selected].filter(v => v && lines.includes(v)).join(' · ');
      topic.hidden = !topic.textContent;
      // A call request is separate. Never copy a private note, mileage or VIN to it.
      $$('[data-modal="call"]').forEach(button => {
        button.dataset.preset = JSON.stringify({message: [service, selected].filter(Boolean).join('\n')});
      });
    };
    for (const choice of choices) choice.addEventListener('click', () => {
      if (form.getAttribute('aria-busy') === 'true') return;
      const lines = task.value ? task.value.split('\n') : [];
      const index = selected ? lines.indexOf(selected) : -1;
      if (index >= 0) lines.splice(index, 1);
      const next = choice.textContent;
      selected = next === selected ? '' : next;
      if (selected && !lines.includes(selected)) lines.push(selected);
      task.value = lines.join('\n');
      task.dispatchEvent(new Event('input', { bubbles: true }));
    });
    // Reserve the controls' space before the bundle loads. The no-script version uses the phone.
    for (const choice of choices) choice.disabled = false;
    task.addEventListener('input', refresh);
    refresh();
  }

  /* ---------- request form ---------- */
  $$('[data-rq]').forEach((form) => {
    const steps = $$('.step', form);
    const panels = $$('.rq__panel', form);
    const modeInput = $('input[name="request_part[select_car_type]"]', form);
    const selectMode = $('[data-mode="select"]', form);
    const textMode = $('[data-mode="text"]', form);
    const brand = $('#tecdoc_car_brand', form);
    const model = $('#tecdoc_car_model', form);
    const year = $('#tecdoc_car_year', form);
    const type = $('#tecdoc_car_type', form);
    const alertBox = $('[data-alert]', form);
    const success = $('[data-success]', form);
    const task = $('#request_what', form);
    const topic = $('[data-rq-topic]', form);
    let current = 1;
    let focusTimer;

    G.clearErrorsOnInput(form);
    servicePlan(form, task);

    const show = (n, initial = false) => {
      current = n;
      clearTimeout(focusTimer);
      panels.forEach((p) => p.classList.toggle('is-active', Number(p.dataset.panel) === n));
      steps.forEach((s) => {
        const i = Number(s.dataset.step);
        s.disabled = i >= n;
        if (i === n) s.setAttribute('aria-current', 'step');
        else s.removeAttribute('aria-current');
        s.classList.toggle('is-active', i === n);
        s.classList.toggle('is-done', i < n);
      });
      if (initial) return;
      if (alertBox) alertBox.classList.remove('is-visible');
      form.scrollIntoView({ behavior: G.reducedMotion ? 'auto' : 'smooth', block: 'start' });
      // Keep focus on the new step without bringing up the mobile keyboard.
      const panel = panels[n - 1];
      const heading = $('.rq__title', panel);
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
      const field = n === 2 ? task : n === 3 ? $('#contact_name', form) :
        (selectMode.hidden ? $('#text_car_brand', form) : brand);
      if (G.canHover) focusTimer = setTimeout(() => {
        if (document.activeElement === heading) field.focus();
      }, G.reducedMotion ? 0 : 350);
    };

    /* car selection mode toggle */
    const setMode = (mode, note) => {
      const isSelect = mode === 'select';
      if (modeInput) modeInput.value = isSelect ? '1' : '2';
      if (selectMode) selectMode.hidden = !isSelect;
      if (!isSelect) {
        const manualBrand = $('#text_car_brand', form);
        if (!manualBrand.value.trim()) {
          manualBrand.value = brand.value.trim();
          $('#text_car_model', form).value = model.value.trim();
          $('#text_car_year', form).value = year.value.trim();
        }
      }
      if (textMode) textMode.hidden = isSelect;
      $$('[data-mode-toggle]', form).forEach((b) => { b.textContent = isSelect ? 'Указать вручную' : 'Вернуться к поиску'; });
      if (note) G.toast(note, 'err');
    };
    $$('[data-mode-toggle]', form).forEach((b) => b.addEventListener('click', () => setMode(modeInput && modeInput.value === '1' ? 'text' : 'select')));

    const mileage = $('#car_mileage', form);
    const km = () => mileage.value.replace(/\s/g, '');
    mileage.addEventListener('blur', () => {
      if (/^\d+$/.test(km())) mileage.value = km().replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    });
    // The existing request contract accepts a comment, not an odometer update.
    form.addEventListener('formdata', ({ formData }) => {
      const field = 'request_part[comment]';
      const unused = modeInput.value === '1' ? textMode : selectMode;
      $$('input[name]', unused).forEach(f => formData.delete(f.name));
      const lines = [];
      if (km()) lines.push('Пробег ' + km() + ' км');
      if (modeInput.value === '1' && type.value.trim() && formData.get('request_part[tecdoc_car_type]') === '-1')
        lines.push('Модификация ' + type.value.trim());
      if (lines.length) formData.set(field, [...lines, formData.get(field)].filter(Boolean).join('\n'));
    });

    let modelRequest = 0, typeRequest = 0;
    let selectedModel;
    const typePicker = picker(type);
    year.inputMode = 'numeric';
    const yearPicker = picker(year, async choice => {
      const request = ++typeRequest;
      typePicker.reset();
      if (!choice) return;
      try {
        const rows = window.GARAGE_LOCAL_CATALOG
          ? selectedModel.types.filter(({ years }) =>
            (!years[0] || choice.id >= +years[0]) && (!years[1] || choice.id <= +years[1]))
          : (await postJSON('/findcar/requestsizes/', { id: selectedModel.id, year: choice.id })).data;
        if (request === typeRequest) typePicker.reset(rows || [], rows?.length ? undefined : 'Нет данных');
      } catch (_) {
        if (request === typeRequest) typePicker.reset([], 'Список недоступен');
      }
    });
    const modelPicker = picker(model, choice => {
      ++typeRequest;
      selectedModel = choice;
      typePicker.reset();
      const years = [];
      if (choice) {
        const now = new Date().getFullYear();
        const start = Number(choice.year_start) || now - 30;
        for (let y = Number(choice.year_end) || now; y >= start; y--) years.push({ id: y, name: String(y) });
      }
      yearPicker.reset(years);
    });
    const brandPicker = picker(brand, async choice => {
      const request = ++modelRequest;
      ++typeRequest;
      typePicker.reset();
      yearPicker.reset();
      modelPicker.reset([], choice ? 'Ищем модели…' : undefined);
      if (!choice) return;
      try {
        const key = encodeURIComponent(choice.id);
        let rows;
        if (window.GARAGE_LOCAL_CATALOG) {
          const res = await fetch((document.documentElement.dataset.base || '') + '/assets/cars/' + key + '.json');
          if (!res.ok) throw new Error('HTTP ' + res.status);
          rows = await res.json();
        } else {
          rows = (await postJSON('/findcar/requestmodels/id/' + key)).data;
        }
        if (request !== modelRequest) return;
        if (!rows?.length) throw new Error('No models');
        modelPicker.reset(rows);
      } catch (_) {
        if (request !== modelRequest) return;
        modelPicker.reset([], 'Список недоступен');
        if (modeInput.value === '1') {
          brand.value = choice.name;
          setMode('text', 'Модели недоступны. Укажите автомобиль вручную.');
        }
      }
    }, true);
    const catalogue = $('[data-brands]', form);
    if (catalogue.hasAttribute('data-crm-brands')) {
      brandPicker.reset([], 'Загружаем марки…');
      postJSON('/findcar/brands/').then(({data}) => {
        if (!Array.isArray(data) || !data.length) throw new Error('Empty catalogue');
        brandPicker.reset(data);
      }).catch(() => {
        brandPicker.reset(JSON.parse(catalogue.dataset.brands));
        if (modeInput.value === '1') setMode('text', 'Справочник недоступен. Укажите автомобиль вручную.');
      });
    } else {
      brandPicker.reset(JSON.parse(catalogue.dataset.brands));
    }

    /* VIN helper */
    $$('[data-vin-help]', form).forEach((b) => b.addEventListener('click', () => {
      const box = $('[data-vin-help-text]', form);
      if (box) box.hidden = !box.hidden;
    }));

    /* parts list */
    const partsBox = $('[data-parts]', form);
    const addPart = () => {
      const n = $$('.part', partsBox).length + 1;
      const row = document.createElement('div');
      row.className = 'part';
      row.innerHTML = `
        <div class="field"><label class="field__label" for="part_name_${n}">Запчасть №${n}</label><input class="input" id="part_name_${n}" name="request_part[parts][${n}][name]" type="text" placeholder="Например: противотуманные фары"></div>
        <div class="field"><label class="field__label" for="part_count_${n}">Кол-во, шт.</label><input class="input" id="part_count_${n}" name="request_part[parts][${n}][count]" type="number" min="1" value="1"></div>
        <button type="button" class="part__remove" aria-label="Удалить запчасть"><svg class="ic" aria-hidden="true"><use href="#i-close"/></svg></button>`;
      partsBox.appendChild(row);
      $('input', row).focus();
    };
    if (partsBox) {
      $$('[data-add-part]', form).forEach((b) => b.addEventListener('click', addPart));
      partsBox.addEventListener('click', (e) => {
        const btn = e.target.closest('.part__remove');
        if (!btn) return;
        if ($$('.part', partsBox).length <= 1) return;
        btn.closest('.part').remove();
        $$('.part', partsBox).forEach((row, i) => {
          const n = i + 1;
          row.querySelector('label').textContent = `Запчасть №${n}`;
          for (const key of ['name', 'count']) {
            const field = row.querySelector(key === 'name' ? 'input[type=text]' : 'input[type=number]');
            field.id = 'part_' + key + '_' + n;
            field.closest('.field').querySelector('label').htmlFor = field.id;
          }
          row.querySelector('input[type=text]').name = `request_part[parts][${n}][name]`;
          row.querySelector('input[type=number]').name = `request_part[parts][${n}][count]`;
        });
      });
    }

    /* step validation */
    const validateStep = (n) => {
      if (n === 1) {
        const isSelect = !modeInput || modeInput.value === '1';
        const validKm = /^\d*$/.test(km());
        G.setError(mileage, !validKm);
        const carOK = isSelect
          ? [brandPicker, modelPicker, yearPicker].map(p => p.valid()).every(Boolean)
          : required([$('#text_car_brand', form), $('#text_car_model', form), $('#text_car_year', form), $('#text_car_type', form)]);
        return validKm && carOK;
      }
      if (n === 2) {
        const filled = $$('.part input[type=text]', form).some((i) => i.value.trim());
        const comment = $('[name="request_part[what]"]', form);
        // «Когда удобно приехать?» (vremya.js) writes its line into this text: the line alone does not describe the task
        const text = comment ? (G.vremya ? G.vremya.ownText(comment) : comment.value) : '';
        const ok = filled || text.trim();
        G.setError(task, !ok);
        return !!ok;
      }
      if (n === 3) {
        return required([$('[name="request_part[contact_name]"]', form), $('[name="request_part[city]"]', form), $('[name="request_part[contact_phone]"]', form), $('[name="agree"]', form)]);
      }
      return true;
    };

    $$('[data-next]', form).forEach((b) => b.addEventListener('click', () => {
      if (!validateStep(current)) {
        const invalid = $$('[aria-invalid=true]:not([disabled]):not([type=hidden])', panels[current - 1])
          .find(field => !field.closest('[hidden]'));
        if (invalid) invalid.focus();
        return;
      }
      show(Math.min(3, current + 1));
    }));
    $$('[data-prev]', form).forEach((b) => b.addEventListener('click', () => show(Math.max(1, current - 1))));
    steps.forEach((s) => s.addEventListener('click', () => { const n = Number(s.dataset.step); if (n < current) show(n); }));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.getAttribute('aria-busy') === 'true' || success?.classList.contains('is-visible')) return;
      if (current < 3) {
        $('[data-next]', panels[current - 1]).click();
        return;
      }
      if (!validateStep(3)) {
        $('[aria-invalid=true]', panels[2])?.focus();
        return;
      }
      const btn = $('[type=submit]', form);
      if (btn.disabled || success?.classList.contains('is-visible')) return;
      btn.disabled = true; btn.classList.add('is-loading');
      form.setAttribute('aria-busy', 'true');
      const back = $('[data-prev]', panels[2]);
      back.disabled = true;
      steps.forEach(s => { s.disabled = true; });
      if (alertBox) alertBox.classList.remove('is-visible');
      try {
        await G.postForm(form);
        G.metric?.('request_accepted');
        panels.forEach((p) => p.classList.remove('is-active'));
        $('.steps', form).hidden = true;
        if (topic) topic.hidden = true;
        const plan = $('[data-plan]');
        if (plan) plan.hidden = true;
        if (success) {
          success.classList.add('is-visible');
          success.focus({preventScroll:true});
        }
        form.scrollIntoView({ behavior: G.reducedMotion ? 'auto' : 'smooth', block: 'center' });
      } catch (err) {
        if (alertBox) alertBox.classList.add('is-visible');
      } finally {
        form.removeAttribute('aria-busy');
        back.disabled = false;
        steps.forEach(s => { s.disabled = Number(s.dataset.step) >= current; });
        btn.disabled = false;
        btn.classList.remove('is-loading');
      }
    });
    show(1, true);
  });

  /* ---------- simple modal forms (callback, login, lost password) ---------- */
  $$('form[data-simple-form]').forEach((form) => {
    G.clearErrorsOnInput(form);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fields = $$('[required]', form);
      if (!required(fields)) {
        fields.find(f => f.getAttribute('aria-invalid') === 'true')?.focus();
        return;
      }
      const btn = $('[type=submit]', form);
      if (btn?.disabled || $('[data-success].is-visible', form)) return;
      const alert = $('[data-alert]', form);
      if (alert) alert.classList.remove('is-visible');
      if (btn) btn.disabled = true;
      form.setAttribute('aria-busy', 'true');
      try {
        const data = await G.postForm(form);
        if (form.closest('#modal-call')) G.metric?.('callback_accepted');
        const succ = $('[data-success]', form);
        if (form.dataset.redirect && data && data.redirect) { location.href = data.redirect; return; }
        if (succ) { $$('[data-body]', form).forEach((b) => { b.hidden = true; }); succ.classList.add('is-visible'); succ.focus(); }
        else { G.toast(form.dataset.successText || 'Отправлено', 'ok'); const dlg = form.closest('dialog'); if (dlg) G.closeModal(dlg); }
      } catch (err) {
        const message = form.dataset.errorText || 'Не удалось отправить. Позвоните: (831) 416-16-77';
        if (alert) alert.classList.add('is-visible');
        else G.toast(message, 'err');
      } finally {
        form.removeAttribute('aria-busy');
        if (btn) btn.disabled = false;
      }
    });
  });

  /* login modal: forgot password toggle */
  const login = $('#modal-login');
  if (login) {
    const lost = $('[data-lost]', login);
    $$('[data-lost-toggle]', login).forEach((b) => b.addEventListener('click', () => { if (lost) lost.hidden = !lost.hidden; }));
    const sms = $('[data-sms]', login);
    if (sms) sms.addEventListener('click', async () => {
      const area = $('input[name="UserLoginForm[areaCode]"]', login);
      const num = $('input[name="UserLoginForm[number]"]', login);
      const phone = ((area && area.value) || '') + ((num && num.value) || '');
      if (!/^9\d{9}$/.test(phone)) { G.setError(num, true); G.toast('Введите номер телефона в формате 9XXXXXXXXX', 'err'); return; }
      try { await postJSON('/sms/lostpass', { phone }); G.toast('Пароль отправлен по СМС', 'ok'); }
      catch (_) { G.toast('Не удалось отправить СМС. Позвоните: (831) 416-16-77', 'err'); }
    });
    const emailBtn = $('[data-email-lost]', login);
    if (emailBtn) emailBtn.addEventListener('click', async () => {
      const email = $('input[name="lost-email"]', login);
      if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.value)) { if (email) G.setError(email, true); G.toast('Введите корректный e-mail', 'err'); return; }
      try { await postJSON('/email/lostpass', { email: email.value }); G.toast('Пароль отправлен на e-mail', 'ok'); }
      catch (_) { G.toast('Не удалось отправить письмо. Позвоните: (831) 416-16-77', 'err'); }
    });
  }

  /* dialogs: reset simple forms on close */
  $$('dialog').forEach((d) => d.addEventListener('close', () => {
    $$('form[data-simple-form]', d).forEach((f) => {
      if (f.getAttribute('aria-busy') === 'true') return;
      f.reset();
      $$('[data-body]', f).forEach(b => { b.hidden = false; });
      $$('[data-success], [data-alert]', f).forEach(el => el.classList.remove('is-visible'));
      $$('[aria-invalid]', f).forEach(el => G.setError(el, false));
    });
  }));
})();

/* ============================================================
   inner pages: services filter, tabs, registration form logic
   ============================================================ */
(() => {
  'use strict';
  const G = window.G || {};

  /* ---------- services index filter ---------- */
  const filter = document.querySelector('[data-filter]');
  if (filter) {
    const cards = Array.from(document.querySelectorAll('.cat-card'));
    const countEl = document.querySelector('[data-filter-count]');
    const empty = document.querySelector('.empty-state');
    const norm = (s) => s.toLowerCase().replace(/ё/g, 'е').trim();
    const apply = () => {
      const q = norm(filter.value);
      let shown = 0;
      cards.forEach((card) => {
        const title = norm(card.dataset.title || '');
        const subs = Array.from(card.querySelectorAll('.cat-card__subs a'));
        let visibleSubs = 0;
        subs.forEach((a) => {
          const hit = !q || norm(a.textContent).includes(q) || title.includes(q);
          a.classList.toggle('is-hidden', !hit);
          if (hit) visibleSubs += 1;
        });
        const show = !q || title.includes(q) || visibleSubs > 0;
        card.classList.toggle('is-hidden', !show);
        if (show) shown += 1;
      });
      if (countEl) countEl.textContent = q ? `Найдено: ${shown}` : `${cards.length} направлений`;
      if (empty) empty.classList.toggle('is-visible', shown === 0);
    };
    filter.addEventListener('input', apply);
    const params = new URLSearchParams(location.search);
    if (params.get('q')) { filter.value = params.get('q'); }
    apply();
  }

  /* ---------- tabs ---------- */
  document.querySelectorAll('[data-tabs]').forEach((tabs) => {
    const btns = Array.from(tabs.querySelectorAll('[role=tab]'));
    const panels = btns.map((b) => document.getElementById(b.getAttribute('aria-controls')));
    const select = (i) => {
      btns.forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; });
      panels.forEach((p, j) => { if (p) p.hidden = i !== j; });
    };
    btns.forEach((b, i) => {
      b.addEventListener('click', () => select(i));
      b.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { select((i + 1) % btns.length); btns[(i + 1) % btns.length].focus(); }
        if (e.key === 'ArrowLeft') { select((i - 1 + btns.length) % btns.length); btns[(i - 1 + btns.length) % btns.length].focus(); }
      });
    });
    select(0);
  });

  /* ---------- registration form ---------- */
  const reg = document.querySelector('[data-registration]');
  if (reg) {
    const typeInputs = Array.from(reg.querySelectorAll('input[name="RegistrationForm[type]"]'));
    const orgSection = reg.querySelector('[data-org]');
    const orgOnly = Array.from(reg.querySelectorAll('[data-org-only]'));
    const syncType = () => {
      const legal = typeInputs.some((r) => r.checked && r.value === '2');
      if (orgSection) orgSection.hidden = !legal;
      orgOnly.forEach((el) => { el.hidden = !legal; });
    };
    typeInputs.forEach((r) => r.addEventListener('change', syncType));
    syncType();
    const delivery = reg.querySelector('select[name="RegistrationForm[dostavkaType]"]');
    const point = reg.querySelector('[data-pickup]');
    const syncDelivery = () => { if (point && delivery) point.hidden = delivery.value !== 'pickup'; };
    if (delivery) { delivery.addEventListener('change', syncDelivery); syncDelivery(); }

    G.clearErrorsOnInput && G.clearErrorsOnInput(reg);
    reg.addEventListener('submit', async (e) => {
      e.preventDefault();
      let ok = true;
      Array.from(reg.querySelectorAll('[required]')).forEach((f) => {
        if (f.closest('[hidden]')) return;
        const bad = f.type === 'checkbox' ? !f.checked : !f.value.trim() || (f.dataset.phone !== undefined && !G.validPhone(f.value));
        if (bad) ok = false;
        G.setError(f, bad);
      });
      if (!ok) { G.toast('Заполните обязательные поля', 'err'); return; }
      const btn = reg.querySelector('[type=submit]');
      btn.disabled = true;
      try {
        await G.postForm(reg);
        reg.querySelector('[data-success]').classList.add('is-visible');
        Array.from(reg.children).forEach((c) => { if (!c.matches('[data-success]')) c.hidden = true; });
      } catch (err) {
        G.toast('Не удалось отправить форму. Позвоните нам: (831) 416-16-77', 'err');
      } finally { btn.disabled = false; }
    });
  }
})();

/* ============================================================
   «Шинный калькулятор» (build/shiny.py): two tyre sizes -> diameter, sidewall, clearance, speedometer.
   The page arrives with the default pair already counted and drawn; the script starts when the block comes near
   the screen. Drawing: one short tween of SVG transforms per change, no loop; the meter and the marking bar are
   CSS transitions. localStorage only remembers the last pair (in try/catch).
   ============================================================ */
(() => {
  'use strict';
  const root = document.querySelector('[data-shiny]');
  if (!root) return;
  const G = window.G || {};
  const NB = '\u00a0';
  const MINUS = '\u2212';
  const STORE = 'garage.shiny';
  const conf = root.dataset;           // speeds, the 3 % limit, the meter range and every phrase: build/shiny.py
  const SPEEDS = conf.speeds.split(' ').map(Number);
  const LIMIT = +conf.limit;
  const METER = +conf.meter;

  /* ---------- maths: the same formulas as build/shiny.py, lengths in hundredths of a millimetre ---------- */
  const sidewall = (s) => s.w * s.p;
  const rim = (s) => s.d * 2540;
  const outer = (s) => rim(s) + 2 * sidewall(s);
  const tenths = (h) => (h >= 0 ? 1 : -1) * Math.floor((Math.abs(h) + 5) / 10);
  const round1 = (x) => (x ? Math.sign(x) * Math.floor(Math.abs(x) * 10 + 0.5) / 10 : 0);

  const compare = (a, b) => {
    const odA = outer(a); const odB = outer(b); const diff = odB - odA;
    return {
      odA: tenths(odA), odB: tenths(odB), odD: tenths(odB) - tenths(odA),
      sA: tenths(sidewall(a)), sB: tenths(sidewall(b)), sD: tenths(sidewall(b)) - tenths(sidewall(a)),
      wD: b.w - a.w,
      clearance: tenths(diff / 2),                     // outer() is always even
      pct: round1(diff / odA * 100),
      speeds: SPEEDS.map((v) => round1(v * odB / odA)),
      same: a.w === b.w && a.p === b.p && a.d === b.d,
    };
  };

  /* ---------- formatting: decimal comma, real minus, no-break space before the unit ---------- */
  const dec = (t) => { t = Math.abs(t); return Math.floor(t / 10) + ',' + (t % 10); };
  const signedT = (t) => (t === 0 ? '0' : (t > 0 ? '+' : MINUS) + dec(t));
  const signedF = (x) => signedT(Math.round(x * 10));
  const signedI = (n) => (n === 0 ? '0' : (n > 0 ? '+' : MINUS) + Math.abs(n));
  const label = (s) => `${s.w}/${s.p} R${s.d}`;

  /* ---------- elements ---------- */
  const $ = (sel, el = root) => el.querySelector(sel);
  const $$ = (sel, el = root) => Array.from(el.querySelectorAll(sel));
  const out = {};
  $$('[data-o]').forEach((el) => { out[el.dataset.o] = el; });
  const sizes = {};
  $$('[data-size]').forEach((fs) => {
    sizes[fs.dataset.size] = {
      text: $('[data-text]', fs), err: $('[data-err]', fs),
      w: $('[data-part="w"]', fs), p: $('[data-part="p"]', fs), d: $('[data-part="d"]', fs),
    };
  });
  const texts = conf;
  const cta = $('[data-cta]');
  const live = $('[data-live]');
  const svg = $('.shiny-svg');

  const read = (k) => ({ w: +sizes[k].w.value, p: +sizes[k].p.value, d: +sizes[k].d.value });
  // a size is allowed when every part is one of the options of the selects
  const has = (sel, v) => Array.from(sel.options).some((o) => +o.value === v);
  const valid = (s) => !!s && has(sizes.a.w, s.w) && has(sizes.a.p, s.p) && has(sizes.a.d, s.d);
  const write = (k, s) => {
    const f = sizes[k];
    f.w.value = String(s.w); f.p.value = String(s.p); f.d.value = String(s.d);
    f.text.value = label(s);
    showError(k, '');
  };

  /* «205/55 R16», «205/55R16», «205 55 16», «205-55-r16», «225/45 ZR17 94W», Cyrillic «Р» — width, profile, rim */
  const parse = (raw) => {
    const m = String(raw).toUpperCase().match(/(\d{3})\s*[/\\\-.,\s]\s*(\d{2})\s*[/\\\-.,]?\s*[A-ZА-ЯЁ]{0,3}\s*[/\\\-.,]?\s*(\d{2})(?!\d)/);
    return m ? { w: +m[1], p: +m[2], d: +m[3] } : null;
  };
  function showError(k, which) {
    const f = sizes[k];
    f.err.hidden = !which;
    if (which) f.err.textContent = which === 'range' ? texts.errRange : texts.errParse;
    f.text.setAttribute('aria-invalid', which ? 'true' : 'false');
  }

  /* ---------- drawing: SVG transforms by data-t, the same strings as transforms() in build/shiny.py ---------- */
  const view = {
    ground: +svg.dataset.ground, top: +svg.dataset.top, side: +svg.dataset.side, newSide: +svg.dataset.newSide, front: +svg.dataset.front,
    min: +svg.dataset.min, bar: svg.dataset.bar.split(' ').map(Number),
  };
  const parts = {};
  $$('[data-t]', svg).forEach((el) => { parts[el.dataset.t] = el; });
  const f3 = (x) => String(+x.toFixed(3));
  // what the drawing depends on, in millimetres and viewBox units per millimetre; a tween interpolates these numbers
  const shape = (a, b) => {
    const odA = outer(a) / 100; const odB = outer(b) / 100;
    const topMm = Math.max(view.min, Math.ceil(Math.max(odA, odB) / 100) * 100);
    return { s: (view.ground - view.top) / topMm, odA, odB, rimA: a.d * 25.4, rimB: b.d * 25.4, wA: a.w, wB: b.w };
  };
  const draw = (g) => {
    const ra = g.odA / 2 * g.s; const rb = g.odB / 2 * g.s;
    const put = (name, value) => { if (parts[name]) parts[name].setAttribute('transform', value); };
    put('tyre-b', `translate(${view.newSide} ${f3(view.ground - rb)}) scale(${f3(rb / 100)})`);
    put('rim-b', `translate(${view.newSide} ${f3(view.ground - rb)}) scale(${f3(g.rimB / 2 * g.s / 100)})`);
    put('tyre-a', `translate(${view.side} ${f3(view.ground - ra)}) scale(${f3(ra / 100)})`);
    put('rim-a', `translate(${view.side} ${f3(view.ground - ra)}) scale(${f3(g.rimA / 2 * g.s / 100)})`);
    put('front-b', `translate(${view.front} ${view.ground}) scale(${f3(g.wB * g.s)} ${f3(g.odB * g.s)})`);
    put('front-a', `translate(${view.front} ${view.ground}) scale(${f3(g.wA * g.s)} ${f3(g.odA * g.s)})`);
    put('top-b', `translate(0 ${f3(view.ground - 2 * rb)})`);
    put('top-a', `translate(0 ${f3(view.ground - 2 * ra)})`);
    put('bar', `translate(${view.bar[0]} ${view.bar[1]}) scale(${f3(100 * g.s)} 1)`);
  };
  let shown = null; let raf = 0;
  const morph = (to, animate) => {
    cancelAnimationFrame(raf); raf = 0;
    if (!animate || !shown || G.reducedMotion) { shown = to; draw(to); return; }
    const from = shown; const t0 = performance.now(); const dur = 560;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur); const e = 1 - Math.pow(1 - p, 4);
      const g = {};
      Object.keys(to).forEach((k) => { g[k] = from[k] + (to[k] - from[k]) * e; });
      shown = g; draw(g);
      raf = p < 1 ? requestAnimationFrame(step) : 0;
    };
    raf = requestAnimationFrame(step);
  };

  /* ---------- render ---------- */
  const set = (key, text) => { if (out[key] && out[key].textContent !== text) out[key].textContent = text; };
  let liveTimer = 0;
  const render = (animate) => {
    const a = read('a'); const b = read('b'); const r = compare(a, b);
    set('head', r.odD === 0 ? texts.headSame : `${r.odD > 0 ? texts.headMore : texts.headLess} ${dec(r.odD)}${NB}мм`);
    set('pct', `${signedF(r.pct)}${NB}%`);
    set('odA', dec(r.odA)); set('odB', dec(r.odB)); set('odD', `${signedT(r.odD)}${NB}мм`);
    set('sA', dec(r.sA)); set('sB', dec(r.sB)); set('sD', `${signedT(r.sD)}${NB}мм`);
    set('wA', String(a.w)); set('wB', String(b.w)); set('wD', `${signedI(r.wD)}${NB}мм`);
    set('cD', `${signedT(r.clearance)}${NB}мм`);
    r.speeds.forEach((v, i) => set('v' + i, dec(Math.round(v * 10))));
    set('labelA', label(a)); set('labelB', label(b));

    const state = r.same ? 'same' : Math.abs(r.pct) <= LIMIT ? 'ok' : 'over';
    const lead = texts[state];
    const more = state === 'over' ? (r.pct > 0 ? texts.overMore : texts.overLess) : '';
    out.verdict.dataset.state = state;
    set('verdict-text', lead);
    set('verdict-more', more);
    const verdict = more ? `${lead} ${more}` : lead;
    const pos = (Math.max(-METER, Math.min(METER, r.pct)) + METER) / (2 * METER) * 100;
    out.meter.style.transform = `translateX(${pos.toFixed(2)}%)`;

    const fill = (tpl, extra) => Object.entries({ now: label(a), new: label(b), ...extra }).reduce((t, [k, v]) => t.split(`{${k}}`).join(v), tpl);
    cta.dataset.preset = JSON.stringify({ message: fill(r.same ? texts.msgSame : texts.msg) });
    morph(shape(a, b), animate);

    try { localStorage.setItem(STORE, JSON.stringify({ a, b })); } catch (_) { /* private mode */ }
    // screen readers: one short summary after the last change, not a word per select
    clearTimeout(liveTimer);
    if (animate) {
      liveTimer = setTimeout(() => {
        const diff = r.odD === 0 ? texts.headSame : `${r.odD > 0 ? texts.headMore : texts.headLess} ${dec(r.odD)} мм, ${signedF(r.pct)} %`;
        live.textContent = r.same ? verdict : fill(texts.live, { diff, v90: dec(Math.round(r.speeds[1] * 10)), verdict });
      }, 700);
    }
  };

  /* ---------- marking strip ---------- */
  const markLine = $('.shiny-mark__line');
  const markBar = $('.shiny-mark__bar');
  const markParts = $$('[data-mark]');
  const placeBar = () => {
    const btn = markParts.find((x) => x.classList.contains('is-active')) || markParts[0];
    if (!btn || !markBar) return;
    // over the part's own underline (::after, 2px in from each side)
    markBar.style.transform = `translate(${btn.offsetLeft + 2}px, ${btn.offsetTop + btn.offsetHeight - 2}px) scaleX(${(btn.offsetWidth - 4) / 100})`;
  };
  const pick = (btn) => {
    markParts.forEach((x) => {
      const on = x === btn;
      x.classList.toggle('is-active', on);
      x.setAttribute('aria-pressed', on ? 'true' : 'false');
      const about = root.querySelector(`[data-about="${x.dataset.mark}"]`);
      if (about) about.hidden = !on;
    });
    placeBar();
  };

  /* ---------- start: when the block comes near the screen ---------- */
  const start = () => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (_) { saved = null; }
    ['a', 'b'].forEach((k) => write(k, saved && valid(saved[k]) ? saved[k] : read(k)));
    render(false);

    Object.keys(sizes).forEach((k) => {
      const f = sizes[k];
      [f.w, f.p, f.d].forEach((sel) => sel.addEventListener('change', () => { f.text.value = label(read(k)); showError(k, ''); render(true); }));
      f.text.addEventListener('input', () => {
        const s = parse(f.text.value);
        if (s && valid(s)) {
          showError(k, '');
          const cur = read(k);
          if (cur.w !== s.w || cur.p !== s.p || cur.d !== s.d) { f.w.value = String(s.w); f.p.value = String(s.p); f.d.value = String(s.d); render(true); }
        }
      });
      const settle = () => {
        const v = f.text.value.trim();
        const s = parse(v);
        if (!v) { f.text.value = label(read(k)); showError(k, ''); return; }
        if (!s) { showError(k, 'parse'); return; }
        if (!valid(s)) { showError(k, 'range'); return; }
        f.text.value = label(s); showError(k, '');
      };
      f.text.addEventListener('change', settle);
      f.text.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); settle(); f.text.blur(); } });
    });

    const swap = $('[data-swap]');
    let turns = 0;
    swap.addEventListener('click', () => {
      const a = read('a'); const b = read('b');
      write('a', b); write('b', a);
      turns += 1; swap.style.setProperty('--turn', String(turns));
      render(true);
    });

    markParts.forEach((btn) => btn.addEventListener('click', () => pick(btn)));
    if ('ResizeObserver' in window) new ResizeObserver(placeBar).observe(markLine);
    else {
      addEventListener('resize', placeBar, { passive: true });
      placeBar();
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeBar);
  };

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((en) => en.isIntersecting)) { io.disconnect(); start(); }
    }, { rootMargin: '300px 0px' });
    io.observe(root);
  } else {
    start();
  }
})();

/* ============================================================
   otkryto: «Открыто сейчас» — the live status in Moscow time from the hours in data-oc (build/otkryto.py: 7 days
   from Monday, [opens, closes] in minutes, {note} or null), today in the week; «Как добраться»: copy the address,
   save the contact as a vCard. Without JS the plain hours stay in the markup.
   ============================================================ */
(() => {
  'use strict';
  const G = (window.G = window.G || {});
  const TZ = 'Europe/Moscow';   // Nizhny Novgorod keeps Moscow time: UTC+3 all year, no daylight saving
  const UTC_OFFSET = 180;       // minutes, for a browser without time zone data
  const SOON = 60;              // «Скоро закрываемся»: the last hour
  const NB = '\u00a0';           // no line break after a short preposition: «в 9:00», «до 19:00» stay whole
  const ON_DAY = ['в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу', 'в воскресенье'].map((d) => d.replace(' ', NB));
  const UNTIL_DAY = ['понедельника', 'вторника', 'среды', 'четверга', 'пятницы', 'субботы', 'воскресенья'];
  const WEEKDAY = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

  /* ---------- time: the Moscow wall clock of a Date, { day: 0 (Monday) … 6, min: minutes since midnight } ---------- */
  let clock = null;
  const moscow = (date) => {
    try {
      clock = clock || new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false });
      const p = {};
      clock.formatToParts(date).forEach((x) => { p[x.type] = x.value; });
      const day = WEEKDAY[p.weekday];
      const min = (Number(p.hour) % 24) * 60 + Number(p.minute);   // % 24: some engines say «24» at midnight
      if (day !== undefined && !p.dayPeriod && Number.isFinite(min)) return { day, min };
    } catch (_) { /* no time zone data: UTC+3 below */ }
    const t = new Date(date.getTime() + UTC_OFFSET * 60000);
    return { day: (t.getUTCDay() + 6) % 7, min: t.getUTCHours() * 60 + t.getUTCMinutes() };
  };
  const hm = (min) => Math.floor(min / 60) + ':' + String(min % 60).padStart(2, '0');

  /* ---------- status: { state: open | soon | closed | note, word, rest, brief } ----------
     rest goes after the word in the contacts and the menu; brief is the shorter form for the header's top line */
  const status = (week, now, calendar = {}) => {
    const specAt = (offset) => {
      const weekday = (now.day + offset) % 7;
      if (!now.iso) return week[weekday];
      const iso = new Date(Date.parse(now.iso + 'T00:00:00Z') + offset * 86400000).toISOString().slice(0, 10);
      if (calendar.calendarThrough && iso > calendar.calendarThrough) return { note: 'график уточняйте по телефону' };
      return (calendar.closedDates || []).includes(iso) ? null : week[weekday];
    };
    const today = specAt(0);
    if (Array.isArray(today)) {
      const opens = today[0];
      const closes = today[1];
      if (now.min >= opens && now.min < closes) {
        const soon = closes - now.min <= SOON;
        const until = 'до' + NB + hm(closes);
        return { state: soon ? 'soon' : 'open', word: soon ? 'Скоро закрываемся' : 'Открыто', rest: until, brief: until };
      }
      if (now.min < opens) return { state: 'closed', word: 'Закрыто', rest: 'откроемся сегодня в' + NB + hm(opens), brief: 'до' + NB + hm(opens) };
    } else if (today && today.note) {
      return { state: 'note', word: 'Сегодня', rest: today.note, brief: today.note };
    }
    for (let k = 1; k <= 31; k += 1) {
      const d = (now.day + k) % 7;
      const next = specAt(k);
      if (Array.isArray(next)) {
        const at = hm(next[0]);
        return k === 1
          ? { state: 'closed', word: 'Закрыто', rest: 'откроемся завтра в' + NB + at, brief: 'до завтра, ' + at }
          : { state: 'closed', word: 'Закрыто', rest: 'откроемся ' + ON_DAY[d] + ' в' + NB + at, brief: 'до ' + UNTIL_DAY[d] + ', ' + at };
      }
      if (next && next.note) {
        const rest = (k === 1 ? 'завтра' : ON_DAY[d]) + ' ' + next.note;
        return { state: 'closed', word: 'Закрыто', rest, brief: rest };
      }
    }
    return { state: 'closed', word: 'Закрыто', rest: '', brief: '' };
  };

  // the vCard lines come escaped and folded from build/otkryto.py; a file wants CRLF line ends
  const vcardFile = (lines) => lines.join('\r\n') + '\r\n';
  G.otkryto = { moscow, status, hm, vcardFile };

  /* ---------- the widgets: header top line, mobile menu, the weeks on the home page and /contacts/ ---------- */
  const widgets = [];
  document.querySelectorAll('[data-oc]').forEach((el) => {
    let week = null;
    let calendar = {};
    try { calendar = JSON.parse(el.dataset.oc); week = calendar.week; } catch (_) { week = null; }
    if (Array.isArray(week) && week.length === 7) widgets.push({ el, week, calendar, brief: el.hasAttribute('data-oc-brief'), key: '' });
  });

  const paint = (w, now) => {
    const iso = new Date(Date.now() + UTC_OFFSET * 60000).toISOString().slice(0, 10);
    const s = status(w.week, { ...now, iso }, w.calendar);
    const rest = w.brief ? s.brief : s.rest;
    const key = [s.state, s.word, rest, now.day].join('|');
    if (key === w.key) return;   // a minute tick that changes nothing touches nothing
    w.key = key;
    w.el.dataset.ocState = s.state;
    w.el.classList.add('is-live');
    w.el.querySelectorAll('.oc__text').forEach((text) => {
      const word = document.createElement('span');
      word.className = 'oc__word';
      word.textContent = s.word;
      text.textContent = '';
      text.append(word);
      if (rest) {
        const sep = document.createElement('span');
        sep.className = 'oc__sep';
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = '·';
        text.append(' ', sep, ' ' + rest);
      }
      text.hidden = false;
    });
    w.el.querySelectorAll('.oc[hidden]').forEach((line) => { line.hidden = false; });
    w.el.querySelectorAll('[data-day]').forEach((cell) => {
      const on = Number(cell.dataset.day) === now.day;
      cell.classList.toggle('is-today', on);
      if (on) cell.setAttribute('aria-current', 'date'); else cell.removeAttribute('aria-current');
    });
  };

  if (widgets.length) {
    let timer = 0;
    const tick = () => {
      clearTimeout(timer);
      const now = moscow(new Date());
      widgets.forEach((w) => paint(w, now));
      // next look right after the minute turns, and none while the tab is hidden
      if (document.visibilityState !== 'hidden') timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 200);
    };
    tick();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') clearTimeout(timer); else tick(); });
    addEventListener('pageshow', (e) => { if (e.persisted) tick(); });
    // the dot's pulse stops off screen (base.css: .is-offscreen)
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => entries.forEach((en) => en.target.classList.toggle('is-offscreen', !en.isIntersecting)));
      widgets.forEach((w) => io.observe(w.el));
    }
  }

  /* ---------- «Как добраться»: copy the address ---------- */
  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      try { await navigator.clipboard.writeText(text); return true; } catch (_) { /* refused: the old way below */ }
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');   // no keyboard on a phone
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
    document.body.appendChild(ta);
    ta.focus({ preventScroll: true });   // the page must not jump to the hidden field
    ta.select();
    ta.setSelectionRange(0, text.length);   // iOS Safari selects only by range
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    ta.remove();
    return ok;
  };
  document.querySelectorAll('[data-oc-copy]').forEach((btn) => {
    let done = 0;
    btn.hidden = false;
    btn.addEventListener('click', async () => {
      const text = btn.dataset.ocCopy;
      if (await copyText(text)) {
        G.metric?.(btn.classList.contains('oc-copy-phone') ? 'phone_copy' : 'address_copy');
        btn.classList.add('is-done');
        clearTimeout(done);
        done = setTimeout(() => btn.classList.remove('is-done'), 2400);
        if (G.toast) G.toast(btn.dataset.ocToast);
      } else if (G.toast) {
        G.toast('Не удалось скопировать. Выделите вручную — ' + text, 'err');
      }
    });
  });

  /* ---------- «Как добраться»: save the contact (a .vcf made here, nothing is fetched) ---------- */
  document.querySelectorAll('[data-oc-vcard]').forEach((btn) => {
    let lines = null;
    try { lines = JSON.parse(btn.dataset.ocVcard); } catch (_) { lines = null; }
    if (!Array.isArray(lines) || !window.Blob || !window.URL || !URL.createObjectURL) return;
    btn.hidden = false;
    btn.addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([vcardFile(lines)], { type: 'text/vcard;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = btn.dataset.ocFile || 'contact.vcf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);   // an iPhone reads the file after its own dialog
      if (G.toast) G.toast(btn.dataset.ocToast);
    });
  });
})();

/* ============================================================
   knizhka: «Моя машина» — the car's service book in this browser (/moya-mashina/, build/knizhka.py).
   This file is the model, on every page: calendar dates, the VIN check, the next service from the owner's own
   interval (km or months, whichever comes first, counted from the last entry marked «ТО»), the calendar file (.ics,
   RFC 5545), the check of a saved or loaded book and the merge of two books; the storage (one localStorage key,
   every access in try/catch); the request form's «Заполнить из «Моей машины»», shown once a car is saved.
   The page itself is js/knizhka-ui.js. The pure part is G.knizhka: tests/knizhka_logic.cjs runs it in node.
   Nothing leaves the browser.
   ============================================================ */
(() => {
  'use strict';
  const G = (window.G = window.G || {});
  const KEY = 'garage.knizhka.v1';
  const FORMAT = 'garage-knizhka';
  const VERSION = 1;
  const MAX_KM = 2000000;              // a bigger mileage is a typo
  const MAX_ENTRIES = 2000;            // far beyond a car's life; keeps a copy under MAX_FILE
  const MAX_FILE = 1024 * 1024;
  const RATE_DAYS = 14;                // a daily average needs at least two weeks of driving after the service
  const SOON = 0.9;                    // 90 % of an interval used: the gauge turns amber
  const INTERVAL_KM = [100, 200000];
  const INTERVAL_MONTHS = [1, 120];
  const LEN = { brand: 40, model: 40, engine: 24, text: 600, note: 300 };
  const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;   // safe in a CSS selector and in the calendar UID
  const DAY = 86400000;
  const NB = '\u00a0';

  /* ---------- calendar dates as 'YYYY-MM-DD', counted in whole UTC days: no time zone or DST drift ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();          // m: 1…12
  const iso = (y, m, d) => `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}`;
  const parseDate = (s) => {
    const m = typeof s === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(s) : null;
    if (!m) return null;
    const y = Number(m[1]); const mo = Number(m[2]); const d = Number(m[3]);
    if (y < 1900 || y > 2199 || mo < 1 || mo > 12 || d < 1 || d > daysIn(y, mo)) return null;
    return { y, m: mo, d };
  };
  const dayNum = (s) => { const p = parseDate(s); return p ? Date.UTC(p.y, p.m - 1, p.d) / DAY : NaN; };
  const fromDayNum = (n) => { const t = new Date(n * DAY); return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); };
  const addDays = (s, n) => fromDayNum(dayNum(s) + n);
  const daysBetween = (a, b) => dayNum(b) - dayNum(a);
  // Jan 31 + 1 month = Feb 28 (29 in a leap year): the day is clamped to the end of the month, as in a service book
  const addMonths = (s, n) => {
    const p = parseDate(s);
    if (!p) return null;
    const total = p.y * 12 + (p.m - 1) + n;
    const y = Math.floor(total / 12);
    const m = total - y * 12 + 1;
    return iso(y, m, Math.min(p.d, daysIn(y, m)));
  };
  const localToday = (now = new Date()) => iso(now.getFullYear(), now.getMonth() + 1, now.getDate());

  /* ---------- VIN: 17 Latin letters and digits without I, O, Q; spaces go, Cyrillic look-alikes become Latin ---------- */
  const LOOKALIKE = { 'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C', 'Т': 'T', 'У': 'Y', 'Х': 'X' };
  const normalizeVin = (raw) => String(raw == null ? '' : raw).toUpperCase()
    .replace(/[\s\u00a0\u2000-\u200b\u202f\u2060\u2010-\u2015-]/g, '')
    .replace(/[АВЕКМНОРСТУХ]/g, (c) => LOOKALIKE[c]);
  const checkVin = (raw) => {
    const value = normalizeVin(raw);
    let error = null;
    if (value) {
      if (/[IOQ]/.test(value)) error = 'ioq';
      else if (!/^[A-Z0-9]+$/.test(value)) error = 'chars';
      else if (value.length !== 17) error = 'length';
    }
    return { value, error, length: value.length, fixed: /[АВЕКМНОРСТУХавекмнорстух]/.test(String(raw == null ? '' : raw)) };
  };

  /* ---------- numbers ---------- */
  const fmtNum = (n) => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  // an optional whole number typed by a person: null when empty, NaN when it is not a number in [lo, hi]
  const parseWhole = (raw, lo, hi) => {
    const s = String(raw == null ? '' : raw).replace(/[\s\u00a0\u202f]/g, '').replace(/(км|мес)\.?$/i, '');
    if (!s) return null;
    if (!/^\d{1,9}$/.test(s)) return NaN;
    const n = Number(s);
    return n >= lo && n <= hi ? n : NaN;
  };
  const parseKm = (raw) => parseWhole(raw, 0, MAX_KM);

  /* ---------- the book ---------- */
  const newId = () => {
    let r = '';
    try {
      const a = new Uint32Array(2);
      window.crypto.getRandomValues(a);
      r = a[0].toString(36) + a[1].toString(36);
    } catch (_) { r = Math.random().toString(36).slice(2, 12); }
    return `${Date.now().toString(36)}-${r}`.slice(0, 40);
  };
  const emptyBook = () => ({ format: FORMAT, version: VERSION, id: '', car: null, reminder: { km: null, months: null }, entries: [] });
  const hasData = (b) => !!(b.car || b.entries.length || b.reminder.km || b.reminder.months);
  const isTo = (e) => e.works.indexOf('to') >= 0;
  const newestFirst = (a, b) => dayNum(b.date) - dayNum(a.date)
    || (b.km === null ? -1 : b.km) - (a.km === null ? -1 : a.km) || b.created - a.created;
  const lastService = (entries) => entries.filter(isTo).sort(newestFirst)[0] || null;
  // the highest mileage known (the passport or any entry) and the day it was read
  const reading = (book) => {
    const all = [];
    if (book.car && book.car.km !== null) all.push({ km: book.car.km, date: book.car.kmDate });
    book.entries.forEach((e) => { if (e.km !== null) all.push({ km: e.km, date: e.date }); });
    all.sort((a, b) => b.km - a.km || (dayNum(b.date) || 0) - (dayNum(a.date) || 0));
    return all[0] || null;
  };

  /* ---------- the next service: the owner's interval from the last «ТО», whichever limit comes first ----------
     state: setup (no interval) | need-to (no entry marked «ТО») | no-km (only a km interval, the «ТО» has no km)
            | ok | soon (≥ 90 % of a limit) | over (a limit reached) */
  const forecast = (book, today) => {
    const r = book.reminder || {};
    const f = { state: 'setup', base: null, km: null, time: null, rate: null, date: null, by: null, noBaseKm: false, guess: false };
    if (!r.km && !r.months) return f;
    const base = lastService(book.entries);
    if (!base) { f.state = 'need-to'; return f; }
    f.base = { id: base.id, date: base.date, km: base.km };
    if (r.km && base.km === null) f.noBaseKm = true;
    if (r.km && base.km !== null) {
      const now = reading(book);
      const current = Math.max(now ? now.km : base.km, base.km);
      const used = current - base.km;
      f.km = { interval: r.km, from: base.km, due: base.km + r.km, current, used, left: base.km + r.km - current, frac: used / r.km, date: null };
      const span = now && now.date ? daysBetween(base.date, now.date) : 0;
      if (span >= RATE_DAYS && used > 0) {
        f.rate = used / span;
        if (f.km.left > 0) {
          f.km.date = addDays(now.date, Math.ceil(f.km.left / f.rate));
          // an old reading can put the estimate in the past: then it is «about now» and worth a fresh reading
          if (daysBetween(today, f.km.date) < 0) { f.km.date = today; f.guess = true; }
        }
      }
    }
    if (r.months) {
      const due = addMonths(base.date, r.months);
      const total = daysBetween(base.date, due);
      f.time = { months: r.months, from: base.date, due, left: daysBetween(today, due), passed: Math.max(0, daysBetween(base.date, today)), total, frac: 0 };
      f.time.frac = total > 0 ? f.time.passed / total : 1;
    }
    const ends = [];
    if (f.time) ends.push({ date: f.time.due, by: 'time' });
    if (f.km && f.km.date) ends.push({ date: f.km.date, by: 'km' });
    ends.sort((a, b) => dayNum(a.date) - dayNum(b.date));
    if (ends.length) { f.date = ends[0].date; f.by = ends[0].by; }
    const over = (f.km && f.km.left <= 0) || (f.time && f.time.left <= 0);
    const worst = Math.max(f.km ? f.km.frac : 0, f.time ? f.time.frac : 0);
    if (over) f.state = 'over';
    else if (worst >= SOON || f.guess) f.state = 'soon';
    else f.state = f.km || f.time ? 'ok' : 'no-km';
    return f;
  };

  /* ---------- .ics (RFC 5545): CRLF, TEXT escaping, lines folded at 75 octets without cutting a letter ---------- */
  const icsText = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
  const octets = (ch) => { const c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; };
  const tokenOctets = (tok) => { let n = 0; for (const ch of tok) n += octets(ch); return n; };
  const icsFold = (line) => {
    const out = [];
    let cur = []; let size = 0;
    (String(line).match(/\\[\s\S]|[\s\S]/gu) || []).forEach((tok) => {   // an escape («\,») is one token
      const n = tokenOctets(tok);
      if (size + n > 75) {
        // a continuation line starts with one space; were the text's own space next, a careless reader would trim
        // both and glue two words: the last letter moves down with it
        const carry = /^\s/.test(tok) && cur.length > 1 ? [cur.pop()] : [];
        out.push(cur.join(''));
        cur = [' ', ...carry];
        size = 1 + carry.reduce((s, x) => s + tokenOctets(x), 0);
      }
      cur.push(tok);
      size += n;
    });
    out.push(cur.join(''));
    return out;
  };
  const icsStamp = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  // an all-day event on the date; the alarm at 9:00 the day before (-PT15H from the day's midnight, as Apple Calendar
  // writes «1 day before» for all-day events)
  const buildIcs = (ev) => {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//garage.team//Moya mashina//RU', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT', `UID:${ev.uid}`, `DTSTAMP:${icsStamp(ev.stamp)}`,
      `DTSTART;VALUE=DATE:${ev.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(ev.date, 1).replace(/-/g, '')}`,
      `SUMMARY:${icsText(ev.summary)}`];
    if (ev.description) lines.push(`DESCRIPTION:${icsText(ev.description)}`);
    if (ev.url) lines.push(`URL:${ev.url}`);
    lines.push('TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(ev.alarm || ev.summary)}`,
      'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
    return lines.reduce((all, l) => all.concat(icsFold(l)), []).join('\r\n') + '\r\n';
  };

  /* ---------- a book from a file or the storage: every field checked, the broken ones dropped ---------- */
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const oneLine = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const para = (v, max) => (typeof v === 'string'
    ? v.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) : '');
  const whole = (v, lo, hi) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : null);
  const moment = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
  const sanitizeCar = (c) => {
    if (!isObj(c)) return null;
    const brand = oneLine(c.brand, LEN.brand);
    const model = oneLine(c.model, LEN.model);
    if (!brand && !model) return null;
    const vin = checkVin(typeof c.vin === 'string' ? c.vin : '');
    const km = whole(c.km, 0, MAX_KM);
    return { brand, model, year: whole(c.year, 1900, 2199), engine: oneLine(c.engine, LEN.engine), vin: vin.error ? '' : vin.value,
      km, kmDate: km !== null && parseDate(c.kmDate) ? c.kmDate : null };
  };
  const sanitizeEntry = (e, keys) => {
    if (!isObj(e) || !parseDate(e.date)) return null;
    const works = keys.filter((k) => Array.isArray(e.works) && e.works.indexOf(k) >= 0);   // known marks, fixed order
    const text = para(e.text, LEN.text);
    if (!works.length && !text) return null;
    return { id: typeof e.id === 'string' && ID.test(e.id) ? e.id : newId(), date: e.date, km: whole(e.km, 0, MAX_KM), works, text,
      note: oneLine(e.note, LEN.note), created: moment(e.created), updated: moment(e.updated) };
  };
  // → { ok: true, book, dropped } | { ok: false, error: 'format' | 'newer' | 'big' }
  const sanitizeBook = (obj, keys) => {
    if (!isObj(obj) || obj.format !== FORMAT || !Number.isInteger(obj.version) || obj.version < 1) return { ok: false, error: 'format' };
    if (obj.version > VERSION) return { ok: false, error: 'newer' };
    if (obj.entries !== undefined && !Array.isArray(obj.entries)) return { ok: false, error: 'format' };
    const list = obj.entries || [];
    if (list.length > MAX_ENTRIES) return { ok: false, error: 'big' };
    const seen = new Set();
    const entries = [];
    let dropped = 0;
    list.forEach((e) => {
      const s = sanitizeEntry(e, keys || []);
      if (!s) { dropped += 1; return; }
      while (seen.has(s.id)) s.id = newId();
      seen.add(s.id);
      entries.push(s);
    });
    const r = isObj(obj.reminder) ? obj.reminder : {};
    return { ok: true, dropped, book: { format: FORMAT, version: VERSION, id: typeof obj.id === 'string' && ID.test(obj.id) ? obj.id : newId(),
      car: sanitizeCar(obj.car), reminder: { km: whole(r.km, INTERVAL_KM[0], INTERVAL_KM[1]), months: whole(r.months, INTERVAL_MONTHS[0], INTERVAL_MONTHS[1]) },
      entries } };
  };
  const serial = (book, now) => ({ format: FORMAT, version: VERSION, saved: new Date(now).toISOString(), id: book.id, car: book.car,
    reminder: book.reminder, entries: book.entries });

  /* ---------- merging a copy into the book: the same entry (id or content) once, the newer edit wins ---------- */
  const sameCar = (a, b) => a.brand.toLowerCase() === b.brand.toLowerCase() && a.model.toLowerCase() === b.model.toLowerCase()
    && (!a.vin || !b.vin || a.vin === b.vin);
  const mergeCar = (a, b) => {
    if (!a || !b) return a || b || null;
    if (!sameCar(a, b)) return a;
    const later = b.km !== null && (a.km === null || b.km > a.km);
    return { ...a, year: a.year || b.year, engine: a.engine || b.engine, vin: a.vin || b.vin, km: later ? b.km : a.km, kmDate: later ? b.kmDate : a.kmDate };
  };
  const signature = (e) => [e.date, e.km === null ? '' : e.km, e.works.join('+'), e.text, e.note].join('|');
  const mergeBooks = (cur, inc) => {
    const entries = cur.entries.slice();
    const at = new Map(entries.map((e, i) => [e.id, i]));
    const sigs = new Set(entries.map(signature));
    let added = 0; let updated = 0; let skipped = 0;
    inc.entries.forEach((e) => {
      if (at.has(e.id)) {
        const i = at.get(e.id);
        if (e.updated > entries[i].updated && signature(e) !== signature(entries[i])) {
          sigs.delete(signature(entries[i]));
          entries[i] = e;
          sigs.add(signature(e));
          updated += 1;
        }
        return;
      }
      if (sigs.has(signature(e))) return;                  // the same work entered on another device
      if (entries.length >= MAX_ENTRIES) { skipped += 1; return; }
      at.set(e.id, entries.length);
      entries.push(e);
      sigs.add(signature(e));
      added += 1;
    });
    const reminder = cur.reminder.km || cur.reminder.months ? cur.reminder : inc.reminder;
    return { book: { ...cur, id: cur.id || inc.id, car: mergeCar(cur.car, inc.car), reminder: { ...reminder }, entries }, added, updated, skipped };
  };

  /* ---------- storage: this browser only; the calls throw when storage is blocked (private modes, settings) ---------- */
  const ls = () => window.localStorage;
  const store = {
    probe() {
      try { ls().setItem(`${KEY}.probe`, '1'); ls().removeItem(`${KEY}.probe`); return true; } catch (_) { return false; }
    },
    read() {
      let raw = null;
      try { raw = ls().getItem(KEY); } catch (_) { return { status: 'off' }; }
      if (raw === null) return { status: 'empty' };
      try { return { status: 'ok', obj: JSON.parse(raw), raw }; } catch (_) { return { status: 'broken', raw }; }
    },
    write(obj) {
      try { ls().setItem(KEY, JSON.stringify(obj)); return 'ok'; } catch (e) {
        const full = e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
        return full ? 'full' : 'off';
      }
    },
    // an unreadable saved book is set aside once before the first save over it
    keep(raw) { try { ls().setItem(`${KEY}.broken`, raw); } catch (_) { /* no room for the copy: the save goes on */ } },
    clear() {
      try { ls().removeItem(KEY); ls().removeItem(`${KEY}.broken`); return 'ok'; } catch (_) { return 'off'; }
    },
  };

  /* ---------- the car in words ---------- */
  const carTitle = (c) => [c.brand, c.model].filter(Boolean).join(' ');
  const engineText = (e) => (/^\d{1,2}([.,]\d{1,2})?$/.test(e) ? `${e.replace('.', ',')}${NB}л` : e);

  /* ---------- the request form on any page: «Заполнить из «Моей машины»» (build/knizhka.py fill_button) ---------- */
  const fillButtons = Array.from(document.querySelectorAll('[data-kn-fill]'));
  const savedCar = () => {
    const r = store.read();
    if (r.status !== 'ok') return null;
    const s = sanitizeBook(r.obj, []);
    return s.ok ? s.book.car : null;
  };
  const syncFill = (car) => fillButtons.forEach((btn) => {
    btn.hidden = !car;
    const name = btn.querySelector('[data-kn-fill-car]');
    if (name) name.textContent = car ? [carTitle(car), car.year].filter(Boolean).join(' · ') : '';
  });
  const fillRequest = (btn, car) => {
    const form = btn.closest('form');
    if (!form) return;
    // form.js keeps the mode in a hidden field: '1' lists to choose from, '2' the car typed in; its toggle switches it
    const mode = form.querySelector('input[name="request_part[select_car_type]"]');
    const toggle = form.querySelector('[data-mode-toggle]');
    if (mode && mode.value !== '2' && toggle) toggle.click();
    const fields = [['#text_car_brand', car.brand], ['#text_car_model', car.model], ['#text_car_year', car.year ? String(car.year) : ''],
      ['#text_car_type', car.engine ? engineText(car.engine) : ''], ['#car_vin', car.vin]];
    fields.forEach(([sel, value]) => {
      const f = form.querySelector(sel);
      if (!f || !value) return;
      f.value = value;
      f.dispatchEvent(new Event('input', { bubbles: true }));   // clears a «fill in the field» mark of form.js
    });
    if (G.toast) G.toast(btn.dataset.knFill);
    // with a mouse, straight to what is still empty (on a phone that would throw the keyboard up)
    const empty = fields.slice(0, 4).map(([sel]) => form.querySelector(sel)).find((f) => f && !f.value.trim());
    if (empty && G.canHover) empty.focus();
  };
  if (fillButtons.length) {
    fillButtons.forEach((btn) => btn.addEventListener('click', () => {
      const car = savedCar();
      syncFill(car);
      if (car) fillRequest(btn, car);
    }));
    syncFill(savedCar());
    addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) syncFill(savedCar()); });
    addEventListener('pageshow', (e) => { if (e.persisted) syncFill(savedCar()); });
  }

  G.knizhka = {
    KEY, FORMAT, VERSION, NB, LIMITS: { LEN, INTERVAL_KM, INTERVAL_MONTHS, MAX_ENTRIES, MAX_FILE, SOON },
    parseDate, pad, addDays, addMonths, daysBetween, localToday, fmtNum, parseWhole, parseKm, oneLine, para,
    normalizeVin, checkVin, newId, emptyBook, hasData, isTo, newestFirst, forecast, sanitizeBook, mergeBooks, serial,
    icsText, icsFold, buildIcs, store, carTitle, engineText, syncFill,
  };
})();

/* ============================================================
   vremya: «Когда удобно приехать?» — a wish for the day and the part of the day in the request form (step 2) and in
   the call-back modal. data-vremya (build/vremya.py) holds the week of D.HOURS in minutes, the parts of the day and
   the texts; the 14 days are counted here in Moscow time, and today's parts that are over are left out.
   The choice is one line at the top of the text the backend already receives («Удобно приехать: пт, 2 октября,
   утром (9–12)»): replaced when the choice changes, removed when it is cleared. Everything else in the text stays as
   the visitor (or «Что стучит?», «Зима») wrote it, and a line edited by hand is the visitor's own text from then on.
   Without JS the picker stays hidden and the form is as it was.
   ============================================================ */
(() => {
  'use strict';
  const G = (window.G = window.G || {});
  const TZ = 'Europe/Moscow';   // Nizhny Novgorod keeps Moscow time: UTC+3 all year, no daylight saving
  const UTC_OFFSET = 180;       // minutes, for a browser without time zone data
  const LIVE_DELAY = 450;       // arrow keys run through the days: the screen reader hears the line once they stop
  const WEEKDAY = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  const WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  const WD_FULL = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const STEP = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

  /* ---------- the Moscow calendar of a Date: { y, m (1–12), d, wd (0 = Monday), min (since midnight) } ----------
     the approach of otkryto.js: Intl with the Moscow zone, UTC+3 arithmetic when the browser has no zone data */
  let clock = null;
  const moscow = (date) => {
    try {
      clock = clock || new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false });
      const p = {};
      clock.formatToParts(date).forEach((x) => { p[x.type] = x.value; });
      // % 24: some engines say «24» at midnight
      const now = { y: Number(p.year), m: Number(p.month), d: Number(p.day), wd: WEEKDAY[p.weekday], min: (Number(p.hour) % 24) * 60 + Number(p.minute) };
      if (now.wd !== undefined && !p.dayPeriod && [now.y, now.m, now.d, now.min].every(Number.isFinite)) return now;
    } catch (_) { /* no time zone data: UTC+3 below */ }
    const t = new Date(date.getTime() + UTC_OFFSET * 60000);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), wd: (t.getUTCDay() + 6) % 7, min: t.getUTCHours() * 60 + t.getUTCMinutes() };
  };

  const pad = (n) => String(n).padStart(2, '0');
  const hm = (min) => (min % 60 ? Math.floor(min / 60) + ':' + pad(min % 60) : String(min / 60));   // 540 «9», 570 «9:30»
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const fill = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

  /* ---------- the logic of one picker, without the page (tests/vremya_cases.cjs runs it in node) ---------- */
  const create = (conf) => {
    const { week, parts, lead, t } = conf;
    const TIME = '\\d{1,2}(?::\\d{2})?';
    // exactly the line this script writes; anything else in the text belongs to the visitor
    const shape = new RegExp(`^\\s*${escRe(t.prefix)} (${WD.join('|')}), (\\d{1,2}) (${MONTHS.join('|')})`
      + `(?:, (?:(${parts.map((p) => escRe(p.word)).join('|')}) \\((${TIME})–(${TIME})\\)|(${escRe(t.any_line)})))?\\s*$`);

    // the window of conf.days days from today: each day open / closed / late (today, every part over) with its parts
    const days = (now) => {
      const list = [];
      for (let i = 0; i < conf.days; i += 1) {
        const c = new Date(Date.UTC(now.y, now.m - 1, now.d + i));   // calendar arithmetic: months and years roll over
        const day = { key: `${c.getUTCFullYear()}-${pad(c.getUTCMonth() + 1)}-${pad(c.getUTCDate())}`, y: c.getUTCFullYear(),
          m: c.getUTCMonth() + 1, d: c.getUTCDate(), wd: (c.getUTCDay() + 6) % 7, offset: i, state: 'open', note: '', slots: [] };
        const spec = (conf.closedDates || []).includes(day.key) ? null :
          (conf.calendarThrough && day.key > conf.calendarThrough ? { note: 'График уточняется по телефону' } : week[day.wd]);
        if (Array.isArray(spec)) {
          // a part of the day is its window cut by the day's hours; today it is offered while `lead` minutes of it are left
          day.slots = parts.map((p) => ({ key: p.key, word: p.word, title: p.title, from: Math.max(p.from, spec[0]), to: Math.min(p.to, spec[1]) }))
            .filter((s) => s.to > s.from && (i > 0 || now.min <= s.to - lead));
          if (i === 0 && !day.slots.length) day.state = 'late';
        } else if (spec && spec.note) {
          day.note = spec.note;   // a day with a note instead of hours («по предварительной записи»): only «Любое время»
        } else {
          day.state = 'closed';   // null: not in D.HOURS
        }
        list.push(day);
      }
      return list;
    };

    // what a day's chip shows and what a screen reader hears: «пятница, 2 октября, сегодня», «воскресенье, 4 октября, выходной»
    const dayLabel = (day) => {
      const when = day.offset === 0 ? t.today : day.offset === 1 ? t.tomorrow : '';
      const why = day.state === 'closed' ? t.closed : day.state === 'late' ? t.late : day.note;
      return { wd: WD[day.wd], num: pad(day.d), tag: day.state === 'closed' ? t.closed : when || MONTHS_SHORT[day.m - 1],
        sr: [`${WD_FULL[day.wd]}, ${day.d} ${MONTHS[day.m - 1]}`, when, why].filter(Boolean).join(', ') };
    };
    // a part's chip: «Утром» over «9–12»; a screen reader hears «утром, с 9 до 12»
    const partLabel = (slot) => {
      const from = hm(slot.from);
      const to = hm(slot.to);
      return { title: slot.title, hours: `${from}–${to}`, sr: fill(t.part_sr, { word: slot.word, from, to }) };
    };

    const lineFor = (day, part) => {
      const slot = day.slots.find((s) => s.key === part);
      let line = `${t.prefix} ${WD[day.wd]}, ${day.d} ${MONTHS[day.m - 1]}`;
      if (part === 'any') line += `, ${t.any_line}`;
      else if (slot) line += `, ${slot.word} (${hm(slot.from)}–${hm(slot.to)})`;
      return line;
    };

    const isLine = (l) => shape.test(l);
    // the text with `line` at the top (or without any line of ours when `line` is empty); the rest stays as it was
    const withLine = (text, line) => {
      const rest = String(text == null ? '' : text).split('\n').filter((l) => !isLine(l)).join('\n');
      // with a line and nothing else the text ends in a line break: a tap under it starts a new line, not our line
      return line ? `${line}\n${rest}` : rest;
    };

    // the choice a line of ours in the text stands for: { date, part } | { invalid } | null when there is no such line
    const parse = (text, list) => {
      const lines = String(text == null ? '' : text).split('\n');
      for (let i = 0; i < lines.length; i += 1) {
        const m = shape.exec(lines[i]);
        if (!m) continue;
        const day = list.find((x) => WD[x.wd] === m[1] && x.d === Number(m[2]) && MONTHS[x.m - 1] === m[3]);
        if (!day || day.state !== 'open') return { invalid: true };
        if (m[7]) return { date: day.key, part: 'any' };
        if (!m[4]) return { date: day.key, part: null };
        const slot = day.slots.find((s) => s.word === m[4]);
        if (!slot || hm(slot.from) !== m[5] || hm(slot.to) !== m[6]) return { invalid: true };
        return { date: day.key, part: slot.key };
      }
      return null;
    };

    return { days, dayLabel, partLabel, lineFor, withLine, isLine, parse };
  };

  /* ---------- the picker on the page ---------- */
  const valid = (c) => !!c && Array.isArray(c.week) && c.week.length === 7 && Array.isArray(c.parts) && c.parts.length > 0
    && c.parts.every((p) => p && typeof p.key === 'string' && typeof p.word === 'string' && typeof p.title === 'string' && p.from < p.to)
    && Number.isFinite(c.lead) && Number.isInteger(c.days) && c.days > 0 && !!c.t
    && ['prefix', 'any', 'any_line', 'today', 'tomorrow', 'closed', 'late', 'part_sr', 'expired', 'cleared', 'where'].every((k) => typeof c.t[k] === 'string');
  const same = (a, b) => (!a && !b) || (!!a && !!b && a.date === b.date && a.part === b.part);

  const mount = (root, conf, field) => {
    const api = create(conf);
    const t = conf.t;
    const $ = (s) => root.querySelector(s);
    const daysBox = $('[data-vr-days]');
    const partsBox = $('[data-vr-parts]');
    const clearBtn = $('[data-vr-clear]');
    const status = $('[data-vr-status]');
    const lineOut = $('[data-vr-line]');
    const live = $('[data-vr-live]');
    const body = $('[data-vr-body]');
    const toggle = $('[data-vr-toggle]');   // the modal's picker is folded: its question opens the days
    if (!daysBox || !partsBox || !clearBtn || !status || !lineOut || !live || !body) return null;

    let open = !toggle;
    let list = [];
    let key = '';
    let sel = null;        // { date: 'YYYY-MM-DD', part: key | 'any' | null }
    let writing = false;   // our own input event: nothing to read back
    let liveTimer = 0;

    const selDay = () => (sel ? list.find((d) => d.key === sel.date) : null);
    const currentLine = () => { const day = selDay(); return day ? api.lineFor(day, sel.part) : ''; };

    /* chips: buttons with the radio role (a named input would add a field to what the form posts) */
    const radio = (cls, label) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.tabIndex = -1;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', 'false');
      b.setAttribute('aria-label', label);
      return b;
    };
    const span = (cls, text) => {
      const s = document.createElement('span');
      s.className = cls;
      s.textContent = text;
      s.setAttribute('aria-hidden', 'true');
      return s;
    };
    const dayChip = (day) => {
      const l = api.dayLabel(day);
      const b = radio('vr-day', l.sr);
      b.dataset.date = day.key;
      if (day.offset === 0) b.classList.add('is-today');
      if (day.state !== 'open') { b.disabled = true; b.classList.add('is-' + day.state); }
      b.append(span('vr-day__wd', l.wd), ' ', span('vr-day__d', l.num), ' ', span('vr-day__tag', l.tag));   // spaces: copied text reads «пт 02 окт»
      return b;
    };
    const partChip = (slot) => {
      const l = api.partLabel(slot);
      const b = radio('vr-part', l.sr);
      b.dataset.part = slot.key;
      b.append(span('vr-part__t', l.title), ' ', span('vr-part__h', l.hours));
      return b;
    };
    const anyChip = () => {
      const b = radio('vr-part vr-part--any', t.any);
      b.dataset.part = 'any';
      b.append(span('vr-part__t', t.any));
      return b;
    };

    /* roving tabindex: one tab stop per group, on the checked chip or the first one that can be chosen */
    const radios = (box) => Array.from(box.querySelectorAll('[role="radio"]'));
    const paint = (box, attr, value) => {
      const all = radios(box);
      const on = all.find((b) => !b.disabled && b.dataset[attr] === value);
      const stop = on || all.find((b) => !b.disabled);
      all.forEach((b) => { b.setAttribute('aria-checked', String(b === on)); b.tabIndex = b === stop ? 0 : -1; });
    };
    const buildDays = () => { daysBox.textContent = ''; list.forEach((d) => daysBox.append(dayChip(d))); };
    const buildParts = () => {
      const day = selDay();
      partsBox.textContent = '';
      partsBox.hidden = !day;
      if (!day) return;
      [...day.slots.map(partChip), anyChip()].forEach((b, i) => {
        b.style.setProperty('--i', String(i));   // the chips come in one after another (vremya.css)
        partsBox.append(b);
      });
    };
    const render = (dayChanged) => {
      paint(daysBox, 'date', sel && sel.date);
      if (dayChanged) buildParts();
      paint(partsBox, 'part', sel && sel.part);
    };
    const showStatus = (expired) => {
      const line = currentLine();
      status.hidden = !line && !expired;
      status.classList.toggle('is-warn', !line && !!expired);
      lineOut.textContent = line || (expired ? t.expired : '');
      clearBtn.hidden = !sel;
      root.classList.toggle('is-set', !!sel);
    };
    const announce = (text, soon) => {
      clearTimeout(liveTimer);
      liveTimer = setTimeout(() => { live.textContent = text; }, soon ? 60 : LIVE_DELAY);
    };

    /* the text field: the line goes in, is replaced or comes out; an input event tells the form's own listeners.
       A visitor typing in it (a choice taken back by the clock) keeps the caret: the change is above it, so the
       caret keeps its distance from the end */
    const write = () => {
      const before = field.value;
      const next = api.withLine(before, currentLine());
      if (next === before) return;
      const typing = document.activeElement === field;
      const fromEnd = typing ? [before.length - field.selectionStart, before.length - field.selectionEnd] : null;
      field.value = next;
      if (fromEnd) field.setSelectionRange(Math.max(0, next.length - fromEnd[0]), Math.max(0, next.length - fromEnd[1]));
      writing = true;
      try { field.dispatchEvent(new Event('input', { bubbles: true })); } finally { writing = false; }
    };

    const choose = (next) => {
      const dayChanged = (sel && sel.date) !== (next && next.date);
      sel = next;
      render(dayChanged);
      write();
      showStatus(false);
      announce(sel ? `${t.where} ${currentLine()}` : t.cleared, !sel);
    };
    const focusChip = (box, attr, value) => {
      const b = radios(box).find((x) => x.dataset[attr] === value);
      if (!b) return;
      b.focus({ preventScroll: true });
      b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: G.reducedMotion ? 'auto' : 'smooth' });
    };
    const pickDay = (b, byKey) => {
      const day = list.find((d) => d.key === b.dataset.date);
      if (!day || day.state !== 'open') return;
      // the part stays when the new day has it too: Saturday's evening is shorter, it is still the evening
      const part = sel && (sel.part === 'any' || day.slots.some((s) => s.key === sel.part)) ? sel.part : null;
      if (!same(sel, { date: day.key, part })) choose({ date: day.key, part });
      if (byKey) focusChip(daysBox, 'date', day.key);
    };
    const pickPart = (b, byKey) => {
      if (!sel) return;
      if (sel.part !== b.dataset.part) choose({ date: sel.date, part: b.dataset.part });
      if (byKey) focusChip(partsBox, 'part', b.dataset.part);
    };

    // arrows move and choose, as in a group of radio buttons; the closed days are stepped over
    const onKey = (box, pick) => (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const items = radios(box).filter((b) => !b.disabled);
      const i = items.indexOf(e.target);
      if (i < 0) return;
      let j;
      if (e.key in STEP) j = (i + STEP[e.key] + items.length) % items.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = items.length - 1;
      else return;
      e.preventDefault();
      pick(items[j], true);
    };
    daysBox.addEventListener('keydown', onKey(daysBox, pickDay));
    partsBox.addEventListener('keydown', onKey(partsBox, pickPart));
    daysBox.addEventListener('click', (e) => { const b = e.target.closest('.vr-day'); if (b && !b.disabled) pickDay(b, false); });
    partsBox.addEventListener('click', (e) => { const b = e.target.closest('.vr-part'); if (b) pickPart(b, false); });
    clearBtn.addEventListener('click', () => {
      choose(null);
      // the button hides itself: the keyboard focus goes to the days (to the question when they are folded)
      const stop = open ? daysBox.querySelector('[tabindex="0"]') : toggle;
      if (stop) stop.focus({ preventScroll: true });
    });

    const setOpen = (v) => {
      open = v;
      body.hidden = !v;
      if (toggle) toggle.setAttribute('aria-expanded', String(v));
      root.classList.toggle('is-open', v);
    };
    if (toggle) toggle.addEventListener('click', () => setOpen(!open));

    // the text is the truth: a line removed or changed by hand clears the chips; a line of ours sets them
    // (a form the browser restored after a reload); repair: a restored line for a day already gone is taken out
    const sync = (repair) => {
      const found = api.parse(field.value, list);
      if (found && found.invalid && repair) field.value = api.withLine(field.value, '');
      const next = found && !found.invalid ? found : null;
      if (same(next, sel)) return;
      const dayChanged = (sel && sel.date) !== (next && next.date);
      sel = next;
      render(dayChanged);
      showStatus(false);
    };
    field.addEventListener('input', () => { if (!writing) sync(false); });

    // the modal's form is reset when the dialog closes (form.js): the field empties itself, the chips follow
    if (field.form) {
      field.form.addEventListener('reset', () => {
        clearTimeout(liveTimer);
        live.textContent = '';
        const dayChanged = !!sel;
        sel = null;
        render(dayChanged);
        showStatus(false);
        if (toggle) setOpen(false);
      });
    }

    // a new day (midnight) or today's part that is over: the days are built again; a choice that is gone is taken back
    const refresh = (now) => {
      const next = api.days(now);
      const k = next.map((d) => `${d.key}:${d.state}:${d.slots.map((s) => s.key).join('.')}`).join('|');
      if (k === key) return;
      key = k;
      list = next;
      const had = root.contains(document.activeElement) ? document.activeElement : null;
      buildDays();
      let expired = false;
      const day = selDay();
      if (sel && !(day && day.state === 'open' && (!sel.part || sel.part === 'any' || day.slots.some((s) => s.key === sel.part)))) {
        sel = null;
        expired = true;
      }
      render(true);
      if (expired) { write(); announce(t.expired, true); }
      showStatus(expired);
      if (had && !root.contains(document.activeElement)) {
        const stop = (had.dataset.part && partsBox.querySelector('[tabindex="0"]')) || daysBox.querySelector('[tabindex="0"]');
        if (stop) stop.focus({ preventScroll: true });
      }
    };

    return {
      field,
      ownText: () => api.withLine(field.value, ''),
      start(now) {
        refresh(now);
        sync(true);
        setOpen(open || !!sel);   // a choice restored with the form is shown open
        root.hidden = false;
      },
      refresh,
    };
  };

  /* ---------- start: every [data-vremya] with its text field; one minute clock for all ---------- */
  const pickers = [];
  G.vremya = {
    create,
    moscow,
    // form.js, step 2: the text of the field without the picker's line (the line alone does not describe the task)
    ownText: (el) => {
      const p = pickers.find((x) => x.field === el);
      return p ? p.ownText() : (el ? el.value : '');
    },
  };

  // whatever goes wrong with one picker, it stays hidden and the form works as before; site.js goes on
  const activate = (root) => {
    let conf = null;
    try { conf = JSON.parse(root.dataset.vremya); } catch (_) { conf = null; }
    const field = document.getElementById(root.dataset.vrFor || '');
    if (!valid(conf) || !field || !('value' in field)) return;
    try {
      const p = mount(root, conf, field);
      if (!p) return;
      p.start(moscow(new Date()));
      pickers.push(p);
      if (pickers.length === 1) watchClock();
    } catch (_) {
      root.hidden = true;
    }
  };

  function watchClock() {
    let timer = 0;
    const tick = () => {
      clearTimeout(timer);
      // next look right after the minute turns, and none while the tab is hidden
      if (document.visibilityState !== 'hidden') timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 200);
      const at = moscow(new Date());
      pickers.forEach((p) => { try { p.refresh(at); } catch (_) { /* this picker keeps its days; the next minute tries again */ } });
    };
    timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 200);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') clearTimeout(timer); else tick(); });
    addEventListener('pageshow', (e) => { if (e.persisted) tick(); });
  }

  // No hidden calendars, date formatting or minute timer before the first visit to either form.
  document.querySelectorAll('[data-vremya]').forEach((root) => {
    const host = root.closest('dialog, [data-panel]');
    const shown = () => !host || host.matches('dialog[open], [data-panel].is-active');
    if (shown() || !('MutationObserver' in window)) {
      activate(root);
      return;
    }
    const observer = new MutationObserver(() => {
      if (!shown()) return;
      observer.disconnect();
      activate(root);
    });
    observer.observe(host, { attributes: true, attributeFilter: ['class', 'open'] });
  });
})();

/* ============================================================
   «Неон» (build/neon.py, neon.css)
   1. The footer sign: dark until the strip comes into view, then it strikes on once and stays lit.
   2. The 404 sign: the broken tube catches after its start-up (CSS); from then on it buzzes briefly every 6–15 s,
      only while the sign is on screen and the tab is visible — between buzzes nothing runs at all.
   Without JavaScript and with reduced motion every tube simply burns (the CSS default).
   ============================================================ */
(() => {
  'use strict';
  const G = window.G || {};
  if (G.reducedMotion || !('IntersectionObserver' in window)) return;

  /* ---------- 1. the footer sign ---------- */
  // The observer's first report says where the sign is when the page opens: on screen (a short page, a reload at the
  // bottom) it simply stays lit; below the fold it goes dark (unseen) and strikes on once it is well in view.
  const strip = document.querySelector('[data-neon-sign]');
  const stripSign = strip && strip.firstElementChild;
  const ON_AT = 0.6;        // share of the sign that must be on screen
  if (stripSign) {
    let first = true;
    const io = new IntersectionObserver((entries) => {
      const en = entries[entries.length - 1];
      if (first) {
        first = false;
        if (en.isIntersecting) io.disconnect(); else strip.classList.add('is-off');
        return;
      }
      if (!en.isIntersecting || en.intersectionRatio < ON_AT - 0.05) return;
      io.disconnect();
      strip.classList.replace('is-off', 'is-on');
    }, { threshold: ON_AT });
    io.observe(stripSign);
  }

  /* ---------- 2. the broken tube of the 404 ---------- */
  const scene = document.querySelector('[data-neon-404]');
  const tube = scene && scene.querySelector('.neon-404__tube');
  if (!tube) return;
  const BUZZ = ['is-buzz-1', 'is-buzz-2', 'is-buzz-3'];
  const PAUSE_MIN = 6000;   // ms between two buzzes…
  const PAUSE_MAX = 15000;  // …at random, so it never beats like a clock
  let steady = false;
  let onScreen = false;
  let timer = 0;

  const schedule = () => {
    clearTimeout(timer);
    timer = 0;
    if (steady && onScreen && !document.hidden) timer = setTimeout(buzz, PAUSE_MIN + Math.random() * (PAUSE_MAX - PAUSE_MIN));
  };
  function buzz() {
    timer = 0;
    if (!onScreen || document.hidden) return;
    // a buzz whose end was never reported (the tab was hidden at that moment): clear it and wait for the next one
    if (BUZZ.some((c) => scene.classList.contains(c))) { scene.classList.remove(...BUZZ); schedule(); return; }
    scene.classList.add(BUZZ[Math.floor(Math.random() * BUZZ.length)]);
  }
  const settle = () => {
    if (steady) return;
    steady = true;
    scene.classList.add('is-steady');
    schedule();
  };

  // the start-up flicker or a buzz is over (the event of the tube itself, not of its light on the wall)
  tube.addEventListener('animationend', (e) => {
    if (e.target !== tube) return;
    if (!steady) { settle(); return; }
    scene.classList.remove(...BUZZ);
    schedule();
  });
  // in case animationend never comes (the page opened in a background tab): the start-up's own length, from the CSS
  const cs = getComputedStyle(tube);
  setTimeout(settle, (parseFloat(cs.animationDelay) + parseFloat(cs.animationDuration)) * 1000 + 250 || 6000);

  new IntersectionObserver((entries) => {
    onScreen = entries.some((en) => en.isIntersecting);
    schedule();
  }).observe(tube);
  document.addEventListener('visibilitychange', schedule);
})();

/* ============================================================
   «Фонарь по кирпичу» (fonar): the dark sections of the site are an old brick wall at night, and the mouse carries
   a hand lamp along it — a soft warm pool that trails the cursor and shows brick and mortar inside it, a shade
   warmer under the pendant over «Как у нас». The light goes out when the cursor leaves the wall or rests a while.
   Hook: data-fonar on the sections (build/fonar.py, which also draws the wall tile); styles: fonar.css.
   What keeps it cheap:
     1. nothing at all without a mouse (hover + fine pointer) or with reduced motion: no layers, no listeners;
     2. the lamp travels in legs: the script plans at most GAP-spaced legs from the pointer events, and each leg is
        a pair of compositor animations (Web Animations, one start time) — the pool goes to the cursor and the wall
        inside it goes the other way by exactly as much, so the bricks stay put on the page. The frames in between
        are the compositor's: no script, no restyle, no re-layering. (A transform written every frame re-layers
        the whole page in Chromium: measured, see notes/fishka-fonar.md.) No requestAnimationFrame loop at all;
     3. when the cursor stops, the last leg runs out and nothing runs; over the first screen, a light section or the
        form the script does nothing but store the cursor;
     4. layout is read in one batch when the page changes size (ResizeObserver), never while the light moves;
        the pointer and scroll handlers only store numbers; lights switch with opacity (CSS transitions).
   ============================================================ */
(() => {
  'use strict';
  const hosts = Array.from(document.querySelectorAll('[data-fonar]'));
  if (!hosts.length || !('ResizeObserver' in window) || !Element.prototype.animate) return;
  const fineMq = matchMedia('(hover: hover) and (pointer: fine)');    // the same queries as G.canHover / G.reducedMotion,
  const calmMq = matchMedia('(prefers-reduced-motion: reduce)');      // but followed live (a mouse plugged in, a setting)

  const DUR = 280;        // ms, one leg; a new leg starts from wherever the light is, so the lamp trails the hand
  const EASE = 'cubic-bezier(0.22, 0.7, 0.35, 1)';   // quick start, long soft arrival
  const GAP = 70;         // ms: legs are planned at most this often, the compositor draws every frame in between
  const LEG = 320;        // px: the longest leg; a flick is chased in several legs (the wall is this much larger)
  const IDLE = 2600;      // ms of stillness before the light goes out
  const FADE = 1000;      // ms: the fade-out of .fonar__beam in fonar.css; its layers are kept that long
  const PENDANT = '.svet-mini .svet-lamp__bulb';   // the lamp over «Как у нас» (build/svet.py) and its heading
  const PENDANT_ON = '.svet-lit';                  // (.is-in once the heading has scrolled in and the lamp is on)

  let zones = [];
  let D = 0; let R = 0; let TW = 0; let TH = 0;       // diameter and radius of the light, size of the wall tile
  let px = 0; let py = 0; let sx = 0; let sy = 0;     // the cursor (viewport px) and the scroll of the page
  let pointer = false; let awake = false; let shining = false;
  let lastMove = 0; let lastLeg = -1e9; let legTimer = 0; let idleTimer = 0; let running = false; let ro = null;
  let leg = null;                                     // { p, q, clock }: the light's top-left on the page, from p to q

  const div = (cls, parent) => { const n = document.createElement('div'); n.className = cls; parent.appendChild(n); return n; };
  const find = (host, sel) => { try { return sel ? host.querySelector(sel) : null; } catch (_) { return null; } };
  const T = (x, y) => `translate(${x}px, ${y}px)`;
  // the colour the section is painted with («r, g, b»): its own background, or the page's where it has none
  function ground(el) {
    for (let n = el; n; n = n.parentElement) {
      const m = getComputedStyle(n).backgroundColor.match(/[\d.]+/g);
      if (m && (m.length < 4 || Number(m[3]) === 1)) return m.slice(0, 3).join(', ');
    }
    return '7, 8, 7';   // --black (the page always has a ground; this is only a fallback)
  }

  /* ---------- layers: created on the first run, removed when the mouse or the motion setting goes ---------- */
  function build() {
    zones = hosts.map((host) => {
      const layer = div('fonar', host);            // absolutely placed, painted under everything (z-index −1): its
      layer.setAttribute('aria-hidden', 'true');   // place in the markup does not matter, the end keeps :first-child
      layer.style.setProperty('--fonar-ground', ground(host));   // rules of the section intact
      const beam = div('fonar__beam', layer);
      div('fonar__glow', beam);                    // the light and its ground, and the fall-off (the veil, last):
      const wall = div('fonar__wall', beam);       // never restyled (fonar.css)
      const bulb = host.querySelector(PENDANT);
      const pool = bulb ? div('fonar__pool', beam) : null;
      div('fonar__veil', beam);
      host.classList.add('is-fonar');
      // the layer is placed on its section: a section that is not positioned (the 404 block) is made the anchor,
      // or the layer would stretch over the first screen from the top of the page
      if (getComputedStyle(host).position === 'static') host.classList.add('is-fonar-anchor');
      return { host, layer, beam, wall, pool, bulb, lamp: bulb && bulb.closest(PENDANT_ON), after: find(host, host.getAttribute('data-fonar-after')),
        x: 0, y: 0, w: 0, h: 0, from: 0, wx: 0, wy: 0, pw: 0, ph: 0, lit: false, fading: 0, anims: [] };
    });
  }
  function unbuild() {
    zones.forEach((z) => { clearTimeout(z.fading); z.anims.forEach((a) => a.cancel()); z.layer.remove(); z.host.classList.remove('is-fonar', 'is-fonar-anchor'); });
    zones = [];
    leg = null;
  }

  /* ---------- geometry: one batched read (ResizeObserver runs it right after layout), then one write per wall ---------- */
  function measure() {
    if (!zones.length) return;
    sx = scrollX; sy = scrollY;
    D = zones[0].beam.offsetWidth; R = D / 2;
    if (!TW) {   // the tile's size, as build/fonar.py wrote it into the wall's rule («408px 160px»)
      const [w, h] = getComputedStyle(zones[0].wall).backgroundSize.split(' ').map(parseFloat);
      TW = w > 0 ? w : 0; TH = h > 0 ? h : 0;
    }
    zones.forEach((z) => {
      const r = z.layer.getBoundingClientRect();
      z.x = r.left + sx; z.y = r.top + sy; z.w = r.width; z.h = r.height;
      z.from = z.after ? Math.max(z.y, z.after.getBoundingClientRect().bottom + sy) : z.y;
      if (z.bulb) {
        const b = z.bulb.getBoundingClientRect();
        z.wx = b.left + b.width / 2 + sx; z.wy = b.top + b.height / 2 + sy;
        z.pw = z.pool.offsetWidth; z.ph = z.pool.offsetHeight;
      }
    });
    // the wall covers the pool, one tile to lay it on the page grid and one leg of travel (see move())
    const ww = `${Math.ceil(D + TW + LEG)}px`; const wh = `${Math.ceil(D + TH + LEG)}px`;
    zones.forEach((z) => { if (z.wall.style.width !== ww || z.wall.style.height !== wh) { z.wall.style.width = ww; z.wall.style.height = wh; } });
    if (shining) { lastLeg = -1e9; plan(); }   // the page moved under the lamp: a new leg from the new places
  }

  /* ---------- a leg: the pool goes from p to q, the wall inside it the other way, the warm patch with the wall ---------- */
  function move(z, p, q, t0) {
    // the wall's corner on the page grid of the tile, fixed for the whole leg: at both ends it is at or left of / above
    // the pool's corner, and never more than a tile plus a leg away, which is what the wall's size allows for
    const gx = Math.floor(Math.min(p[0], q[0]) / TW) * TW; const gy = Math.floor(Math.min(p[1], q[1]) / TH) * TH;
    const opts = { duration: DUR, easing: EASE, fill: 'forwards' };
    const next = [
      z.beam.animate([{ transform: T(p[0] - z.x, p[1] - z.y) }, { transform: T(q[0] - z.x, q[1] - z.y) }], opts),
      z.wall.animate([{ transform: T(gx - p[0], gy - p[1]) }, { transform: T(gx - q[0], gy - q[1]) }], opts),
    ];
    if (z.pool) {
      const ox = Math.round(z.wx - z.pw / 2); const oy = Math.round(z.wy - z.ph * 0.2);
      next.push(z.pool.animate([{ transform: T(ox - p[0], oy - p[1]) }, { transform: T(ox - q[0], oy - q[1]) }], opts));
    }
    // one start time for all of them: the pool and the wall move in step, frame by frame, on the compositor
    if (t0 != null) next.forEach((a) => { a.startTime = t0; });
    z.anims.forEach((a) => a.cancel());
    z.anims = next;
    return next[0];
  }
  function light(z, on) {
    z.lit = on;
    clearTimeout(z.fading);
    z.fading = on ? 0 : setTimeout(() => { z.fading = 0; z.beam.classList.remove('is-live'); }, FADE);
    if (on && z.pool) z.pool.hidden = !(z.lamp && z.lamp.classList.contains('is-in'));   // the pendant must be on
    z.beam.classList.toggle('is-on', on);
    if (on) z.beam.classList.add('is-live');
  }
  // where the light is now (its top-left on the page): the running leg's progress, no layout involved
  function here() {
    if (!leg) return null;
    const k = leg.clock ? leg.clock.effect.getComputedTiming().progress : null;
    const f = k == null ? 1 : k;
    return [Math.round(leg.p[0] + (leg.q[0] - leg.p[0]) * f), Math.round(leg.p[1] + (leg.q[1] - leg.p[1]) * f)];
  }
  // is the cursor (viewport px) on the wall of some zone? Cached numbers only, no layout
  const onWall = (x, y) => zones.some((z) => x + sx >= z.x && x + sx < z.x + z.w && y + sy >= z.from && y + sy < z.y + z.h);
  const touches = (z, b) => b[1] + D > z.y && b[1] < z.y + z.h && b[0] + D > z.x && b[0] < z.x + z.w;

  function step() {
    legTimer = 0;
    lastLeg = performance.now();
    const on = pointer && awake && onWall(px, py);
    const target = [Math.round(px + sx - R), Math.round(py + sy - R)];
    const p = (shining && here()) || target;         // a dark lamp is switched on in the hand, it does not fly in
    const dx = target[0] - p[0]; const dy = target[1] - p[1]; const dist = Math.hypot(dx, dy);
    const q = dist > LEG ? [Math.round(p[0] + (dx * LEG) / dist), Math.round(p[1] + (dy * LEG) / dist)] : target;
    const t0 = document.timeline ? document.timeline.currentTime : null;
    let clock = null;
    shining = false;
    zones.forEach((z) => {
      const want = on && (touches(z, p) || touches(z, q));
      if (want || z.lit || z.fading) { const a = move(z, p, q, t0); clock = clock || a; }   // a fading light follows too
      if (want !== z.lit) light(z, want);
      if (want) shining = true;
    });
    leg = { p, q, clock };
    if (shining && dist > LEG) plan();   // still far behind the hand: the next leg
    else armIdle();
  }
  // plan a leg now, or as soon as GAP has passed since the last one (one timer at most)
  function plan() {
    if (legTimer || !running || !D || !TW || !TH) return;
    const wait = GAP - (performance.now() - lastLeg);
    if (wait <= 0) step(); else legTimer = setTimeout(step, wait);
  }

  /* the light goes out after IDLE ms of stillness; one timer, re-armed only after the last leg */
  function armIdle() {
    if (idleTimer || !shining) return;
    idleTimer = setTimeout(checkIdle, Math.max(40, IDLE - (performance.now() - lastMove)));
  }
  function checkIdle() {
    idleTimer = 0;
    const rest = IDLE - (performance.now() - lastMove);
    if (rest > 40) { idleTimer = setTimeout(checkIdle, rest); return; }
    awake = false;
    plan();
  }

  /* ---------- input: the handlers only store numbers, and plan a leg only when the wall is concerned ---------- */
  const fading = () => zones.some((z) => z.fading);
  function stir() {
    lastMove = performance.now();
    awake = true;
    // over the first screen, the paper sections or the form nothing is lit and nothing fades: nothing to do
    if (shining || onWall(px, py) || fading()) plan();
  }
  function onMove(e) {
    if (e.pointerType === 'touch') return;
    // browsers send a move at the same spot when the page scrolls under a still cursor: that is not the hand moving
    // (the scroll handler takes care of it), and it must not keep the light awake
    if (pointer && e.clientX === px && e.clientY === py) return;
    px = e.clientX; py = e.clientY;
    pointer = true;
    stir();
  }
  function onScroll() {
    sx = scrollX; sy = scrollY;
    if (pointer) stir();                      // the wall slides past the lamp: that is movement too
  }
  function onLeave() { pointer = false; if (shining) plan(); }
  function onOut(e) { if (!e.relatedTarget) onLeave(); }                            // out of the window
  function onOver(e) { if (e.target && e.target.tagName === 'IFRAME') onLeave(); }  // into the map: no more moves here
  function onHide() { if (document.hidden) onLeave(); }

  function start() {
    if (running) return;
    running = true;
    if (!zones.length) build();
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerout', onOut, { passive: true });
    document.addEventListener('pointerover', onOver, { passive: true });
    document.addEventListener('visibilitychange', onHide);
    addEventListener('scroll', onScroll, { passive: true });
    ro = new ResizeObserver(measure);           // fires once right away, then whenever the page or a zone changes size
    ro.observe(document.body);
    zones.forEach((z) => ro.observe(z.host));
  }
  function stop() {
    if (!running) return;
    running = false;
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerout', onOut);
    document.removeEventListener('pointerover', onOver);
    document.removeEventListener('visibilitychange', onHide);
    removeEventListener('scroll', onScroll);
    if (ro) { ro.disconnect(); ro = null; }
    clearTimeout(legTimer); legTimer = 0;
    clearTimeout(idleTimer); idleTimer = 0;
    pointer = false; awake = false; shining = false;
    unbuild();
  }
  const sync = () => (fineMq.matches && !calmMq.matches ? start() : stop());
  [fineMq, calmMq].forEach((mq) => { if (mq.addEventListener) mq.addEventListener('change', sync); else mq.addListener(sync); });
  sync();
})();

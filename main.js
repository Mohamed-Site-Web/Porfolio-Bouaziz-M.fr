/* =========================================================
   Portfolio XXX — interactions, animations et sons
   ========================================================= */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------
     Sons (Web Audio, générés à la volée — aucun fichier)
     --------------------------------------------------------- */
  const Sfx = (() => {
    let ctx = null, master = null, noiseBuf = null;
    let on = localStorage.getItem('sfx') !== 'off';

    function init() {
      if (ctx) return ctx.state === 'suspended' ? ctx.resume() : null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
      // petit buffer de bruit blanc pour les « clics » mécaniques
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    }

    function tone(freq, { type = 'sine', dur = 0.12, vol = 0.2, to = null, delay = 0 } = {}) {
      const t = ctx.currentTime + delay;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + dur + 0.02);
    }

    function noise({ freq = 3200, q = 1.2, vol = 0.25, dur = 0.035 } = {}) {
      const t = ctx.currentTime;
      const s = ctx.createBufferSource();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      s.buffer = noiseBuf;
      f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f).connect(g).connect(master);
      s.start(t);
      s.stop(t + dur + 0.01);
    }

    const sounds = {
      // clic sec, type bouton mécanique
      tick() { noise({ freq: 3400, vol: 0.32 }); tone(1500, { dur: 0.04, vol: 0.08, to: 900 }); },
      // « pop » rond (filtres) — hauteur variable
      pop(pitch = 1) { tone(820 * pitch, { dur: 0.11, vol: 0.22, to: 300 * pitch }); noise({ freq: 1800, vol: 0.1, dur: 0.02 }); },
      // ouverture : deux notes qui montent
      open() { noise({ freq: 2600, vol: 0.2 }); tone(660, { dur: 0.16, vol: 0.13, type: 'triangle' }); tone(990, { dur: 0.26, vol: 0.12, type: 'triangle', delay: 0.07 }); },
      // fermeture : deux notes qui descendent
      close() { tone(880, { dur: 0.12, vol: 0.11, type: 'triangle' }); tone(587, { dur: 0.2, vol: 0.1, type: 'triangle', delay: 0.06 }); },
    };

    return {
      get on() { return on; },
      set(v) { on = v; localStorage.setItem('sfx', v ? 'on' : 'off'); },
      unlock: init,
      play(name, arg) {
        if (!on || !sounds[name]) return;
        init();
        if (!ctx) return;
        try { sounds[name](arg); } catch (_) { /* audio indisponible : on ignore */ }
      },
    };
  })();

  // Débloque l'audio au premier geste (exigence des navigateurs)
  addEventListener('pointerdown', () => Sfx.on && Sfx.unlock(), { once: true, capture: true });

  // Son sur tout élément marqué data-sfx
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-sfx]');
    if (el) Sfx.play(el.dataset.sfx);
  });

  // Bouton son on/off
  const soundBtn = $('.sound-btn');
  const syncSoundBtn = () => {
    soundBtn.setAttribute('aria-pressed', String(Sfx.on));
    soundBtn.setAttribute('aria-label', Sfx.on ? 'Couper les sons' : 'Activer les sons');
  };
  syncSoundBtn();
  soundBtn.addEventListener('click', () => {
    Sfx.set(!Sfx.on);
    syncSoundBtn();
    Sfx.play('pop', 1.4);
  });

  /* ---------------------------------------------------------
     Onde au clic sur les boutons
     --------------------------------------------------------- */
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.btn, .pill');
    if (!b || REDUCED) return;
    const r = b.getBoundingClientRect();
    const s = document.createElement('span');
    s.className = 'ripple';
    s.style.left = `${e.clientX - r.left}px`;
    s.style.top = `${e.clientY - r.top}px`;
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    b.appendChild(s);
    s.addEventListener('animationend', () => s.remove());
    setTimeout(() => s.remove(), 900);
  });

  /* ---------------------------------------------------------
     Intro du hero : lettres qui montent
     --------------------------------------------------------- */
  let i = 0;
  $$('.hero-title .word').forEach((w) => {
    const txt = w.textContent;
    w.textContent = '';
    for (const c of txt) {
      const s = document.createElement('span');
      s.className = 'ch';
      s.textContent = c;
      s.style.setProperty('--d', `${0.25 + i++ * 0.06}s`);
      w.appendChild(s);
    }
  });
  $$('.reveal-hero').forEach((el, k) => el.style.setProperty('--d', `${0.6 + k * 0.12}s`));

  const start = () => requestAnimationFrame(() => {
    document.body.classList.add('ready');
    setTimeout(initTitleHover, (0.25 + i * 0.06 + 1.1) * 1000);
  });

  // Survol du nom : chaque lettre réagit selon sa distance au curseur
  function initTitleHover() {
    const title = $('.hero-title');
    if (!title || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    title.classList.add('live');
    const chars = $$('.ch', title);
    const R = 160; // rayon d'influence en px
    let raf = 0, mx = 0, my = 0;
    const paint = () => {
      raf = 0;
      chars.forEach((c) => {
        const r = c.getBoundingClientRect();
        const d = Math.hypot(mx - (r.left + r.width / 2), my - (r.top + r.height / 2));
        const v = Math.max(0, 1 - d / R);
        c.style.setProperty('--lift', (v * v).toFixed(3));
      });
    };
    title.addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      if (!raf) raf = requestAnimationFrame(paint);
    });
    title.addEventListener('pointerleave', () => chars.forEach((c) => c.style.setProperty('--lift', 0)));
  }
  if (document.fonts && document.fonts.ready) {
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]).then(start);
  } else start();

  /* ---------------------------------------------------------
     Apparitions au scroll (avec décalage en cascade)
     --------------------------------------------------------- */
  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      revealIO.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });

  // décalage : les éléments frères révélés ensemble s'enchaînent
  $$('.grid .card').forEach((el, k) => el.style.setProperty('--d', `${(k % 3) * 0.09}s`));
  $$('.skills li').forEach((el, k) => el.style.setProperty('--d', `${k * 0.1}s`));
  $$('.reveal').forEach((el) => revealIO.observe(el));

  /* ---------------------------------------------------------
     Compteurs (s'animent dès que les xx sont remplacés par des nombres)
     --------------------------------------------------------- */
  const countIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      countIO.unobserve(en.target);
      const el = en.target;
      const end = parseFloat(el.dataset.count);
      if (Number.isNaN(end) || REDUCED) return;
      const suffix = el.dataset.suffix || '';
      const t0 = performance.now();
      const dur = 1400;
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        const v = Math.round(end * (1 - Math.pow(1 - p, 3)));
        el.textContent = v + suffix;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  $$('[data-count]').forEach((el) => countIO.observe(el));

  /* ---------------------------------------------------------
     Nav : fond au scroll, masquée en descendant (bureau)
     --------------------------------------------------------- */
  const top = $('.top');
  const heroMedia = $('.hero-video') || $('.fake-reel');
  const heroIn = $('.hero-in');
  let lastY = scrollY, ticking = false;

  function onScroll() {
    const y = scrollY;
    top.classList.toggle('scrolled', y > 40);
    top.classList.toggle('hide', y > innerHeight * 0.8 && y > lastY + 2);
    if (y < lastY - 2) top.classList.remove('hide');
    lastY = y;
    if (!REDUCED && y < innerHeight * 1.2) {
      if (heroMedia) heroMedia.style.transform = `translate3d(0, ${y * 0.3}px, 0)`;
      heroIn.style.opacity = String(Math.max(0, 1 - y / (innerHeight * 0.7)));
      heroIn.style.transform = `translate3d(0, ${y * 0.12}px, 0)`;
    }
    ticking = false;
  }
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  // Lien actif selon la section visible
  const links = $$('.top-links a, .tabbar a');
  const navIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const id = `#${en.target.id}`;
      links.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === id)));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['accueil', 'projets', 'apropos', 'contact'].forEach((id) => {
    const s = document.getElementById(id);
    if (s) navIO.observe(s);
  });

  /* ---------------------------------------------------------
     Filtres des projets (animés)
     --------------------------------------------------------- */
  const pills = $$('.pill');
  const cards = $$('.grid .card');
  const empty = $('.empty');
  let filtering = null;

  pills.forEach((p, k) => p.addEventListener('click', () => {
    if (p.getAttribute('aria-pressed') === 'true') { Sfx.play('pop', 0.8); return; }
    Sfx.play('pop', 1 + k * 0.08);
    pills.forEach((x) => x.setAttribute('aria-pressed', String(x === p)));
    applyFilter(p.dataset.filter);
  }));

  function applyFilter(f) {
    const match = (c) => f === 'all' || c.dataset.cat === f;
    const run = (filtering = Symbol('f'));
    const visible = cards.filter((c) => !c.hidden);

    const out = visible.map((c) => REDUCED ? Promise.resolve() :
      c.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94) translateY(10px)' }],
        { duration: 220, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}));

    Promise.all(out).then(() => {
      if (run !== filtering) return;
      let n = 0;
      cards.forEach((c) => {
        c.getAnimations().forEach((a) => a.cancel());
        c.classList.add('in');
        const show = match(c);
        c.hidden = !show;
        if (show && !REDUCED) {
          c.animate([{ opacity: 0, transform: 'translateY(24px) scale(.97)' }, { opacity: 1, transform: 'none' }],
            { duration: 600, delay: n++ * 70, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
        }
      });
      empty.hidden = cards.some((c) => !c.hidden);
    });
  }

  /* ---------------------------------------------------------
     Modale projet
     --------------------------------------------------------- */
  const modal = $('#modal');
  const mMedia = $('.modal-media', modal);

  $$('.card-btn').forEach((b) => b.addEventListener('click', () => {
    const card = b.closest('.card');
    $('.modal-t', modal).textContent = b.dataset.title;
    $('.modal-c', modal).textContent = b.dataset.catLabel;
    $('.modal-y', modal).textContent = b.dataset.year;
    $('.modal-d', modal).textContent = b.dataset.desc || '';
    $('.modal-r', modal).textContent = b.dataset.role || '';
    $('.modal-s', modal).textContent = b.dataset.stack || '';
    mMedia.style.setProperty('--h1', card.style.getPropertyValue('--h1'));
    mMedia.style.setProperty('--h2', card.style.getPropertyValue('--h2'));

    // Visuel (affiches) : l'image remplace le bouton lecture
    $('img', mMedia)?.remove();
    mMedia.classList.toggle('has-img', !!b.dataset.img);
    mMedia.classList.remove('is-wide');
    mMedia.style.aspectRatio = '';
    if (b.dataset.img) {
      const img = new Image();
      img.src = b.dataset.img;
      img.alt = b.dataset.alt || `Affiche « ${b.dataset.title} »`;
      img.onload = () => {
        const wide = img.naturalWidth > img.naturalHeight;
        mMedia.classList.toggle('is-wide', wide);
        mMedia.style.aspectRatio = wide ? `${img.naturalWidth} / ${img.naturalHeight}` : '';
      };
      mMedia.append(img);
    }

    // Liens : projet en ligne et code sur GitHub
    const links = $('.modal-links', modal);
    links.replaceChildren();
    const addLink = (href, label, primary) => {
      const a = document.createElement('a');
      a.className = 'modal-link' + (primary ? ' primary' : '');
      a.href = href; a.target = '_blank'; a.rel = 'noopener';
      a.innerHTML = `<span></span><svg class="ic" aria-hidden="true"><use href="#i-arrow"/></svg>`;
      a.firstChild.textContent = label;
      links.append(a);
    };
    if (b.dataset.link) addLink(b.dataset.link, b.dataset.linkLabel || 'Voir le projet', true);
    if (b.dataset.code) addLink(b.dataset.code, 'Code sur GitHub', !b.dataset.link);
    modal.showModal();
  }));

  function closeModal() {
    if (!modal.open || modal.classList.contains('closing')) return;
    if (REDUCED) { modal.close(); return; }
    modal.classList.add('closing');
    modal.addEventListener('animationend', () => {
      modal.classList.remove('closing');
      modal.close();
    }, { once: true });
  }
  $('.modal-x', modal).addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) { Sfx.play('close'); closeModal(); }
  });
  modal.addEventListener('cancel', (e) => {
    e.preventDefault();
    Sfx.play('close');
    closeModal();
  });

  /* ---------------------------------------------------------
     Boîte à outils : roue rotative (glisser, inertie, aimantation)
     --------------------------------------------------------- */
  const wheel = $('[data-wheel]');
  if (wheel) initWheel(wheel);

  function initWheel(root) {
    const stage = $('.wheel-stage', root);
    const items = $$('.wheel-item', root);
    const info = $('.wheel-info', root);
    const logo = $('.wheel-logo', root);
    const nameEl = $('.wheel-name', root);
    const descEl = $('.wheel-desc', root);
    const n = items.length;
    const STEP = 360 / n;
    const AUTO_MS = 3400;

    let R = 420, rot = REDUCED ? 0 : 150, vel = 0, target = 0;
    let active = -1, dragging = false, inView = false, hover = false, lastInteract = 0;
    let raf = 0, lastAuto = performance.now();

    const mod = (a, m) => ((a % m) + m) % m;
    const idxOf = (r) => mod(Math.round(-r / STEP), n);

    // Géométrie : rayon selon la largeur disponible
    function layout() {
      const w = stage.clientWidth;
      R = Math.round(Math.max(140, Math.min(w * (w < 760 ? 0.42 : 0.36), 440)));
      const P = w < 760 ? 64 : 96;
      const S = Math.round(Math.max(46, Math.min(R * 0.16, 70)));
      root.style.setProperty('--R', R + 'px');
      root.style.setProperty('--P', P + 'px');
      root.style.setProperty('--S', S + 'px');
      // la scène doit contenir la fiche de l'outil
      const infoBottom = P + S * 0.95 + 34 + info.offsetHeight + (w < 760 ? 90 : 36);
      stage.style.height = Math.max(P + R + 40, infoBottom) + 'px';
      paint();
    }

    function paint() {
      root.style.setProperty('--rot', rot.toFixed(2));
      items.forEach((el, i) => {
        const deg = i * STEP + rot;
        const a = (deg * Math.PI) / 180;
        const c = Math.cos(a);
        const off = Math.abs(mod(deg + 180, 360) - 180);       // écart à la position haute, en degrés
        const f = Math.max(0, 1 - off / STEP);                    // 1 = outil actif
        const s = 0.72 + 0.18 * Math.max(0, c) + 0.55 * f * f;
        const o = Math.min(1, Math.max(0, c * 1.5 + 0.15));
        el.style.transform = `translate3d(${(R * Math.sin(a)).toFixed(1)}px, ${(-R * c).toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
        el.style.opacity = o.toFixed(3);
        el.style.zIndex = String(Math.round(f * 10) + 1);
        el.style.visibility = o < 0.02 ? 'hidden' : 'visible';
        el.style.setProperty('--f', f.toFixed(3));
      });
      const i = idxOf(rot);
      if (i !== active) setActive(i);
    }

    function setActive(i) {
      const first = active === -1;
      active = i;
      const it = items[i];
      items.forEach((el, k) => el.querySelector('button').setAttribute('aria-current', String(k === i)));
      logo.innerHTML = $('svg', it).outerHTML;
      nameEl.textContent = it.dataset.name;
      descEl.textContent = it.dataset.desc;
      if (!first) {
        if (!REDUCED) { info.classList.remove('swap'); void info.offsetWidth; info.classList.add('swap'); }
        Sfx.play('tick');
      }
    }

    const snap = (r) => Math.round(r / STEP) * STEP;
    const go = (delta) => { target = snap(target) - delta * STEP; lastInteract = performance.now(); kick(); };
    const goTo = (i) => {
      // chemin le plus court vers l'outil i
      const cur = idxOf(target);
      let d = mod(i - cur, n);
      if (d > n / 2) d -= n;
      go(d);
    };

    function frame(now) {
      raf = 0;
      if (!dragging) {
        if (REDUCED) { rot = target; vel = 0; }
        else {
          vel += (target - rot) * 0.075;   // ressort
          vel *= 0.74;                       // amortissement
          rot += vel;
          if (Math.abs(target - rot) < 0.01 && Math.abs(vel) < 0.01) { rot = target; vel = 0; }
        }
        // rotation automatique tant que personne n'y touche
        if (!REDUCED && inView && !hover && !root.querySelector(':focus-visible')
            && now - lastInteract > 5000 && now - lastAuto > AUTO_MS) {
          lastAuto = now;
          target = snap(target) - STEP;
        }
      }
      paint();
      if (inView && (dragging || rot !== target || !REDUCED)) raf = requestAnimationFrame(frame);
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

    // Glisser (souris, doigt, stylet)
    let startX = 0, startRot = 0, lastX = 0, lastT = 0, moved = 0, v = 0, downItem = null;
    stage.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('.wheel-arrow')) return;
      dragging = true; moved = 0; v = 0;
      downItem = e.target.closest('.wheel-item');
      startX = lastX = e.clientX; lastT = performance.now(); startRot = rot;
      try { stage.setPointerCapture(e.pointerId); } catch {}
      stage.classList.add('dragging');
      kick();
    });
    stage.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const now = performance.now();
      const dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      rot = startRot + (dx / R) * (180 / Math.PI) * 0.85;
      const dt = Math.max(1, now - lastT);
      v = 0.8 * ((e.clientX - lastX) / dt) + 0.2 * v;       // px/ms lissé
      lastX = e.clientX; lastT = now;
      kick();
    });
    const release = (e) => {
      if (!dragging) return;
      dragging = false;
      stage.classList.remove('dragging');
      lastInteract = performance.now();
      if (moved < 6) {
        // simple clic : on amène le logo cliqué en haut
        const it = downItem;
        target = snap(rot);
        if (it) goTo(items.indexOf(it));
      } else {
        // inertie : la vitesse du lancer prolonge la rotation, puis aimantation
        const fling = (v * 260 / R) * (180 / Math.PI) * 0.85;
        target = snap(rot + Math.max(-4 * STEP, Math.min(4 * STEP, fling)));
        vel = 0;
      }
      kick();
    };
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);
    stage.addEventListener('mouseenter', () => { hover = true; });
    stage.addEventListener('mouseleave', () => { hover = false; lastInteract = performance.now(); });

    // Flèches et clavier
    $('.wheel-arrow.prev', root).addEventListener('click', () => go(-1));
    $('.wheel-arrow.next', root).addEventListener('click', () => go(1));
    stage.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    });

    // Démarre à l'écran : la roue arrive en tournant
    new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      if (inView) { lastAuto = performance.now(); kick(); }
    }, { threshold: 0.15 }).observe(stage);
    document.addEventListener('visibilitychange', () => { if (document.hidden) lastInteract = performance.now(); });

    new ResizeObserver(layout).observe(stage);
    layout();
  }

  /* ---------------------------------------------------------
     Vidéo de fond : pause hors écran, image fixe si mouvement réduit
     --------------------------------------------------------- */
  const heroVideo = $('.hero-video');
  if (heroVideo) {
    if (REDUCED) {
      heroVideo.removeAttribute('autoplay');
      heroVideo.pause();
    } else {
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting) heroVideo.play().catch(() => {});
        else heroVideo.pause();
      }).observe(heroVideo);
    }
  }
})();

(() => {
  gsap.registerPlugin(ScrollTrigger, MotionPathPlugin, SplitText);

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  /* =========================================================
     Smooth scroll (Lenis) synced to GSAP
     ========================================================= */
  const lenis = new Lenis({ lerp: 0.075, wheelMultiplier: 0.9, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();

  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const target = id === '#top' ? 0 : $(id);
      if (target === null) return;
      e.preventDefault();
      lenis.scrollTo(target, { duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 4) });
    });
  });

  /* =========================================================
     Helpers
     ========================================================= */
  const splitChars = (el) => {
    const text = el.textContent;
    el.textContent = '';
    el.setAttribute('aria-label', text.trim());
    return [...text].map((c) => {
      const s = document.createElement('span');
      s.className = 'ch';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = c === ' ' ? '  ' : c;
      el.appendChild(s);
      return s;
    });
  };

  // Animate clip-path inset() via plain numbers so the browser's shorthand
  // normalisation (e.g. "inset(22% 30% round 300px)") can't break interpolation.
  const insetTween = (el, from, to, vars = {}) => {
    const st = { ...from };
    const apply = () => {
      el.style.clipPath = `inset(${st.t}% ${st.r}% ${st.b}% ${st.l}% round ${st.rad || 0}px)`;
    };
    apply();
    return gsap.to(st, { ...to, ...vars, onUpdate: apply });
  };

  /* =========================================================
     INTRO — plane flight → circle reveal → hero
     ========================================================= */
  const heroChars = $$('.hero__word').map(splitChars);

  const prepHero = () => {
    gsap.set(heroChars.flat(), { yPercent: 115 });
    gsap.set('.hero__marquee', { opacity: 0, xPercent: 15 });
    gsap.set('.hero__foot', { opacity: 0, y: 20 });
    gsap.set('.nav__logo, .nav__list li, .nav__toggle', { y: -30, opacity: 0 });
    gsap.set('.hero__media', { scale: 1.35 });
  };

  const heroIn = () => {
    const tl = gsap.timeline();
    tl.to('.hero__marquee', { opacity: 1, xPercent: 0, duration: 2.2, ease: 'expo.out' }, 0)
      .to(heroChars[0], { yPercent: 0, duration: 1.3, stagger: 0.045, ease: 'expo.out' }, 0.1)
      .to(heroChars[1], { yPercent: 0, duration: 1.3, stagger: 0.045, ease: 'expo.out' }, 0.3)
      .add(insetTween($('.hero__script'), { t: 0, r: 100, b: 0, l: 0 }, { r: 0 }, { duration: 1.6, ease: 'power3.inOut' }), 0.7)
      .to('.nav__logo, .nav__list li, .nav__toggle', { y: 0, opacity: 1, duration: 1.2, stagger: 0.06, ease: 'expo.out', clearProps: 'transform,opacity' }, 0.8)
      .to('.hero__foot', { opacity: 1, y: 0, duration: 1, ease: 'power2.out' }, 1.1)
      .to('.progress', { opacity: 1, duration: 1 }, 1.2);
    return tl;
  };

  const runIntro = () => {
    const path = $('#flightPath');
    const maskPath = $('#trailMaskPath');
    const len = maskPath.getTotalLength();
    gsap.set(maskPath, { strokeDasharray: len, strokeDashoffset: len });

    const counter = { v: 0 };
    const countEl = $('#introCount');
    const FLY = 2.8;

    const tl = gsap.timeline({
      defaults: { ease: 'power3.out' },
      onComplete: () => {
        $('#intro').remove();
        gsap.set('.hero__media', { clearProps: 'willChange' });
        lenis.start();
      },
    });

    tl.from('.intro__script', { yPercent: 40, opacity: 0, duration: 1.4 }, 0)
      .from('.intro__sub', { opacity: 0, letterSpacing: '1.4em', duration: 1.8 }, 0.2)
      .from('.intro__loc, .intro__count', { opacity: 0, y: 20, duration: 1 }, 0.1)
      .to(counter, {
        v: 100, duration: FLY + 0.2, ease: 'power1.inOut',
        onUpdate: () => { countEl.textContent = String(Math.round(counter.v)).padStart(2, '0'); },
      }, 0)
      .to('#introPlane', {
        duration: FLY, ease: 'power1.inOut',
        motionPath: { path, align: path, alignOrigin: [0.5, 0.5], autoRotate: 90 },
      }, 0.15)
      .to(maskPath, { strokeDashoffset: 0, duration: FLY, ease: 'power1.inOut' }, 0.15)
      .to('.intro__brand, .intro__count, .intro__loc', { opacity: 0, y: -30, duration: 0.7, ease: 'power2.in' }, FLY - 0.1)
      .to('.intro__sky', { opacity: 0, duration: 0.5, ease: 'power1.out' }, FLY)
      // Curtain lifts (transform only → runs on the GPU compositor)
      .to('.intro__curtain', { y: () => -window.innerHeight * 1.35, duration: 1.6, ease: 'expo.inOut' }, FLY + 0.15)
      // Hero zooms out underneath the curtain
      .to('.hero__media', { scale: 1, duration: 2.6, ease: 'expo.out' }, FLY + 0.45)
      .add(heroIn(), FLY + 0.95);
  };

  /* =========================================================
     Scroll animations
     ========================================================= */
  const initScroll = () => {
    /* --- Hero parallax out --- */
    gsap.timeline({ scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true } })
      .to('.hero__media img', { scale: 1.2, yPercent: 12, ease: 'none' }, 0)
      .to('.hero__inner', { yPercent: -35, opacity: 0, ease: 'none' }, 0);

    /* --- Infinite marquees that react to scroll velocity --- */
    const loops = [
      gsap.to('.marquee__track', { xPercent: -50, duration: 40, ease: 'none', repeat: -1 }),
      gsap.to('.velo__track', { xPercent: -33.333, duration: 30, ease: 'none', repeat: -1 }),
    ];
    lenis.on('scroll', ({ velocity }) => {
      const boost = 1 + Math.min(Math.abs(velocity) * 0.25, 6);
      loops.forEach((t) => gsap.to(t, { timeScale: boost, duration: 0.3, overwrite: true }));
      clearTimeout(window.__veloT);
      window.__veloT = setTimeout(() => loops.forEach((t) => gsap.to(t, { timeScale: 1, duration: 1.2, overwrite: true })), 120);
    });

    /* --- Letter-spaced labels "M e s s a g e" --- */
    $$('[data-letters]').forEach((el) => {
      const chars = splitChars(el);
      gsap.from(chars, {
        opacity: 0, y: 14, duration: 0.9, stagger: 0.05, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%' },
      });
    });

    /* --- Headings: line mask reveal --- */
    $$('[data-lines]').forEach((el) => {
      const split = SplitText.create(el, { type: 'lines', mask: 'lines' });
      gsap.from(split.lines, {
        yPercent: 110, duration: 1.4, stagger: 0.12, ease: 'expo.out',
        scrollTrigger: { trigger: el, start: 'top 85%' },
      });
    });

    /* --- Simple fade up --- */
    $$('.fade-up').forEach((el) => {
      gsap.from(el, { y: 50, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
    });

    /* --- Image clip reveals --- */
    $$('.clip-reveal').forEach((el) => {
      const img = $('img', el);
      gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 85%' } })
        .add(insetTween(el, { t: 100, r: 0, b: 0, l: 0 }, { t: 0 }, { duration: 1.6, ease: 'expo.inOut' }))
        .to(img, { scale: 1, duration: 2.2, ease: 'expo.out' }, 0.2);
    });

    /* --- Message: parallax image + drifting script --- */
    gsap.to('.message__img', { yPercent: -10, ease: 'none', scrollTrigger: { trigger: '.message', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.to('.bigtext span', { xPercent: -45, ease: 'none', scrollTrigger: { trigger: '.message', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* --- Theme: pinned word sequence --- */
    const words = $$('.theme__word');
    const themeNum = $('#themeNum');
    gsap.set(words, { yPercent: 60, opacity: 0, filter: 'blur(12px)' });
    const themeTl = gsap.timeline({
      scrollTrigger: {
        trigger: '#theme', start: 'top top', end: '+=260%', pin: true, scrub: 1,
        onUpdate: (st) => { themeNum.textContent = '0' + Math.min(3, Math.floor(st.progress * 3) + 1); },
      },
    });
    themeTl.to('.theme__bg img', { scale: 1, ease: 'none', duration: 3 }, 0);
    words.forEach((w, i) => {
      themeTl.to(w, { yPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 0.45, ease: 'power2.out' }, i);
      if (i < words.length - 1) themeTl.to(w, { yPercent: -60, opacity: 0, filter: 'blur(12px)', duration: 0.45, ease: 'power2.in' }, i + 0.75);
    });

    /* --- Destinations: horizontal scroll --- */
    const track = $('.dest-track');
    const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
    const horiz = gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: { trigger: '#destinations', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true },
    });
    gsap.to('.dest-bg', {
      x: () => -dist() * 0.35, ease: 'none',
      scrollTrigger: { trigger: '#destinations', start: 'top top', end: () => '+=' + dist(), scrub: 1, invalidateOnRefresh: true },
    });
    $$('.dest').forEach((card) => {
      const img = $('.dest__img img', card);
      gsap.fromTo(img, { xPercent: -12 }, {
        xPercent: 0, ease: 'none',
        scrollTrigger: { trigger: card, containerAnimation: horiz, start: 'left right', end: 'right left', scrub: true },
      });
      gsap.timeline({ scrollTrigger: { trigger: card, containerAnimation: horiz, start: 'left 85%' } })
        .add(insetTween($('.dest__img', card), { t: 0, r: 0, b: 0, l: 100 }, { l: 0 }, { duration: 1.4, ease: 'expo.inOut' }))
        .from($$('.dest__info > *', card), { y: 30, opacity: 0, stagger: 0.08, duration: 1, ease: 'expo.out' }, 0.6);
    });

    /* --- Packages: rows + floating image --- */
    $$('.pkg').forEach((row, i) => {
      gsap.from(row.children, {
        yPercent: 100, opacity: 0, duration: 1.1, stagger: 0.05, ease: 'expo.out',
        scrollTrigger: { trigger: row, start: 'top 92%' }, delay: i * 0.04,
        onComplete: () => { gsap.set(row.children, { clearProps: 'transform,opacity' }); row.classList.add('is-ready'); },
      });
    });
    const float = $('#pkgFloat');
    const floatImg = $('img', float);
    const fx = gsap.quickTo(float, 'x', { duration: 0.7, ease: 'power3' });
    const fy = gsap.quickTo(float, 'y', { duration: 0.7, ease: 'power3' });
    const frot = gsap.quickTo(float, 'rotation', { duration: 0.9, ease: 'power3' });
    let lastX = 0;
    $('.pkg-table').addEventListener('mousemove', (e) => {
      fx(e.clientX + 30); fy(e.clientY - 180);
      frot(gsap.utils.clamp(-12, 12, (e.clientX - lastX) * 0.6));
      lastX = e.clientX;
    });
    $$('.pkg').forEach((row) => {
      row.addEventListener('mouseenter', () => { floatImg.src = row.dataset.img; float.classList.add('is-on'); });
      row.addEventListener('mouseleave', () => float.classList.remove('is-on'));
    });

    /* --- Experiences: depth parallax --- */
    $$('.exp').forEach((el) => {
      const s = parseFloat(el.dataset.speed) || 0;
      gsap.fromTo(el, { y: s }, { y: -s, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* --- Thanks: pinned frame opens + plane flies through --- */
    gsap.set('.thanks__script', { opacity: 0, yPercent: 40, scale: 0.9 });
    gsap.set('.thanks__trail', { opacity: 0 });
    const tPath = $('#thanksPath');
    gsap.timeline({ scrollTrigger: { trigger: '#thanks', start: 'top top', end: '+=160%', pin: true, scrub: 1 } })
      .add(insetTween($('.thanks__frame'),
        { t: 22, r: 30, b: 22, l: 30, rad: 300 },
        { t: 0, r: 0, b: 0, l: 0, rad: 0 },
        { ease: 'power2.inOut', duration: 1 }), 0)
      .to('.thanks__frame img', { scale: 1, ease: 'none', duration: 1.6 }, 0)
      .to('.thanks__script', { opacity: 1, yPercent: 0, scale: 1, ease: 'power2.out', duration: 0.6 }, 0.55)
      .to('.thanks__trail', { opacity: 1, duration: 0.3 }, 0.4)
      .fromTo('#thanksPlane', { opacity: 0 }, { opacity: 1, duration: 0.1 }, 0.4)
      .to('#thanksPlane', { motionPath: { path: tPath, align: tPath, alignOrigin: [0.5, 0.5], autoRotate: 90 }, ease: 'none', duration: 1.2 }, 0.4);

    /* --- Footer --- */
    gsap.from('.footer__logo', { yPercent: 60, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.footer', start: 'top 90%' } });

    /* --- Page progress plane --- */
    const fill = $('#progressFill');
    const pPlane = $('#progressPlane');
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: (st) => {
        gsap.set(fill, { scaleY: st.progress });
        gsap.set(pPlane, { top: (st.progress * 100) + '%' });
      },
    });

    ['#hero', '#theme', '#thanks'].forEach((sel) => {
      ScrollTrigger.create({ trigger: sel, start: 'top 50%', end: 'bottom 50%', toggleClass: { targets: '.progress', className: 'is-light' } });
    });

    /* --- Nav: hide on scroll down, show on scroll up --- */
    const nav = $('#nav');
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: (st) => {
        const y = st.scroll();
        nav.classList.toggle('is-scrolled', y > window.innerHeight * 0.7);
        nav.classList.toggle('is-hidden', st.direction === 1 && y > window.innerHeight);
      },
    });
  };

  /* =========================================================
     Cursor
     ========================================================= */
  const cursor = $('#cursor');
  const cLabel = $('#cursorLabel');
  const cx = gsap.quickTo(cursor, 'x', { duration: 0.45, ease: 'power3' });
  const cy = gsap.quickTo(cursor, 'y', { duration: 0.45, ease: 'power3' });
  window.addEventListener('mousemove', (e) => { cx(e.clientX); cy(e.clientY); });
  $$('[data-cursor]').forEach((el) => {
    el.addEventListener('mouseenter', () => { cLabel.textContent = el.dataset.cursor; cursor.classList.add('is-big'); });
    el.addEventListener('mouseleave', () => cursor.classList.remove('is-big'));
  });

  /* =========================================================
     Mobile menu
     ========================================================= */
  const menu = $('#menu');
  const toggleMenu = (open) => { menu.classList.toggle('is-open', open); open ? lenis.stop() : lenis.start(); };
  $('#navToggle').addEventListener('click', () => toggleMenu(true));
  $('#menuClose').addEventListener('click', () => toggleMenu(false));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => toggleMenu(false)));

  /* =========================================================
     Enquiry form — plane takes off on submit
     ========================================================= */
  const form = $('#form');
  const status = $('#formStatus');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    $$('.is-error', form).forEach((el) => el.classList.remove('is-error'));
    let ok = true;
    if (!$('input[name="type"]:checked', form)) { $('.choice', form).classList.add('is-error'); ok = false; }
    ['pkg', 'name', 'email'].forEach((id) => {
      const f = form.elements[id];
      if (!f.value.trim() || !f.checkValidity()) { f.classList.add('is-error'); ok = false; }
    });
    if (!ok) {
      status.textContent = 'Mohon lengkapi semua pilihan.';
      gsap.fromTo(form, { x: -8 }, { x: 0, duration: 0.6, ease: 'elastic.out(1, 0.3)' });
      return;
    }
    const name = form.elements.name.value.trim();
    const btnText = $('.btn__text', form);
    gsap.timeline()
      .to(btnText, { y: -40, opacity: 0, duration: 0.4, ease: 'power2.in' })
      .fromTo('.btn__plane', { x: -180, y: 10 }, { x: 220, y: -30, duration: 1.1, ease: 'power2.in' }, 0.1)
      .add(() => { btnText.textContent = 'Sent — Bon Voyage'; })
      .fromTo(btnText, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: 'expo.out' });
    status.textContent = `Terima kasih, ${name}. Kami akan segera menghubungi Anda.`;
    form.reset();
  });

  /* =========================================================
     Boot
     ========================================================= */
  const heroImg = $('.hero__media img');
  const imgReady = heroImg.decode ? heroImg.decode().catch(() => {}) : Promise.resolve();
  const timeout = new Promise((r) => setTimeout(r, 2500));

  Promise.race([Promise.all([document.fonts.ready, imgReady]), timeout]).then(() => {
    initScroll();
    prepHero();
    if (reduce) {
      $('#intro').remove();
      gsap.set('.hero__media', { scale: 1 });
      lenis.start();
      heroIn().progress(1);
    } else {
      runIntro();
    }
  });

  window.addEventListener('load', () => ScrollTrigger.refresh());
})();

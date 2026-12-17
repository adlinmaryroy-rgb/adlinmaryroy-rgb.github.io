/* Adlin Mary Roy: shared behaviour for every page */
{
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;

  // Header shadow once the page scrolls
  const top = document.querySelector('.top');
  const onScroll = () => { if (top) top.classList.toggle('scrolled', scrollY > 8); };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Fade sections in as they arrive
  const reveals = [...document.querySelectorAll('.reveal')];
  if (still || !hasIO) {
    reveals.forEach(el => el.classList.add('in'));
  } else {
    const seen = new IntersectionObserver(entries => {
      for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); seen.unobserve(en.target); }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    reveals.forEach(el => seen.observe(el));
  }
  window.__revealReady = true;

  // Count the results up when they come into view
  const nums = [...document.querySelectorAll('[data-count]')];
  if (!still && hasIO && nums.length) {
    const count = el => {
      const end = +el.dataset.count, t0 = performance.now(), dur = 1500;
      const step = t => {
        const p = Math.min(1, (t - t0) / dur);
        el.textContent = String(Math.round(end * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const counter = new IntersectionObserver(entries => {
      for (const en of entries) if (en.isIntersecting) { count(en.target); counter.unobserve(en.target); }
    }, { threshold: 0.6 });
    nums.forEach(el => { if (el.getBoundingClientRect().top > innerHeight) { el.textContent = '0'; counter.observe(el); } });
  }

  // Links to other sites open in a new tab
  document.querySelectorAll('a[href^="http"]').forEach(a => {
    try { if (new URL(a.href).host !== location.host) { a.target = '_blank'; a.rel = 'noopener'; } } catch (e) {}
  });

  // A dithered wave behind the contact section (8x8 ordered dithering, drawn on a small canvas)
  const cv = document.querySelector('canvas.dither');
  if (cv && cv.getContext) {
    const ctx = cv.getContext('2d'), off = document.createElement('canvas'), octx = off.getContext('2d');
    const PX = 3, TAU = Math.PI * 2;
    const B = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,
               3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21].map(v => (v + .5) / 64);
    const back = [60, 16, 83], front = [176, 141, 214];
    let w = 0, h = 0, img = null, raf = 0, shown = false, last = 0;
    const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const size = () => {
      const r = cv.getBoundingClientRect();
      w = Math.max(1, Math.ceil(r.width / PX)); h = Math.max(1, Math.ceil(r.height / PX));
      off.width = w; off.height = h; img = octx.createImageData(w, h);
      cv.width = w * PX; cv.height = h * PX; ctx.imageSmoothingEnabled = false;
    };
    const draw = now => {
      const t = now / 1000 * 0.6, d = img.data, narrow = w < 220;
      const rowPhase = new Float32Array(h), rowMask = new Float32Array(h), colMid = new Float32Array(w), mask = new Float32Array(w);
      // wide screens: the wave fills the right-hand side; phones: a band under the text
      for (let y = 0; y < h; y++) { rowPhase[y] = 0.35 * Math.sin(y / h * 3.1 + t * 0.8); rowMask[y] = narrow ? ease(0.66, 0.96, y / h) : 1; }
      for (let x = 0; x < w; x++) { const u = x / w; colMid[x] = (narrow ? 0.86 : 0.62) + (narrow ? 0.08 : 0.16) * Math.sin(u * 4 + t); mask[x] = narrow ? 1 : ease(0.52, 0.99, u); }
      for (let y = 0, i = 0; y < h; y++) {
        const v = y / h, row = (y & 7) * 8;
        for (let x = 0; x < w; x++, i += 4) {
          const u = x / w;
          const wave = 0.5 + 0.5 * Math.sin((u * 2.2 + rowPhase[y]) * TAU - t * 1.4);
          const dv = (v - colMid[x]) * 3.2;
          const val = (0.55 * wave + 0.45 * Math.exp(-dv * dv)) * mask[x] * rowMask[y];
          const c = val > B[row + (x & 7)] ? front : back;
          d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
        }
      }
      octx.putImageData(img, 0, 0); ctx.drawImage(off, 0, 0, w * PX, h * PX);
    };
    const loop = now => { if (!shown) { raf = 0; return; } if (now - last > 33) { draw(now); last = now; } raf = requestAnimationFrame(loop); };
    size(); draw(0);
    addEventListener('resize', () => { size(); draw(performance.now()); });
    if (!still && hasIO) {
      new IntersectionObserver(es => { shown = es[0].isIntersecting; if (shown && !raf) raf = requestAnimationFrame(loop); }).observe(cv);
    }
  }

  // Proof documents open in a viewer on the page
  let dlg = null, img = null, title = null, doc = null;
  const build = () => {
    dlg = document.createElement('dialog');
    dlg.className = 'viewer';
    dlg.setAttribute('aria-labelledby', 'viewer-title');
    const bar = document.createElement('div'); bar.className = 'vbar';
    title = document.createElement('p'); title.id = 'viewer-title';
    const close = document.createElement('button'); close.type = 'button'; close.className = 'close'; close.textContent = 'Close';
    bar.append(title, close);
    doc = document.createElement('div'); doc.className = 'doc';
    img = document.createElement('img'); img.alt = '';
    doc.append(img);
    dlg.append(bar, doc);
    document.body.append(dlg);
    close.addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    img.addEventListener('click', () => dlg.classList.toggle('zoom'));
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a.proof');
    if (!a || typeof HTMLDialogElement !== 'function') return;
    if (!dlg) build();
    if (typeof dlg.showModal !== 'function') return;
    e.preventDefault();
    const name = a.dataset.title || a.textContent;
    dlg.classList.remove('zoom');
    img.width = +a.dataset.w || 0;
    img.height = +a.dataset.h || 0;
    img.style.setProperty('--max', (+a.dataset.w || 1200) + 'px');
    img.src = a.getAttribute('href');
    img.alt = name;
    title.textContent = name;
    dlg.showModal();
    doc.scrollTo(0, 0);
  });
}

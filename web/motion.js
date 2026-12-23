// Motion for the home page, all driven by one animation loop:
//   smooth wheel scrolling · a scroll progress line · the hero drawing drifting
//   away as you scroll · the crowd of eyes popping in when it's reached · a kinetic marquee that leans with scroll
//   speed · the story lighting up word by word · a drifting ribbon of real eye
//   looks · the "what he does" stage irising open from his screen · staggered
//   reveals, 3D tilt and magnetic hovers.
// Reduced motion gets none of it: the page is simply there, finished.
// Loads after app.js (which builds the hero crowd and the reaction cards).
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const stage = document.getElementById('try');
    if (stage) stage.classList.add('dark');
    return;
  }
  const root = document.documentElement;
  root.classList.add('motion');
  const E = window.StarboyEyes;
  const fine = matchMedia('(any-pointer: fine)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const clamp01 = (v) => clamp(v, 0, 1);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const mod = (a, n) => ((a % n) + n) % n;
  const vh = () => innerHeight || root.clientHeight;
  const maxScroll = () => root.scrollHeight - vh();
  const introOn = () => root.classList.contains('intro-on');

  // ─── smooth wheel scrolling ───
  // Wheel input eases toward its target instead of jumping. Keyboard, touch,
  // the scrollbar and anchor links all stay native, and any of them cancels the glide.
  const glide = { on: false, to: 0, at: 0 };
  function scrollsInside(el, dy) {
    for (; el && el !== document.body && el !== root; el = el.parentElement) {
      if (el.scrollHeight <= el.clientHeight + 1) continue;
      if (!/(auto|scroll)/.test(getComputedStyle(el).overflowY)) continue;
      if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
    }
    return false;
  }
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.defaultPrevented || introOn() || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (scrollsInside(e.target, e.deltaY)) return;
    e.preventDefault();
    const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * vh() : e.deltaY;
    if (!glide.on) glide.to = glide.at = scrollY;
    glide.to = clamp(glide.to + dy, 0, maxScroll());
    glide.on = true;
  }, { passive: false });
  const stopGlide = () => { glide.on = false; };
  addEventListener('pointerdown', stopGlide, { passive: true });
  addEventListener('touchstart', stopGlide, { passive: true });
  addEventListener('keydown', stopGlide);

  // ─── scroll progress line ───
  const bar = document.createElement('div');
  bar.className = 'progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);

  // ─── hero: the crowd pops in from the middle once the intro is done ───
  const hero = $('.hero'), cluster = $('#cluster'), sheetArt = $('#sheet');
  for (const b of $$('.bubble', cluster)) {
    const d = Math.hypot(parseFloat(b.style.left) - 50, parseFloat(b.style.top) - 50);
    b.style.setProperty('--d', `${Math.round(120 + d * 15)}ms`);
  }
  // the crowd sits below the fold now, so it pops in when it scrolls into view
  const popIn = () => new IntersectionObserver(([en], io) => {
    if (en.isIntersecting) { io.disconnect(); cluster.classList.add('hero-go'); }
  }, { threshold: 0.25 }).observe(cluster);
  if (!introOn()) popIn();
  else new MutationObserver((_, mo) => { if (!introOn()) { mo.disconnect(); popIn(); } })
    .observe(root, { attributes: true, attributeFilter: ['class'] });

  // ─── marquee: fill each track with enough copies to wrap seamlessly ───
  const marquee = $$('.mq-row').map((row) => {
    const track = $('.mq-track', row);
    return { row, track, unit: track.innerHTML, copies: 1, width: 0, off: 0, speed: +row.dataset.speed || 1 };
  });
  function fillMarquee() {
    for (const m of marquee) {
      m.track.innerHTML = m.unit;
      const one = m.track.scrollWidth || 1;
      // (a hidden or not-yet-laid-out window can report a width of 0; never fill for less than a wide screen)
      m.copies = Math.ceil((Math.max(innerWidth, screen.width || 0, 1600) * 2) / one) + 1;
      m.track.innerHTML = m.unit.repeat(m.copies);
      m.width = m.track.scrollWidth / m.copies;
    }
  }
  fillMarquee();
  if (document.fonts) document.fonts.ready.then(fillMarquee);
  let lastW = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; fillMarquee(); } });

  // ─── story: split into words that light up as you scroll down to them ───
  const story = $$('.story[data-scrub] p').map((p) => {
    const words = [];
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const frag = document.createDocumentFragment();
      for (const part of node.nodeValue.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); continue; }
        const w = document.createElement('span');
        w.className = 'sw';
        w.textContent = part;
        w.style.opacity = '.14';
        frag.appendChild(w);
        words.push({ el: w, o: 0.14 });
      }
      node.parentNode.replaceChild(frag, node);
    }
    return { p, words };
  });

  // ─── ribbon: two rows of real eye looks, rendered once by the firmware's eye code ───
  const ribbon = $('#ribbon');
  const ribbonRows = [];
  if (ribbon && E) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 240;
    const g = cv.getContext('2d');
    const look = { gx: 0, gy: 0, blinkT: 0, blinkB: 0, pupR: 1, irX: 1, irY: 1, bwL: 0, bwR: 0, bwY: 0, smile: 0, colMix: 0, colOvr: '#000000', fx: 0, fxP: 0 };
    for (const speed of [0.55, -0.4]) {
      const row = document.createElement('div');
      row.className = 'rb-row';
      const track = document.createElement('div');
      track.className = 'rb-track';
      let html = '';
      for (let i = 0; i < 14; i++) {
        const d = E.roll();
        E.render(g, { ...look, gx: Math.random() * 24 - 12, gy: Math.random() * 10 - 5 }, d.shape, E.COLORWAYS[d.colorway], 0, d.extra);
        html += `<div class="rb-eye"><img alt="" src="${cv.toDataURL()}"></div>`;
      }
      track.innerHTML = html + html;   // two copies, so it can wrap without a seam
      row.appendChild(track);
      ribbon.appendChild(row);
      ribbonRows.push({ track, speed, off: Math.random() * 400 });
    }
  }

  // ─── the 10,000 counts up when the bar comes into view ───
  const count = $('.looks .count');
  const countBar = count && count.closest('a');
  if (countBar) countBar.setAttribute('aria-label', 'view all 10,000 eye looks');
  let countFrom = -1;

  // ─── stage ───
  const stage = $('#try.stage'), stageBg = stage && $('.stage-bg', stage), stageBezel = stage && $('.bezel', stage);
  const stageHead = stage ? $$('.wrap > h2, .wrap > .lead', stage) : [];
  if (stage && fine) {
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      stageBg.style.setProperty('--mx', `${e.clientX - r.left}px`);
      stageBg.style.setProperty('--my', `${e.clientY - r.top}px`);
    }, { passive: true });
  }

  // ─── reveals: things rise into place, one after another ───
  const reveals = [];
  const stagger = (els, step, base = 0) => els.forEach((el, i) => {
    el.classList.add('reveal');
    el.style.setProperty('--rd', `${base + i * step}ms`);
    reveals.push(el);
  });
  stagger($$('#reactions .reaction'), 70);
  stagger($$('#try .rare, #try .sticky'), 120, 120);
  stagger($$('#inside .demo, #inside .renders figure, #inside .dims'), 110, 80);
  // the parts list: each row's line draws in, without the row moving
  const lines = $$('#inside .part');
  lines.forEach((el, i) => el.style.setProperty('--rd', `${i * 60}ms`));

  // ─── tilt and magnetic hovers (mouse only) ───
  if (fine) {
    for (const el of $$('#try .starbox, #inside .demo-stage, #inside .renders figure')) {
      el.setAttribute('data-tilt', '');
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty('--rx', `${(-py * 12).toFixed(2)}deg`);
        el.style.setProperty('--ry', `${(px * 14).toFixed(2)}deg`);
      }, { passive: true });
      el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
    }
    for (const el of $$('.looks .bar, #demo-next, footer a, .navlinks a')) {
      el.setAttribute('data-magnetic', '');
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.translate = `${((e.clientX - r.left - r.width / 2) * 0.16).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`;
      }, { passive: true });
      el.addEventListener('pointerleave', () => { el.style.translate = '0px 0px'; });
    }
  }

  const renderImgs = $$('#inside .renders img');

  // ─── the loop ───
  let last = performance.now(), lastY = scrollY, vel = 0, dir = 1, skew = 0;
  function frame(now) {
    const dt = Math.min(64, now - last);
    last = now;
    const H = vh();

    if (glide.on) {
      glide.at += (glide.to - glide.at) * (1 - Math.pow(1 - 0.11, dt * 60 / 1000));
      if (Math.abs(glide.to - glide.at) < 0.5) { glide.at = glide.to; glide.on = false; }
      scrollTo({ top: glide.at, behavior: 'instant' });
    }
    const y = scrollY;
    const raw = ((y - lastY) / Math.max(dt, 1)) * 16;
    lastY = y;
    vel += (raw - vel) * 0.18;
    if (Math.abs(vel) > 0.3) dir = vel > 0 ? 1 : -1;

    bar.style.transform = `scaleX(${clamp01(y / Math.max(1, maxScroll())).toFixed(4)})`;

    // hero leans back and fades as you leave it
    const hr = hero.getBoundingClientRect();
    if (hr.bottom > -50) {
      const p = clamp01(-hr.top / (hr.height * 0.9));
      sheetArt.style.transform = `translateY(${(p * 60).toFixed(1)}px)`;
    }

    // marquee: drifts on its own, rushes and leans with scroll speed, follows scroll direction
    skew += (clamp(vel * 0.35, -9, 9) - skew) * 0.12;
    for (const m of marquee) {
      m.off += m.speed * dir * (0.05 + Math.min(Math.abs(vel), 60) * 0.03) * dt;
      m.track.style.transform = `translate3d(${(-mod(m.off, m.width)).toFixed(1)}px,0,0) skewX(${(-skew).toFixed(2)}deg)`;
    }

    // story words light up as each paragraph rises through the screen
    for (const s of story) {
      const r = s.p.getBoundingClientRect();
      if (r.bottom < -H || r.top > H * 1.5) continue;
      const lit = clamp01((H * 0.88 - r.top) / (r.height + H * 0.35)) * (s.words.length + 3);
      for (let i = 0; i < s.words.length; i++) {
        const o = Math.round((0.14 + 0.86 * clamp01(lit - i)) * 50) / 50;
        if (o !== s.words[i].o) { s.words[i].o = o; s.words[i].el.style.opacity = o; }
      }
    }

    // ribbon
    if (ribbon) {
      const rr = ribbon.getBoundingClientRect();
      if (rr.bottom > 0 && rr.top < H) {
        for (const r of ribbonRows) {
          r.off += r.speed * dir * (0.045 + Math.min(Math.abs(vel), 60) * 0.02) * dt;
          r.track.style.transform = `translate3d(${(-mod(r.off, r.track.scrollWidth / 2)).toFixed(1)}px,0,0)`;
        }
      }
    }

    // the 10,000 counts up once
    if (count && countFrom < 0 && count.getBoundingClientRect().top < H * 0.9) countFrom = now;
    if (countFrom >= 0) {
      const k = clamp01((now - countFrom) / 1600);
      const n = Math.round(10000 * (1 - Math.pow(2, -10 * k)));
      const s = (k >= 1 ? 10000 : n).toLocaleString('en-US');
      if (count.textContent !== s) count.textContent = s;
    }

    // stage: a dark circle opens from his screen and fills the section
    if (stage) {
      const sr = stage.getBoundingClientRect();
      if (sr.top < H && sr.bottom > 0) {
        const br = stageBezel.getBoundingClientRect();
        const cx = br.left + br.width / 2 - sr.left, cy = br.top + br.height / 2 - sr.top;
        const far = Math.hypot(Math.max(cx, sr.width - cx), Math.max(cy, sr.height - cy));
        const R = easeOut(clamp01((H - sr.top) / (H * 0.8))) * far;
        stageBg.style.clipPath = `circle(${R.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
        // light text only once the circle has covered the heading
        let need = 0;
        for (const el of stageHead) {
          const r = el.getBoundingClientRect();
          for (const [x, yy] of [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]]) {
            need = Math.max(need, Math.hypot(x - sr.left - cx, yy - sr.top - cy));
          }
        }
        stage.classList.toggle('dark', R >= need);
        root.classList.toggle('on-stage', R >= need && sr.top < H / 2 && sr.bottom > H / 2);
      } else root.classList.remove('on-stage');
    }

    // reveals and the part lines
    for (let i = reveals.length - 1; i >= 0; i--) {
      if (reveals[i].getBoundingClientRect().top < H * 0.92) { reveals[i].classList.add('in'); reveals.splice(i, 1); }
    }
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i].getBoundingClientRect().top < H * 0.92) { lines[i].classList.add('in'); lines.splice(i, 1); }
    }

    // render images drift inside their frames
    for (const img of renderImgs) {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H) continue;
      img.style.setProperty('--py', `${(((r.top + r.height / 2 - H / 2) / H) * -26).toFixed(1)}px`);
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

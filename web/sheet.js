// The hero drawing on the blue mat: traces Starboy's outline, numbers the
// rulers, and runs the live eyes in the drawing's screen (they follow your
// cursor and blink). Loads after eyes.js.
(function () {
  const E = window.StarboyEyes;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  // ─── rulers: a number every 100 px, like the cm marks on a cutting mat ───
  function numberRulers() {
    for (const [id, len, axis] of [['ruler-x', innerWidth, 'left'], ['ruler-y', innerHeight, 'top']]) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.textContent = '';
      for (let i = 1; i * 100 < len; i++) {
        const s = document.createElement('span');
        s.style[axis] = `${i * 100}px`;
        s.textContent = i;
        el.appendChild(s);
      }
    }
  }
  numberRulers();
  addEventListener('resize', numberRulers);

  // ─── the star: chunky five points with rounded tips, centred on the screen ───
  const sheet = document.getElementById('sheet');
  if (!sheet) return;
  const CX = 300, CY = 306, R = 242, INNER = 0.56;
  function starPath(R0, round) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 ? R0 * INNER : R0;
      pts.push([CX + Math.cos(a) * r, CY + Math.sin(a) * r]);
    }
    // round every corner with a quadratic curve through the vertex
    let d = '';
    for (let i = 0; i < 10; i++) {
      const p = pts[i], prev = pts[(i + 9) % 10], next = pts[(i + 1) % 10];
      const k = i % 2 ? round * 0.6 : round;
      const toward = (q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      const a = toward(prev, k / Math.hypot(prev[0] - p[0], prev[1] - p[1]));
      const b = toward(next, k / Math.hypot(next[0] - p[0], next[1] - p[1]));
      d += `${i ? 'L' : 'M'}${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
    }
    return d + 'Z';
  }
  const outline = document.getElementById('star-outline');
  const inner = document.getElementById('star-inner');
  outline.setAttribute('d', starPath(R, 34));
  inner.setAttribute('d', starPath(R * 0.9, 28));
  for (const p of [outline, inner]) p.style.setProperty('--len', Math.ceil(p.getTotalLength()));

  // draw it in once the intro is out of the way
  const draw = () => requestAnimationFrame(() => sheet.classList.add('drawn'));
  if (!root.classList.contains('intro-on')) draw();
  else new MutationObserver((_, mo) => { if (!root.classList.contains('intro-on')) { mo.disconnect(); draw(); } })
    .observe(root, { attributes: true, attributeFilter: ['class'] });

  // ─── live eyes in the drawing ───
  const cv = document.getElementById('hero-eye');
  const g = cv.getContext('2d');
  const look = window.StarboyStar ? window.StarboyStar.HERO : { cw: E.COLORWAYS[0], shape: 0 };
  const N = { gx: 0, gy: 0, blinkT: 0, blinkB: 0, pupR: 1, irX: 1, irY: 1, bwL: 0, bwR: 0, bwY: 0, smile: 0, colMix: 0, colOvr: '#000000', fx: 0, fxP: 0 };
  const st = { gx: 0, gy: 0, tx: 0, ty: 0, blinkAt: -1e4, blinkNext: 2500, px: null, py: null, pAt: -1e9, glanceAt: 0 };
  addEventListener('pointermove', (e) => { st.px = e.clientX; st.py = e.clientY; st.pAt = performance.now(); }, { passive: true });
  const blinkCurve = (t) => (t < 0 || t > 180 ? 0 : Math.sin((t / 180) * Math.PI));

  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(cv);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(100, now - last);
    last = now;
    if (visible) {
      if (st.px !== null && now - st.pAt < 4000) {
        const r = cv.getBoundingClientRect();
        const dx = st.px - (r.left + r.width / 2), dy = st.py - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1;
        const m = Math.min(1, d / 300);
        st.tx = (dx / d) * 22 * m;
        st.ty = (dy / d) * 14 * m;
      } else if (!reduce && now - st.glanceAt > 2200) {
        st.glanceAt = now;
        st.tx = Math.random() * 30 - 15;
        st.ty = Math.random() * 12 - 6;
      }
      const k = 1 - Math.pow(1 - 0.14, dt * 60 / 1000);
      st.gx += (st.tx - st.gx) * k;
      st.gy += (st.ty - st.gy) * k;
      if (!reduce && now - st.blinkAt > st.blinkNext) { st.blinkAt = now; st.blinkNext = 2200 + Math.random() * 3200; }
      const b = reduce ? 0 : blinkCurve(now - st.blinkAt);
      E.render(g, { ...N, gx: st.gx, gy: st.gy, blinkT: b, blinkB: b * 0.45 }, look.shape, look.cw, now);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

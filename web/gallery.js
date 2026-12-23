(function () {
  const E = window.StarboyEyes;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;
  const pointer = { x: -1e4, y: -1e4, at: -1e9 };
  window.addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); }, { passive: true });

  const grid = document.getElementById('grid');
  const PAGE = 100;
  // every look as plain data; the page only builds cards for the ones shown
  const looks = [];
  E.COLORWAYS.forEach((cw, colorway) => E.SHAPES.forEach((_, shape) => E.EXTRAS.forEach((__, extra) => {
    const l = { colorway, shape, extra, order: looks.length, shuffle: Math.random() };
    l.odds = E.oneIn(l);
    looks.push(l);
  })));

  const cards = new Map();   // canvas → card, for the cards on the page
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    const c = cards.get(en.target);
    if (!c) return;
    c.visible = en.isIntersecting;
    c.cv.width = c.cv.height = c.visible ? 240 : 1;   // only cards on screen hold pixels
    if (c.visible) draw(c, performance.now(), 16);
  }), { rootMargin: '120px' });

  function addCard(l) {
    const cw = E.COLORWAYS[l.colorway], fig = document.createElement('figure'), cv = document.createElement('canvas');
    fig.className = 'look';
    cv.width = cv.height = 1;
    cv.setAttribute('aria-hidden', 'true');
    const cap = document.createElement('figcaption');
    cap.innerHTML = `<b>${cw.name}</b>${E.SHAPES[l.shape]}${l.extra ? ' + ' + E.EXTRAS[l.extra] : ''}<br>1 in ${l.odds.toLocaleString('en-US')}<br><span class="tier ${cw.tier}">${cw.tier}</span>`;
    fig.append(cv, cap);
    fig.tabIndex = 0;
    fig.setAttribute('role', 'button');
    fig.setAttribute('aria-label', `choose ${E.nameOf(l)} for your star`);
    fig.addEventListener('click', () => choose(l));
    fig.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(l); } });
    grid.appendChild(fig);
    cards.set(cv, { l, cv, g: cv.getContext('2d'), visible: false, gx: 0, gy: 0, phase: Math.random() * 10000,
                    blinkEvery: 2600 + Math.random() * 4200, glance: { at: 0, gx: 0, gy: 0 } });
    io.observe(cv);
  }

  let shapeFilter = -1, extraFilter = -1, sort = 'shuffle', list = [], shown = 0;
  const countEl = document.getElementById('count');
  const moreBtn = document.getElementById('more');
  const ORDER = {
    shuffle: (a, b) => a.shuffle - b.shuffle, common: (a, b) => a.odds - b.odds || a.order - b.order,
    rarest: (a, b) => b.odds - a.odds || a.order - b.order, color: (a, b) => a.order - b.order,
  };
  function more() {
    list.slice(shown, shown + PAGE).forEach(addCard);
    shown = Math.min(list.length, shown + PAGE);
    moreBtn.hidden = shown >= list.length;
  }
  function apply() {
    list = looks.filter((l) => (shapeFilter < 0 || l.shape === shapeFilter) && (extraFilter < 0 || l.extra === extraFilter)).sort(ORDER[sort]);
    io.disconnect(); cards.clear(); grid.textContent = ''; shown = 0;
    more();
    countEl.textContent = `${list.length.toLocaleString('en-US')} looks`;
  }
  moreBtn.addEventListener('click', more);

  function chipGroup(el, items, current, set) {
    for (const [label, val] of items) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = label;
      b.setAttribute('aria-pressed', String(val === current()));
      b.addEventListener('click', () => {
        set(val); apply();
        el.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      });
      el.appendChild(b);
    }
  }
  chipGroup(document.getElementById('shape-group'), [['all', -1], ...E.SHAPES.map((s, i) => [s, i])], () => shapeFilter, (v) => { shapeFilter = v; });
  chipGroup(document.getElementById('extra-group'), [['all', -1], ...E.EXTRAS.map((s, i) => [s, i])], () => extraFilter, (v) => { extraFilter = v; });
  chipGroup(document.getElementById('sort-group'), [['shuffle', 'shuffle'], ['most common', 'common'], ['rarest', 'rarest'], ['by color', 'color']], () => sort, (v) => { sort = v; });

  // ─── choose a look → a seed for the serial console, and seed → look ───
  const S = window.StarboySeed;
  const W = E.COLORWAYS.map((c) => c.w);
  const panel = document.getElementById('pick');
  const pickCanvas = document.getElementById('pick-eye');
  const pickG = pickCanvas.getContext('2d');
  const pickName = document.getElementById('pick-name');
  const pickOdds = document.getElementById('pick-odds');
  const pickCmd = document.getElementById('pick-cmd');
  const copyBtn = document.getElementById('pick-copy');
  const seedForm = document.getElementById('seed-form');
  const seedInput = document.getElementById('seed-input');
  const seedMsg = document.getElementById('seed-msg');
  let picked = null;

  function show(d, seed) {
    picked = d;
    const cw = E.COLORWAYS[d.colorway];
    pickName.textContent = E.nameOf(d);
    pickOdds.textContent = `1 in ${E.oneIn(d).toLocaleString('en-US')} · ${cw.tier} · ${cw.finish}`;
    pickCmd.textContent = `seed ${S.toHex(seed)}`;
    copyBtn.textContent = 'copy';
    panel.hidden = false;
  }

  function choose(d) {
    const seed = S.findSeed(d, W, E.SHAPE_WEIGHT, E.EXTRA_WEIGHT);
    if (seed !== null) show(d, seed);
  }

  document.getElementById('pick-another').addEventListener('click', () => picked && choose(picked));
  document.getElementById('pick-close').addEventListener('click', () => { panel.hidden = true; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') panel.hidden = true; });
  copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(pickCmd.textContent); copyBtn.textContent = 'copied'; }
    catch { copyBtn.textContent = 'select it'; }
  });

  seedForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const seed = S.parseHex(seedInput.value);
    if (seed === null) { seedMsg.textContent = 'a seed is 1 to 8 hex digits, like 1a2b3c4d (the console prints it on boot)'; return; }
    seedMsg.textContent = '';
    show(S.designFromSeed(seed, W, E.SHAPE_WEIGHT, E.EXTRA_WEIGHT), seed);
  });

  const blinkCurve = (b) => (b < 80 ? (b / 80) * 0.95 : b < 200 ? (1 - (b - 80) / 120) * 0.95 : 0);
  function draw(l, now, dt) {
    const lt = now + l.phase;
    let tgx, tgy;
    if (finePointer && now - pointer.at < 4000) {
      const r = l.cv.getBoundingClientRect();
      const dx = pointer.x - (r.left + r.width / 2), dy = pointer.y - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1;
      const m = Math.min(1, d / 220);
      tgx = (dx / d) * 21 * m; tgy = (dy / d) * 13 * m;
    } else {
      if (!reduceMotion && lt - l.glance.at > 1800) {
        l.glance.at = lt;
        l.glance.gx = Math.random() < 0.35 ? 0 : Math.random() * 26 - 13;
        l.glance.gy = Math.random() < 0.35 ? 0 : Math.random() * 10 - 5;
      }
      tgx = l.glance.gx; tgy = l.glance.gy;
    }
    const k = 1 - Math.pow(1 - 0.16, dt * 60 / 1000);
    l.gx += (tgx - l.gx) * k; l.gy += (tgy - l.gy) * k;
    const blink = reduceMotion ? 0 : blinkCurve(lt % l.blinkEvery);
    E.render(l.g, { gx: l.gx, gy: l.gy, blinkT: blink, blinkB: blink * 0.45, pupR: 1, irX: 1, irY: 1, bwL: 0, bwR: 0, bwY: 0, smile: 0, colMix: 0, colOvr: '#000000', fx: 0, fxP: 0 },
             l.l.shape, E.COLORWAYS[l.l.colorway], now, l.l.extra);
  }

  apply();
  const start = performance.now();
  let last = start;
  function loop(now) {
    const dt = Math.min(100, now - last); last = now;
    for (const l of cards.values()) if (l.visible) draw(l, now, dt);
    if (picked && !panel.hidden) {
      const b = reduceMotion ? 0 : blinkCurve((now + 700) % 3800);
      E.render(pickG, { gx: 0, gy: 0, blinkT: b, blinkB: b * 0.45, pupR: 1, irX: 1, irY: 1, bwL: 0, bwR: 0, bwY: 0, smile: 0, colMix: 0, colOvr: '#000000', fx: 0, fxP: 0 },
               picked.shape, E.COLORWAYS[picked.colorway], now, picked.extra);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();

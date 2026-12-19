// Starboy reacting to each sensor, on the website's blue cutting mat, drawn frame
// by frame at 1280x720. The eyes are web/eyes.js, a row-for-row port of the
// firmware renderer; a script stands in for the sensors, and the clip says so.
// Starts and ends on the same idle frame, so the gif loops cleanly.
// promo/capture.swift drives PROMO.frame(i).
(function () {
  const W = 1280, H = 720, FPS = 30;
  const E = window.StarboyEyes, HERO = window.StarboyStar.HERO;
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const HAND = 'Caveat, "Bradley Hand", cursive', BODY = 'Kalam, "Bradley Hand", cursive', MONO = '"JetBrains Mono", Menlo, monospace';
  const MAT = '#2a6fdb', MAT_DEEP = '#1f5cc2', HL = '#ffe14d', MINT = '#8ff3ea';
  const BASE = { gx: 0, gy: 0, blinkT: 0, blinkB: 0, pupR: 1, irX: 1, irY: 1, bwL: 0, bwR: 0, bwY: 0, smile: 0, colMix: 0, colOvr: '#000000', fx: 0, fxP: 0 };

  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const prog = (t, s, d) => clamp01((t - s) / d);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // the star: where it sits and where its sensor holes are (angles in the picture,
  // measured from the right, y down; the cut-out is turned 18° so the keyring is up-right)
  const SX = 430, SY = 378, SIZE = 600, SCREEN = SIZE * 0.46;
  const holeAt = (deg, r) => [SX + Math.cos(deg * Math.PI / 180) * r, SY + Math.sin(deg * Math.PI / 180) * r];
  const VENT = holeAt(-162, SIZE * 0.36), MIC = holeAt(-306, SIZE * 0.36), CORE = [SX, SY];

  const BEATS = [
    { t: 0.0, len: 2.6, kind: 'idle', tag: 'sheet 1 · meet him', title: 'meet starboy', sub: 'a pocket pet you build by hand' },
    { t: 2.6, len: 3.2, kind: 'shake', tag: 'motion · mpu6050', title: 'shake him', sub: 'his eyes spin, then he glares at you', at: CORE },
    { t: 5.8, len: 3.2, kind: 'cold', tag: 'temp · ds18b20', title: 'take him below 10°c', sub: 'he turns icy blue and shivers', at: VENT },
    { t: 9.0, len: 3.0, kind: 'loud', tag: 'mic · max4466', title: 'yell at him', sub: 'he jumps, then darts around', at: MIC },
    { t: 12.0, len: 3.4, kind: 'alone', tag: 'timer · no input', title: 'leave him alone', sub: 'he dozes off and dreams' },
    { t: 15.4, len: 2.6, kind: 'outro', tag: 'open source', title: 'build your own', sub: 'step-by-step guide on github' },
  ];
  const DURATION = 18.0;
  const beatAt = (t) => BEATS[Math.max(0, BEATS.findIndex((b, i) => t < b.t + b.len || i === BEATS.length - 1))];

  function blinkAt(t) {
    const ph = (t + 0.5) % 3.1;
    if (ph < 0.08) return (ph / 0.08) * 0.95;
    if (ph < 0.2) return (1 - (ph - 0.08) / 0.12) * 0.95;
    return 0;
  }

  // the same moods the firmware drives from real sensors
  function eyeAt(t) {
    const b = beatAt(t), lt = t - b.t;
    const e = { ...BASE, blinkT: blinkAt(t), fxP: t * 1.5 };
    if (b.kind === 'idle' || b.kind === 'outro') {
      const k = Math.floor(lt / 0.9) + (b.kind === 'outro' ? 40 : 0);
      // the last half-second eases back to centre so the loop is seamless
      const home = b.kind === 'outro' ? 1 - prog(lt, b.len - 0.7, 0.6) : prog(lt, 0, 0.5);
      Object.assign(e, { gx: (hash(k) * 2 - 1) * 16 * home, gy: (hash(k + 5) * 2 - 1) * 8 * home });
      if (b.kind === 'outro') e.blinkT = 0;
    } else if (b.kind === 'shake') {
      if (lt < 2.0) {
        const a = lt * 9;
        Object.assign(e, { gx: Math.cos(a) * 20, gy: Math.sin(a) * 16, pupR: 0.8, blinkT: 0.2 });
      } else {
        Object.assign(e, { pupR: 0.75, irY: 0.8, bwL: 14, bwR: 14, bwY: 4, colMix: 0.5, colOvr: '#ff0000', gx: Math.sin(t * 20) * 1.5 });
      }
    } else if (b.kind === 'cold') {
      const ph = lt * 5.4;
      Object.assign(e, { blinkT: 0.25 + 0.1 * Math.sin(ph * 0.4), pupR: 0.6, irY: 1.2, bwL: 12, bwR: 12, bwY: 5,
        colMix: 0.5, colOvr: '#0000ff', fx: 10, gx: Math.sin(ph) * 7 + Math.sin(ph * 2.7) * 4 });
    } else if (b.kind === 'loud') {
      if (lt < 0.7) Object.assign(e, { pupR: 1.25, irX: 1.05, irY: 1.05, bwY: -3, gx: Math.sin(lt * 20) * 8 });
      else {
        const k = Math.floor((lt - 0.7) / 0.3);
        Object.assign(e, { gx: hash(k) * 36 - 18, gy: hash(k + 7) * 24 - 12, pupR: 0.9, irY: 0.8, bwL: 4, bwR: 4, blinkT: 0.3 + 0.2 * Math.sin(lt * 8) });
      }
    } else {
      const close = 0.45 + 0.45 * easeInOut(prog(lt, 0.1, 1.4));
      Object.assign(e, { blinkT: Math.min(0.95, close), pupR: 0.7, gy: 4, bwY: 5 * prog(lt, 0.1, 1.2) });
      if (lt > 1.6) { e.fx = 11; e.fxP = t * 3.6; e.gx = Math.sin(lt * 1.7) * 14; }
      // wake up again before the outro
      const wake = prog(lt, b.len - 0.45, 0.4);
      if (wake > 0) { e.blinkT *= 1 - wake; e.fx = wake > 0.5 ? 0 : e.fx; }
    }
    return e;
  }

  function poseAt(t) {
    const b = beatAt(t), lt = t - b.t;
    const p = { x: SX, y: SY, rot: Math.sin(t * 2 * Math.PI / DURATION * 3) * 0.02, dim: 0 };
    if (b.kind === 'shake' && lt < 2.0) {
      const decay = 1 - prog(lt, 0, 2.0);
      p.x += Math.sin(t * 71) * 24 * decay;
      p.y += Math.cos(t * 53) * 13 * decay;
      p.rot += Math.sin(t * 37) * 0.12 * decay;
    }
    if (b.kind === 'cold') p.x += Math.sin(t * 90) * 4;
    if (b.kind === 'loud' && lt < 0.7) {
      p.y -= 30 * Math.sin(Math.PI * prog(lt, 0, 0.45));
      p.rot += Math.sin(t * 60) * 0.03;
    }
    if (b.kind === 'alone') {
      const sink = easeOut(prog(lt, 0.2, 1.6)) * (1 - prog(lt, b.len - 0.45, 0.4));
      p.y += 10 * sink;
      p.dim = 0.45 * sink;
    }
    return p;
  }

  // ─── the mat ───
  function mat() {
    ctx.fillStyle = MAT;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    for (let x = 0; x < W; x += 100) ctx.fillRect(x, 0, 1, H);
    for (let y = 0; y < H; y += 100) ctx.fillRect(0, y, W, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.36)';
    for (let x = 10; x < W; x += 20) for (let y = 10; y < H; y += 20) { ctx.beginPath(); ctx.arc(x, y, 1.15, 0, 6.283); ctx.fill(); }
    // rulers
    const R = 22;
    ctx.fillStyle = MAT_DEEP;
    ctx.fillRect(0, 0, W, R);
    ctx.fillRect(0, 0, R, H);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(0, R, W, 1);
    ctx.fillRect(R, 0, 1, H);
    ctx.font = `500 10px ${MONO}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    for (let x = R; x < W; x += 10) {
      const big = (x - R) % 100 === 0;
      ctx.fillStyle = big ? '#fff' : 'rgba(255,255,255,0.6)';
      ctx.fillRect(x, R - (big ? 10 : 5), 1, big ? 10 : 5);
      if (big && x > R) ctx.fillText(String((x - R) / 100), x + 3, 3);
    }
    for (let y = R; y < H; y += 10) {
      const big = (y - R) % 100 === 0;
      ctx.fillStyle = big ? '#fff' : 'rgba(255,255,255,0.6)';
      ctx.fillRect(R - (big ? 10 : 5), y, big ? 10 : 5, 1);
      if (big && y > R) ctx.fillText(String((y - R) / 100), 3, y + 2);
    }
  }

  // ─── the star and his screen ───
  const shell = new Image();
  shell.src = '../web/shell_cut.png';
  const eyeCanvas = document.createElement('canvas');
  eyeCanvas.width = eyeCanvas.height = 240;
  const eyeG = eyeCanvas.getContext('2d');

  function star(t) {
    const p = poseAt(t), b = beatAt(t);
    E.render(eyeG, eyeAt(t), HERO.shape, HERO.cw, t * 1000);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    // mint glow behind the screen
    const glow = ctx.createRadialGradient(0, 0, SCREEN * 0.3, 0, 0, SCREEN * 0.95);
    const gA = 0.45 * (1 - p.dim);
    glow.addColorStop(0, `rgba(143,243,234,${gA})`);
    glow.addColorStop(1, 'rgba(143,243,234,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
    ctx.drawImage(shell, -SIZE / 2, -SIZE / 2, SIZE, SIZE);
    // the screen, clipped round
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, SCREEN / 2, 0, 6.283);
    ctx.clip();
    ctx.globalAlpha = 1 - p.dim;
    ctx.fillStyle = '#000';
    ctx.fillRect(-SCREEN / 2, -SCREEN / 2, SCREEN, SCREEN);
    ctx.drawImage(eyeCanvas, -SCREEN / 2, -SCREEN / 2, SCREEN, SCREEN);
    ctx.globalAlpha = 1;
    // glass glare
    const glare = ctx.createRadialGradient(-SCREEN * 0.18, -SCREEN * 0.24, 0, -SCREEN * 0.18, -SCREEN * 0.24, SCREEN * 0.5);
    glare.addColorStop(0, 'rgba(255,255,255,0.14)');
    glare.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glare;
    ctx.fillRect(-SCREEN / 2, -SCREEN / 2, SCREEN, SCREEN);
    ctx.restore();
    ctx.strokeStyle = `rgba(143,243,234,${0.85 * (1 - p.dim * 0.6)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, SCREEN / 2 + 1, 0, 6.283);
    ctx.stroke();
    ctx.restore();
  }

  // ─── what each beat adds around him ───
  function effects(t) {
    const b = beatAt(t), lt = t - b.t;
    const a = prog(lt, 0, 0.3) * (1 - prog(lt, b.len - 0.3, 0.3));
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    ctx.lineCap = 'round';
    if (b.kind === 'shake' && lt < 2.0) {
      // motion lines either side
      ctx.lineWidth = 4;
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
        const x = SX + side * (SIZE * 0.47 + i * 22), y = SY - 50 + i * 50, wob = Math.sin(t * 40 + i) * 6;
        ctx.beginPath();
        ctx.moveTo(x, y - 26 + wob);
        ctx.lineTo(x, y + 26 + wob);
        ctx.stroke();
      }
    } else if (b.kind === 'cold') {
      // snow drifting down over him
      for (let i = 0; i < 46; i++) {
        const x = 60 + hash(i) * 760, sp = 40 + hash(i + 9) * 50;
        const y = (hash(i + 3) * H + lt * sp) % H;
        const r = 2 + hash(i + 2) * 3;
        ctx.globalAlpha = a * (0.55 + 0.45 * hash(i + 4));
        ctx.beginPath();
        ctx.arc(x + Math.sin(lt * 2 + i) * 8, y, r, 0, 6.283);
        ctx.fill();
      }
      ctx.globalAlpha = a;
      // frost creeping in at the corners of the mat
      const fr = ctx.createRadialGradient(SX, SY, SIZE * 0.35, SX, SY, W * 0.85);
      fr.addColorStop(0, 'rgba(210,240,255,0)');
      fr.addColorStop(1, `rgba(210,240,255,${0.28 * prog(lt, 0, 1.2)})`);
      ctx.fillStyle = fr;
      ctx.fillRect(0, 0, W, H);
    } else if (b.kind === 'loud') {
      // sound waves coming in from the mic side
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        const ph = (lt * 1.6 + i / 3) % 1;
        ctx.globalAlpha = a * (1 - ph);
        ctx.beginPath();
        ctx.arc(MIC[0] + 210, MIC[1] + 40, 40 + ph * 140, Math.PI * 0.75, Math.PI * 1.25);
        ctx.stroke();
      }
      ctx.globalAlpha = a;
      if (lt < 0.9) {
        ctx.font = `700 ${64 + 20 * Math.sin(Math.PI * prog(lt, 0, 0.5))}px ${HAND}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = HL;
        ctx.fillText('!!', SX + 150, SY - 230);
      }
    } else if (b.kind === 'alone' && lt > 1.0) {
      // z z z floating up
      ctx.textAlign = 'center';
      for (let i = 0; i < 3; i++) {
        const ph = ((lt - 1.0) * 0.55 + i / 3) % 1;
        ctx.globalAlpha = a * Math.sin(Math.PI * ph);
        ctx.font = `700 ${30 + i * 10}px ${HAND}`;
        ctx.fillText('z', SX + 160 + ph * 60 + i * 14, SY - 170 - ph * 110);
      }
    }
    ctx.restore();
  }

  // ─── captions on the right, with a dashed leader to the sensor doing the work ───
  function captions(t) {
    const b = beatAt(t), lt = t - b.t;
    const inK = easeOut(prog(lt, 0.05, 0.4));
    const out = prog(lt, b.len - 0.3, 0.3);
    const a = inK * (1 - out);
    if (a <= 0) return;
    const X = 790;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate((1 - inK) * 24, 0);

    // sensor tag
    ctx.font = `500 15px ${MONO}`;
    const tag = b.tag.toUpperCase();
    const tw = ctx.measureText(tag).width + 26;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(X, 228, tw, 34);
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(tag, X + 13, 246);

    // title with highlighter swiped in under it
    ctx.textBaseline = 'alphabetic';
    const words = b.title;
    let fs = 70;
    ctx.font = `700 ${fs}px ${HAND}`;
    while (ctx.measureText(words).width > W - X - 60 && fs > 40) { fs -= 2; ctx.font = `700 ${fs}px ${HAND}`; }
    const ttw = ctx.measureText(words).width;
    const swipe = easeOut(prog(lt, 0.25, 0.45));
    ctx.fillStyle = HL;
    ctx.fillRect(X - 6, 318, (ttw + 12) * swipe, 22);
    ctx.fillStyle = '#fff';
    ctx.fillText(words, X, 330);

    ctx.font = `400 26px ${BODY}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(b.sub, X, 382);
    ctx.restore();

    // leader line from the tag to the part of him that senses it
    if (b.at) {
      const draw = easeOut(prog(lt, 0.3, 0.5)) * (1 - out);
      if (draw > 0) {
        const p = poseAt(t);
        const tx = b.at[0] + (p.x - SX), ty = b.at[1] + (p.y - SY);
        const fx = X - 14, fy = 246;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + (tx - fx) * draw, fy + (ty - fy) * draw);
        ctx.stroke();
        ctx.setLineDash([]);
        if (draw > 0.95) {
          ctx.beginPath();
          ctx.arc(tx, ty, 9, 0, 6.283);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  function chrome() {
    // dimension line over him
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    ctx.lineWidth = 1.5;
    const l = SX - 268, r = SX + 268, y = 58;
    ctx.beginPath();
    ctx.moveTo(l, y); ctx.lineTo(r, y);
    ctx.moveTo(l, y - 10); ctx.lineTo(l, y + 30);
    ctx.moveTo(r, y - 10); ctx.lineTo(r, y + 30);
    ctx.stroke();
    for (const [x, d] of [[l, 1], [r, -1]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + d * 12, y - 5); ctx.lineTo(x + d * 12, y + 5); ctx.fill(); }
    ctx.font = `500 14px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lab = '64.0 mm', lw = ctx.measureText(lab).width + 16;
    ctx.fillStyle = MAT;
    ctx.fillRect(SX - lw / 2, y - 10, lw, 20);
    ctx.fillStyle = '#fff';
    ctx.fillText(lab, SX, y);

    // brand, top right
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 40px ${HAND}`;
    ctx.fillText('starboy diy', W - 48, 84);

    // title block, bottom right
    const bx = W - 360, by = H - 74, bw = 320, bh = 44;
    ctx.fillStyle = 'rgba(31,92,194,0.9)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(bx + 150, by, 1, bh);
    ctx.textAlign = 'left';
    ctx.font = `500 9px ${MONO}`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('DRAWN BY', bx + 10, by + 15);
    ctx.fillText("LICENSE", bx + 160, by + 15);
    ctx.font = `500 13px ${MONO}`;
    ctx.fillStyle = '#fff';
    ctx.fillText('sripadbuilds', bx + 10, by + 34);
    ctx.fillText("MIT · open source", bx + 160, by + 34);

    // it's a simulation, and it says so
    ctx.font = `400 18px ${BODY}`;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('simulated with the real eye code · parts on the way', 48, H - 40);
  }

  function render(t) {
    t = ((t % DURATION) + DURATION) % DURATION;
    mat();
    effects(t);
    star(t);
    captions(t);
    chrome();
  }

  window.promoReady = (async () => {
    await new Promise((res) => { if (shell.complete) res(); else { shell.onload = res; shell.onerror = res; } });
    try {
      await Promise.all([document.fonts.load(`700 70px Caveat`), document.fonts.load(`400 26px Kalam`), document.fonts.load(`500 15px "JetBrains Mono"`)]);
    } catch { /* fall back to system fonts */ }
    await document.fonts.ready;
    return true;
  })();

  window.PROMO = {
    W, H, FPS, DURATION, BEATS,
    frame(i, type = 'image/png', quality = 0.95) {
      render(i / FPS);
      return canvas.toDataURL(type, quality);
    },
    render,
  };

  if (location.search.includes('play')) {
    window.promoReady.then(() => {
      const start = performance.now();
      const loop = (now) => { render((now - start) / 1000); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    });
  } else {
    window.promoReady.then(() => render(3.6));
  }
})();

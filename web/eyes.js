// Eye renderer, ported row for row from drawEye() / drawSpecialFX() in
// firmware/starboy_firmware/starboy_firmware.ino. Draws into a 240×240
// canvas, the same resolution as the GC9A01 display on the real star.
(function () {
  // 50 palettes × 20 faces × 10 extras = 10,000 looks, all designed for starboy diy.
  // name body hi pupilL pupilR finish tier
  //   finish: how the eye body is painted, using `hi` as the second colour
  //     solid · glow (lit from inside) · ring (hi rim) · split (hi bottom half)
  //     stripes (hi bands) · sparkle (hi flecks) · holo (shifting rainbow)
  //   tier: c common · u uncommon · r rare · l legendary (how often it rolls)
  const PALETTES = `mint 3ef2b5 b9ffe6 05261b 05261b glow c|comet 7cc8ff dff3ff 081a36 081a36 glow c|ember ff7b2e ffc98a 2b0c00 2b0c00 glow c|bubblegum ff86c3 ffd6ec 3b0a24 3b0a24 glow c|lime aef03a eaffb0 1a2600 1a2600 glow c|marigold ffb627 fff0b8 3a2400 3a2400 glow c|lilac b79cff ece3ff 1d0f45 1d0f45 glow c|seafoam 59e0c8 1b8f7f 04201b 04201b ring c|cherry ff4d5e ffb3ba 2e0006 2e0006 glow c|denim 4c7dff a8c1ff 060f33 060f33 ring c|peach ffab8a ffe2d6 3d1206 3d1206 solid c|snow f2f6ff f2f6ff 1b2a4a 1b2a4a solid c|jade 22c97e 8ff0c2 02261a 02261a glow c|cobalt 2f6bff 7fd0ff ffffff ffffff glow c|tomato ff5a36 ffd23f 2a0800 2a0800 ring c|plum 9b4dff d9b8ff 15003a 15003a glow c|sunset ff6f61 ffc65c 2a0a1a 2a0a1a split c|ocean 1fb6ff 0a5cff e9fbff e9fbff split c|matcha a8d672 e6f5c9 2f3d12 2f3d12 solid c|rose ff8fab ff4d79 3a0016 3a0016 ring c|glacier bff4ff 5cc8ff 06324a 06324a ring c|amber ffb000 ffe08a 301b00 301b00 glow c|scanline 39ff9f 0c7a4a 002612 002612 stripes u|candy ff7ad9 fff1a8 2a0030 2a0030 stripes u|tiger ff9a1f 2a1400 2a1400 2a1400 stripes u|twilight 6a5cff ff7ab6 fff3c4 fff3c4 split u|reef 00d1c1 ff8a5b 00262a 00262a split u|berry e0218a 6a0dad ffd1ec ffd1ec ring u|ufo 8cff3a f6ffd9 2a0038 2a0038 glow u|synth ff5fd2 5ff2ff 1d0033 1d0033 split u|bumblebee ffd21f 1b1400 1b1400 1b1400 stripes u|mantis 6dff6d 1b4d00 ff3d7f ff3d7f ring u|ink 1b2440 7aa2ff 9ec1ff 9ec1ff ring u|static e8e8e8 9a9a9a 111111 111111 stripes u|lava ff3b1f ffd000 260000 260000 glow u|frostbite dff8ff 7fd8ff 0b3d91 0b3d91 split u|stardust 3a2a8c fff6c9 ffd36b ffd36b sparkle r|nebula 6b2fd6 ffd1f5 140033 140033 sparkle r|aurora 2fffa8 8a5cff 04201a 04201a split r|opal ffe6f7 9ff5ff 6b3aa8 6b3aa8 sparkle r|oddball f4f4f4 ffffff ff3b5c 2f7bff solid r|koi ffffff ff6a2b 111111 ff6a2b ring r|firework 2b1055 ff5ec4 ffe14d ffe14d sparkle r|toxic c6ff00 1f2b00 ff00b8 ff00b8 stripes r|ghost e9f0ff ffffff 6f7fa8 6f7fa8 glow r|holo c0c0ff ffffff 101020 101020 holo l|prism ffffff ffffff ff2bd6 00e5ff holo l|supernova ff4e1a fff3b0 fff8e0 fff8e0 glow l|eclipse 050505 ffb347 ffe6b3 ffe6b3 ring l|goldrush ffcf33 ffffff 3a2200 3a2200 sparkle l`;
  const FINISHES = ['solid', 'glow', 'ring', 'split', 'stripes', 'sparkle', 'holo'];
  const TIER_WEIGHT = { c: 28, u: 17, r: 12, l: 6 };
  const TIER_NAME = { c: 'common', u: 'uncommon', r: 'rare', l: 'legendary' };
  const COLORWAYS = PALETTES.split('|').map((row) => {
    const [name, body, hi, pl, pr, finish, tier] = row.split(' ');
    return { name, body: '#' + body, hi: '#' + hi, pl: '#' + pl, pr: '#' + pr,
             style: FINISHES.indexOf(finish), finish, tier: TIER_NAME[tier], w: TIER_WEIGHT[tier] };
  });
  const TOTAL = COLORWAYS.reduce((a, c) => a + c.w, 0);

  // Pupils. kind: 0 ellipse · 1 donut · 2 moon · 3 polygon (POLYS[poly]).
  // u points toward the nose and v down, as fractions of the eye body;
  // size is the pupil radius as a fraction of the eye's width, asp its height/width.
  const SHAPES = ['orb', 'button', 'slit', 'donut', 'plus', 'star', 'moon', 'heart', 'sly', 'sleepy', 'grumpy', 'puppy', 'beam', 'sideeye', 'skeptic', 'shock', 'squint', 'feline', 'derp', 'toon'];
  const SHAPE_WEIGHT = [8, 8, 6, 5, 4, 4, 4, 3, 8, 8, 7, 6, 6, 6, 4, 4, 3, 2, 2, 2];
  const PUPILS = [
    { kind: 0, poly: 0, u: 0.30, v: 0.02, size: 0.30, asp: 1.00 },
    { kind: 0, poly: 0, u: 0.22, v: 0.04, size: 0.52, asp: 1.04 },
    { kind: 0, poly: 0, u: 0.30, v: 0.00, size: 0.15, asp: 4.20 },
    { kind: 1, poly: 0, u: 0.27, v: 0.02, size: 0.44, asp: 1.00 },
    { kind: 3, poly: 1, u: 0.27, v: 0.02, size: 0.40, asp: 1.00 },
    { kind: 3, poly: 0, u: 0.25, v: 0.03, size: 0.50, asp: 1.00 },
    { kind: 2, poly: 0, u: 0.27, v: 0.02, size: 0.42, asp: 1.00 },
    { kind: 3, poly: 2, u: 0.25, v: 0.04, size: 0.46, asp: 1.00 },
    { kind: 0, poly: 0, u: 0.34, v: 0.10, size: 0.40, asp: 1.00 },
    { kind: 0, poly: 0, u: 0.10, v: 0.22, size: 0.42, asp: 1.00 },
    { kind: 0, poly: 0, u: 0.34, v: 0.20, size: 0.34, asp: 1.00 },
    { kind: 0, poly: 0, u: 0.16, v: 0.16, size: 0.60, asp: 1.04 },
    { kind: 0, poly: 0, u: 0.16, v: 0.00, size: 0.44, asp: 1.10 },
    { kind: 0, poly: 0, u: 0.00, v: 0.10, size: 0.40, asp: 1.00 },
    { kind: 0, poly: 0, u: 0.18, v: 0.10, size: 0.36, asp: 1.00 },
    { kind: 0, poly: 0, u: 0.12, v: 0.00, size: 0.16, asp: 1.00 },
    { kind: 0, poly: 0, u: 0.24, v: 0.06, size: 0.42, asp: 1.00 },
    { kind: 0, poly: 0, u: 0.16, v: 0.04, size: 0.13, asp: 4.60 },
    { kind: 0, poly: 0, u: 0.00, v: 0.00, size: 0.34, asp: 1.00 },
    { kind: 3, poly: 3, u: 0.18, v: 0.16, size: 0.50, asp: 1.35 },
  ];
  // Faces: how each look holds its eyes. w h shine, then seven numbers for the
  // left eye and seven for the right: top lid (height, slope), bottom lid
  // (height, slope), pupil shift (right, down), pupil scale. Lid heights are in
  // eye radii from the middle (-2 and 2 = no lid), slopes tip toward the nose.
  const FACES = [
    [1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1],  // orb
    [1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1],  // button
    [1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1],  // slit
    [1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1],  // donut
    [1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1],  // plus
    [1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1],  // star
    [1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1],  // moon
    [1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1],  // heart
    [1, 1.04, 0, -2, 0, 0.42, -0.16, 0, 0, 1, -2, 0, 0.34, 0.30, 0, -0.06, 0.92],  // sly
    [1, 0.96, 0, 0.02, 0.05, 2, 0, 0, 0, 1, 0.02, 0.05, 2, 0, 0, 0, 1],  // sleepy
    [1, 1, 0, -0.18, 0.52, 2, 0, 0, 0, 1, -0.18, 0.52, 2, 0, 0, 0, 1],  // grumpy
    [1, 1, 1, -0.38, -0.42, 2, 0, 0, 0, 1, -0.38, -0.42, 2, 0, 0, 0, 1],  // puppy
    [1, 1.05, 0, -2, 0, 0.18, 0, 0, -0.18, 1, -2, 0, 0.18, 0, 0, -0.18, 1],  // beam
    [1, 0.96, 0, -0.20, 0, 2, 0, 0.52, 0, 1, -0.20, 0, 2, 0, 0.52, 0, 1],  // sideeye
    [1, 1, 0, 0.02, 0.14, 2, 0, 0, 0.12, 1, -2, 0, 2, 0, 0, -0.08, 0.85],  // skeptic
    [1, 1.12, 0, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1],  // shock
    [1, 0.95, 0, -0.26, 0.14, 0.44, -0.10, 0, 0, 1, -0.26, 0.14, 0.44, -0.10, 0, 0, 1],  // squint
    [1, 0.94, 0, -0.42, 0.46, 0.62, 0.34, 0, 0, 1, -0.42, 0.46, 0.62, 0.34, 0, 0, 1],  // feline
    [1, 1, 0, -2, 0, 2, 0, -0.34, -0.34, 1.25, -2, 0, 2, 0, -0.18, 0.40, 0.75],  // derp
    [0.80, 1.14, 0, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1],  // toon
  ];
  // Extras: worn on top of the eyes, drawn by drawExtra()
  const EXTRAS = ['plain', 'lashes', 'blush', 'brows', 'freckles', 'specs', 'scar', 'horns', 'monocle', 'halo'];
  const EXTRA_WEIGHT = [40, 12, 10, 10, 8, 7, 5, 4, 2, 2];
  // unit outlines, built from the same formulas as buildPolys() in the firmware
  const POLYS = (() => {
    const star = [], plus = [], heart = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.46 : 1.0;
      star.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    const w = 0.36;
    [[-w, -1], [w, -1], [w, -w], [1, -w], [1, w], [w, w], [w, 1], [-w, 1], [-w, w], [-1, w], [-1, -w], [-w, -w]].forEach((p) => plus.push(p));
    for (let i = 0; i < 24; i++) {
      const t = i * 2 * Math.PI / 24, s = Math.sin(t);
      heart.push([16 * s * s * s / 17, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 - 0.12]);
    }
    // toon pupil: a circle with a slice missing, like a pie
    const pie = [[0, 0]];
    for (let i = 0; i < 20; i++) {
      const a = -0.35 + i * (2 * Math.PI - 0.80) / 19;
      pie.push([Math.cos(a), Math.sin(a)]);
    }
    return [star, plus, heart, pie];
  })();
  const CX = 120, CY = 120, H = 240, IRIS_RX = 48, IRIS_RY = 56, EYE_TILT = 0.10;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const T = Math.trunc;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const blend = (a, b, t) => { const A = hex(a), B = hex(b); t = clamp(t, 0, 1); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const hue = (p) => '#' + [0, 2.094, 4.189].map((o) => ((128 + 127 * Math.sin(p + o)) | 0).toString(16).padStart(2, '0')).join('');

  // The eyes are drawn row by row into this pixel buffer and painted once per
  // frame. Hundreds of 1px fillRects per eye made pages full of eyes crawl.
  const BUF = new Uint32Array(H * H), rgba = new Map();
  let IMG = null;
  function pack(c) {   // '#rrggbb' as a little-endian canvas pixel
    let v = rgba.get(c);
    if (v === undefined) {
      const n = parseInt(c.slice(1), 16);
      v = (0xff000000 | (n & 255) << 16 | (n & 0xff00) | n >>> 16) >>> 0;
      if (rgba.size > 4000) rgba.clear();   // rainbow finishes make new colours forever
      rgba.set(c, v);
    }
    return v;
  }
  function hline(x, y, w, c) {
    const x0 = Math.max(0, x), x1 = Math.min(H, x + w);
    if (x1 > x0 && y >= 0 && y < H) BUF.fill(pack(c), y * H + x0, y * H + x1);
  }
  function circle(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x + 0.5, y + 0.5, r + 0.5, 0, Math.PI * 2); g.fill(); }
  function tri(g, x0, y0, x1, y1, x2, y2, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x0 + .5, y0 + .5); g.lineTo(x1 + .5, y1 + .5); g.lineTo(x2 + .5, y2 + .5); g.closePath(); g.fill(); }

  function ellSpan(cx, cy, rx, ry, ang, y) {
    return ellSpanCS(cx, cy, rx, ry, Math.cos(ang), Math.sin(ang), y);
  }
  // same, with the angle's cos and sin worked out once per eye
  function ellSpanCS(cx, cy, rx, ry, c, s, y) {
    const dy = y - cy;
    const irx = 1 / (rx * rx), iry = 1 / (ry * ry);
    const A = c * c * irx + s * s * iry, B = 2 * dy * c * s * (irx - iry);
    const C = dy * dy * (s * s * irx + c * c * iry) - 1, disc = B * B - 4 * A * C;
    if (disc <= 0) return null;
    const r = Math.sqrt(disc);
    return [cx + (-B - r) / (2 * A), cx + (-B + r) / (2 * A)];
  }
  function circleSpan(cx, cy, r, y) {
    const dy = y - cy, h = r * r - dy * dy;
    if (h <= 0) return null;
    const w = Math.sqrt(h);
    return [cx - w, cx + w];
  }
  // where row y crosses a closed outline (even-odd), as [x0, x1] pairs
  function polySpans(pts, ox, oy, sc, y, out, asp = 1) {
    const xs = [];
    for (let i = 0, n = pts.length; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      const py = oy + p[1] * sc * asp, qy = oy + q[1] * sc * asp;
      if ((py <= y) !== (qy <= y)) {
        const px = ox + p[0] * sc, qx = ox + q[0] * sc;
        xs.push(px + (y - py) * (qx - px) / (qy - py));
      }
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
  }

  const REPLACES_PUPIL = new Set([2, 3, 6, 7, 8, 15, 16, 18]);

  function drawEye(cx, cy, isLeft, eye, shape, cw, now) {
    const side = isLeft ? 1 : -1;
    const gx = clamp(eye.gx, -26, 26), gy = clamp(eye.gy, -18, 18);
    let rx = IRIS_RX * clamp(eye.irX, 0.5, 1.02), ry = IRIS_RY * clamp(eye.irY, 0.5, 1.2);
    const fc = FACES[shape], fo = isLeft ? 3 : 10;
    rx *= fc[0]; ry *= fc[1];
    if (eye.fx === 17) {
      const a = Math.max(0, Math.sin(eye.fxP * 3)), b = Math.max(0, Math.sin(eye.fxP * 3 - 0.7));
      const beat = a ** 12 + 0.6 * b ** 12;
      rx *= 1 + 0.06 * beat; ry *= 1 + 0.06 * beat;
    }
    const ex = cx + gx * 0.35, ey = cy + gy * 0.35, bodyAng = -side * EYE_TILT;
    const bc = Math.cos(bodyAng), bs = Math.sin(bodyAng);
    const open = 1 - 0.94 * clamp(eye.blinkT, 0, 1), pivot = ey + ry * 0.45;

    // pupil
    const pd = PUPILS[shape], ps = clamp(eye.pupR, 0.4, 1.6) * fc[fo + 6];
    const R = pd.size * rx * ps, prx = R, pry = R * pd.asp;
    let pu = pd.u, pv = pd.v;
    if (eye.fx === 9) { pu = Math.min(0.62, pu + 0.30); pv -= 0.10; }
    const ppx = ex + (side * pu + fc[fo + 4]) * rx + gx * 0.65, ppy = ey + (pv + fc[fo + 5]) * ry + gy * 0.55;
    const drawPupil = !REPLACES_PUPIL.has(eye.fx);
    const pupTop = ppy - Math.max(prx, pry) * 1.05, pupBot = ppy + Math.max(prx, pry) * 1.05;

    // shine: a big highlight up and out from the pupil, a small one below it
    const l1x = ppx - 0.26 * rx, l1y = ppy - 0.30 * ry, l1r = 0.14 * rx;
    const l2x = ppx + 0.12 * rx, l2y = ppy + 0.16 * ry, l2r = 0.055 * rx;

    // colours
    const mix = (c) => eye.colMix > 0.5 ? eye.colOvr : blend(c, eye.colOvr, eye.colMix);
    let bodyC = mix(cw.body), hiC = mix(cw.hi);
    let style = cw.style;
    if (eye.fx === 1) { bodyC = hue(eye.fxP * 1.5 + (isLeft ? 0 : 0.6)); style = 0; }
    if (eye.fx === 16) { bodyC = blend(bodyC, '#00004a', 0.8); style = 0; }
    if (style === 6 && eye.colMix > 0.5) style = 0;   // a mood colour wins over the rainbow
    const pupC = isLeft ? cw.pl : cw.pr;
    const glowMid = blend(bodyC, hiC, 0.5);
    const gcy = ey - 0.10 * ry;   // glow and ring centre: a little above the middle

    // Expression lids: a slanted black cut across the top, a flat one along the bottom
    const top = pivot + (ey - ry - pivot) * open, bot = pivot + (ey + ry - pivot) * open;
    const bw = isLeft ? eye.bwL : eye.bwR;
    const cutDepth = Math.max(0, eye.bwY) * 1.6 + Math.max(0, bw) * 0.9;
    const cutSlope = Math.max(0, bw) * 0.025 * side, cutA = top + cutDepth - cutSlope * ex;
    const botCut = bot - Math.max(0, eye.blinkB - 0.45 * eye.blinkT) * ry * 1.4;
    const smile = clamp(eye.smile, 0, 1);
    const smileBase = bot - smile * ry * 0.45 * open, smileK = smile * ry * 0.45 * open / (1.69 * rx * rx);
    // Face lids: they lift out of the way when his eyes go wide or an effect takes over
    const lift = eye.fx !== 0 ? 1.5 : clamp((eye.irY - 1) / 0.1, 0, 1) * 1.5;
    const lidT = ey + (fc[fo] - lift) * ry, lidTm = fc[fo + 1] * side * ry / rx;
    const lidB = ey + (fc[fo + 2] + lift) * ry, lidBm = fc[fo + 3] * side * ry / rx;
    const y0 = Math.max(0, Math.floor(pivot + (ey - ry - 2 - pivot) * open));
    const y1 = Math.min(H - 1, Math.ceil(pivot + (ey + ry + 2 - pivot) * open));
    const glitchSeed = Math.floor(now / 90);
    const holoT = now * 0.0009 + (isLeft ? 0 : 0.5);
    const twinkle = now * 0.003;
    const pupSpans = [];

    for (let Y = y0; Y <= y1; Y++) {
      if (Y > botCut) break;
      const sy = pivot + (Y - pivot) / open;
      const b = ellSpanCS(ex, ey, rx, ry, bc, bs, sy);
      if (!b) continue;
      let [bx0, bx1] = b;
      if (cutDepth > 0.3 || cutSlope !== 0) {
        if (Math.abs(cutSlope) < 1e-4) { if (Y < cutA) continue; }
        else { const xl = (Y - cutA) / cutSlope; if (cutSlope > 0) bx1 = Math.min(bx1, xl); else bx0 = Math.max(bx0, xl); }
      }
      const lt = sy - lidT, lb = sy - lidB;
      if (Math.abs(lidTm) < 1e-4) { if (lt < 0) continue; }
      else if (lidTm > 0) bx1 = Math.min(bx1, ex + lt / lidTm); else bx0 = Math.max(bx0, ex + lt / lidTm);
      if (Math.abs(lidBm) < 1e-4) { if (lb > 0) continue; }
      else if (lidBm > 0) bx0 = Math.max(bx0, ex + lb / lidBm); else bx1 = Math.min(bx1, ex + lb / lidBm);
      if (bx1 - bx0 < 0.5) continue;

      let shift = 0, swapC = false;
      if (eye.fx === 4) {
        let h = (Math.imul(T(Y / 7), 2654435761) ^ Math.imul(glitchSeed, 40503)) >>> 0;
        h = (h ^ (h >>> 13)) >>> 0;
        if ((h & 7) === 0) { shift = ((h >>> 4) % 17) - 8; swapC = ((h >>> 9) & 1) === 1; }
      }

      // this row's body colour, by finish
      let rowBody = bodyC;
      if (style === 2) rowBody = hiC;                                            // ring: rim first
      else if (style === 3 && sy > ey + 0.12 * ry) rowBody = hiC;                // split
      else if (style === 4 && (Math.floor((sy - ey + 900) / 9) & 1)) rowBody = hiC;  // stripes
      else if (style === 6) rowBody = blend(hue(holoT + (sy - ey) / ry * 1.6), bodyC, 0.25);
      let rowPup = pupC;
      if (swapC) { const t = rowBody; rowBody = rowPup; rowPup = t; }

      // pupil spans on this row
      pupSpans.length = 0;
      if (drawPupil && sy >= pupTop && sy <= pupBot) {
        if (pd.kind === 0) {
          const p = ellSpan(ppx, ppy, prx, pry, side * 0.04, sy);
          if (p) pupSpans.push(p);
        } else if (pd.kind === 1) {
          const o = ellSpanCS(ppx, ppy, prx, pry, 1, 0, sy), i = ellSpanCS(ppx, ppy, prx * 0.5, pry * 0.5, 1, 0, sy);
          if (o && i) { pupSpans.push([o[0], i[0]], [i[1], o[1]]); } else if (o) pupSpans.push(o);
        } else if (pd.kind === 2) {
          const a = circleSpan(ppx, ppy, R, sy), m = circleSpan(ppx - side * 0.45 * R, ppy - 0.30 * R, 0.80 * R, sy);
          if (a && m) { pupSpans.push([a[0], Math.min(a[1], m[0])], [Math.max(a[0], m[1]), a[1]]); } else if (a) pupSpans.push(a);
        } else {
          polySpans(POLYS[pd.poly], ppx, ppy, R, sy, pupSpans, pd.asp);
        }
      }

      const seg = (a0, a1) => {
        if (a1 - a0 < 0.5) return;
        // one piece of colour, clipped to this piece of the eye
        const put = (x0, x1, c) => {
          const q0 = Math.max(x0, a0), q1 = Math.min(x1, a1);
          if (q1 - q0 < 0.5) return;
          const j0 = Math.round(q0) + shift;
          hline(j0, Y, Math.max(1, Math.round(q1) + shift - j0), c);
        };
        const i0 = Math.round(a0) + shift, i1 = Math.round(a1) + shift;
        if (eye.fx === 20) { hline(i0 - 3, Y, i1 - i0, '#ff0000'); hline(i0 + 3, Y, i1 - i0, '#00ffff'); }
        hline(i0, Y, i1 - i0, rowBody);

        if (!swapC) {
          if (style === 1) {
            if (Math.abs(sy - gcy) < ry * 0.72) { const s1 = ellSpanCS(ex, gcy, rx * 0.72, ry * 0.72, bc, bs, sy); if (s1) put(s1[0], s1[1], glowMid); }
            if (Math.abs(sy - gcy) < ry * 0.42) { const s2 = ellSpanCS(ex, gcy, rx * 0.42, ry * 0.42, bc, bs, sy); if (s2) put(s2[0], s2[1], hiC); }
          } else if (style === 2) {
            const s1 = ellSpanCS(ex, ey, rx * 0.80, ry * 0.82, bc, bs, sy);
            if (s1) put(s1[0], s1[1], bodyC);
          } else if (style === 5) {
            for (let k = 0; k < SPARKLES.length; k++) {
              const [u, v] = SPARKLES[k], fy = ey + v * ry;
              const fr = 1 + 2.2 * Math.abs(Math.sin(twinkle + k * 1.7));
              if (Math.abs(sy - fy) >= fr) continue;
              const s = circleSpan(ex + side * u * rx, fy, fr, sy);
              if (s) put(s[0], s[1], hiC);
            }
          }
        }
        for (const p of pupSpans) put(p[0], p[1], rowPup);
        if (drawPupil && !swapC && fc[2]) {
          if (Math.abs(sy - l1y) < l1r) { const s = circleSpan(l1x, l1y, l1r, sy); if (s) put(s[0], s[1], '#ffffff'); }
          if (Math.abs(sy - l2y) < l2r) { const s = circleSpan(l2x, l2y, l2r, sy); if (s) put(s[0], s[1], '#ffffff'); }
        }
      };
      if (smileK > 1e-6 && Y > smileBase) {
        const h = Math.sqrt((Y - smileBase) / smileK);
        seg(bx0, Math.min(bx1, ex - h));
        seg(Math.max(bx0, ex + h), bx1);
      } else seg(bx0, bx1);
    }

    const F = { px: ppx, py: pivot + (ppy - pivot) * open, rx, ry: ry * open, side, body: bodyC, pup: pupC };
    // effects and extras go on top, after the buffer is painted
    return {
      fx: eye.fx !== 0 && (open > 0.3 || eye.fx === 11) ? (g) => drawFX(g, eye, T(ex), T(pivot + (ey - pivot) * open), F) : null,
      ex, ey, rx, ry, open, pivot, lidT, lidTm, cutDepth, cutA, cutSlope,
      acc: luma(bodyC) >= luma(hiC) ? bodyC : hiC,   // whichever of his colours shows up on black
    };
  }
  // sparkle flecks, as fractions of the eye (u toward the nose, v down)
  const SPARKLES = [[-0.55, -0.35], [0.45, -0.55], [-0.35, 0.55], [0.60, 0.25], [0.05, -0.75]];

  function thickLine(g, x0, y0, x1, y1, w, c) {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    if (len < 0.01) return;
    const nx = -dy / len * w * 0.5, ny = dx / len * w * 0.5;
    tri(g, T(x0 + nx), T(y0 + ny), T(x1 + nx), T(y1 + ny), T(x1 - nx), T(y1 - ny), c);
    tri(g, T(x0 + nx), T(y0 + ny), T(x1 - nx), T(y1 - ny), T(x0 - nx), T(y0 - ny), c);
    circle(g, T(x0), T(y0), T(w * 0.5), c); circle(g, T(x1), T(y1), T(w * 0.5), c);
  }
  function heart(g, x, y, r, c) {
    circle(g, x - T(r / 2), y - T(r / 4), T(r / 2) + 1, c);
    circle(g, x + T(r / 2), y - T(r / 4), T(r / 2) + 1, c);
    tri(g, x - r - 1, y - T(r / 8), x + r + 1, y - T(r / 8), x, y + r + 2, c);
  }
  function star(g, x, y, r, rot, c) {
    const ir = T(r * 45 / 100);
    for (let i = 0; i < 5; i++) {
      const a0 = rot - Math.PI / 2 + i * 2 * Math.PI / 5, a1 = a0 + Math.PI / 5, a2 = a0 + 2 * Math.PI / 5;
      tri(g, x, y, x + T(r * Math.cos(a0)), y + T(r * Math.sin(a0)), x + T(ir * Math.cos(a1)), y + T(ir * Math.sin(a1)), c);
      tri(g, x, y, x + T(ir * Math.cos(a1)), y + T(ir * Math.sin(a1)), x + T(r * Math.cos(a2)), y + T(r * Math.sin(a2)), c);
    }
  }
  function drop(g, x, y, r, tip, c) { circle(g, x, y, r, c); tri(g, x - r, y, x + r, y, x, y - tip, c); }
  function diamond(g, x, y, r, c) { tri(g, x - r, y, x + r, y, x, y - r, c); tri(g, x - r, y, x + r, y, x, y + r, c); }

  const luma = (c) => { const [r, gr, b] = hex(c); return 2 * r + 5 * gr + b; };
  function blob(g, x, y, rx, ry, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); }
  // an ellipse outline: outer radii rx, ry, drawn t thick inwards
  function ring(g, x, y, rx, ry, t, c) { g.strokeStyle = c; g.lineWidth = t; g.beginPath(); g.ellipse(x, y, rx - t / 2, ry - t / 2, 0, 0, Math.PI * 2); g.stroke(); }
  // screen y of the top of the visible eye at x, lids and blink included
  function edgeTop(e, x) {
    const q = clamp((x - e.ex) / e.rx, -1, 1);
    let y = Math.max(e.ey - e.ry * Math.sqrt(1 - q * q), e.lidT + e.lidTm * (x - e.ex));
    y = e.pivot + (y - e.pivot) * e.open;
    return e.cutDepth > 0.3 ? Math.max(y, e.cutA + e.cutSlope * x) : y;
  }
  // Same numbers, in the same order, as drawExtra() in firmware/starboy_firmware/extras.ino
  function drawExtra(g, extra, k, e, now) {
    const L = k === 0, side = L ? 1 : -1;
    switch (extra) {
      case 1:   // lashes: three on the outer half of the top lid
        for (let i = 0; i < 3; i++) {
          const x = e.ex - side * (0.36 + 0.25 * i) * e.rx, y = edgeTop(e, x) + 1;
          thickLine(g, x, y, x - side * (5 + 4 * i), y - (14 - 3 * i), 5, e.acc);
        }
        break;
      case 2:   // blush
        blob(g, e.ex - side * 24, e.ey + 67, 13, 7, '#ff6f9c');
        break;
      case 3: { // brows: ride on the top lid
        const xi = e.ex + side * 0.60 * e.rx, xm = e.ex - side * 0.05 * e.rx, xo = e.ex - side * 0.70 * e.rx;
        const yi = edgeTop(e, xi) - 12, ym = edgeTop(e, xm) - 12, yo = edgeTop(e, xo) - 12;
        thickLine(g, xi, yi, xm, ym, 7, e.acc);
        thickLine(g, xm, ym, xo, yo, 7, e.acc);
        break;
      }
      case 4:   // freckles
        circle(g, e.ex - side * 34, e.ey + 58, 3, '#d9935f');
        circle(g, e.ex - side * 22, e.ey + 68, 3, '#d9935f');
        circle(g, e.ex - side * 9, e.ey + 63, 3, '#d9935f');
        break;
      case 5:   // specs: a round frame and a stub of the arm
        ring(g, e.ex, e.ey, 48, 57, 3, '#000000');
        ring(g, e.ex, e.ey, 52, 61, 5, '#ffffff');
        thickLine(g, e.ex - side * 51, e.ey - 8, e.ex - side * 64, e.ey - 12, 5, '#ffffff');
        break;
      case 6:   // scar, over the left eye only
        if (!L) break;
        thickLine(g, e.ex - 16, e.ey - 64, e.ex + 6, e.ey + 62, 9, '#000000');
        thickLine(g, e.ex - 16, e.ey - 64, e.ex + 6, e.ey + 62, 5, '#ff9d9d');
        for (let i = 0; i < 3; i++) {
          const x = e.ex - 12 + 7 * i, y = e.ey - 40 + 40 * i;
          thickLine(g, x - 8, y + 2, x + 8, y - 2, 5, '#ff9d9d');
        }
        break;
      case 7:   // horns
        tri(g, e.ex + side * 2, e.ey - 61, e.ex - side * 28, e.ey - 50, e.ex - side * 20, e.ey - 88, '#ff3030');
        break;
      case 8:   // monocle on the right eye, with a chain
        if (L) break;
        ring(g, e.ex, e.ey, 48, 57, 3, '#000000');
        ring(g, e.ex, e.ey, 52, 61, 5, '#ffc83d');
        for (let i = 0; i < 5; i++) circle(g, e.ex + 38 - 6 * i, e.ey + 54 + 8 * i, 2, '#ffc83d');
        break;
      case 9:   // halo, once for the pair, bobbing
        if (L) ring(g, e.ex + 52, e.ey - 87 + 2 * Math.sin(now * 0.002), 40, 11, 5, '#ffd84a');
        break;
    }
  }

  function drawFX(g, eye, cx, cy, F) {
    const p = eye.fxP, px = T(F.px), py = T(F.py), r = Math.max(4, T(F.rx * 0.42));
    switch (eye.fx) {
      case 2: heart(g, px, py, T(r * (1 + 0.15 * Math.max(0, Math.sin(p * 4)))), '#ff1431'); break;
      case 3: star(g, px, py, T(r * 115 / 100), p * 0.6 * F.side, '#ffce00'); break;
      case 6: {
        const maxR = T(Math.min(F.rx, F.ry) * 0.78), off = T((p * 10) % 12);
        for (let ring = maxR + 12; ring > 2; ring -= 6) {
          const rr = ring - off;
          if (rr < 2 || rr > maxR) continue;
          circle(g, cx, cy, rr, (T(ring / 6) % 2) ? F.pup : F.body);
        }
        break;
      }
      case 7: {
        const head = T(p * 8) % 8, dr = Math.max(3, T(F.rx * 0.09));
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4 * F.side - Math.PI / 2, age = (head - i + 8) % 8;
          circle(g, cx + T(F.rx * 0.48 * Math.cos(a)), cy + T(F.ry * 0.48 * Math.sin(a)), dr, blend(F.pup, F.body, age / 8));
        }
        break;
      }
      case 8:
        if (T(p * 6) % 2 === 0) { g.fillStyle = F.pup; g.fillRect(px - T(r * 6 / 10), py - T(r * 6 / 10), T(r * 12 / 10), T(r * 12 / 10)); }
        break;
      case 10: {
        const SP = [[-0.35, -0.40], [0.30, -0.10], [-0.10, 0.45]];
        SP.forEach(([u, v], i) => diamond(g, cx + T(u * F.rx * F.side), cy + T(v * F.ry), 2 + T(3 * Math.abs(Math.sin(p * 0.8 + i * 2.1))), '#deffff'));
        break;
      }
      case 11:
        for (let i = 0; i < 3; i++) {
          const t = (p * 0.25 + i * 0.33) % 1, by = cy - T(F.ry) - 6 - T(t * 34);
          if (by >= 2) circle(g, cx - T(F.side * (8 - i * 8)), by, 2 + i, F.body);
        }
        break;
      case 12: {
        const t = (p * 0.8) % 1, ty = cy + T(F.ry * 0.55) + T(t * 46);
        if (ty < H - 6) drop(g, cx + T(F.side * F.rx * 0.45), ty, 5, 12, '#5aa2ff');
        break;
      }
      case 15: {
        const xr = T(Math.min(F.rx, F.ry) * 0.5), w = Math.max(5, xr * 0.45);
        thickLine(g, cx - xr, cy - xr, cx + xr, cy + xr, w, F.pup);
        thickLine(g, cx + xr, cy - xr, cx - xr, cy + xr, w, F.pup);
        break;
      }
      case 16: {
        const lim = Math.min(F.rx, F.ry) * 0.78;
        for (let i = 0; i < 14; i++) {
          const ang = p * (0.6 + 0.08 * i) * F.side + i * 2.4, rad = Math.min(lim, F.rx * (0.10 + 0.05 * i));
          circle(g, cx + T(rad * Math.cos(ang)), cy + T(rad * Math.sin(ang) * F.ry / F.rx), i % 4 === 0 ? 2 : 1, i % 3 === 0 ? '#ffffff' : F.pup);
        }
        break;
      }
      case 18: {
        const f1 = Math.sin(p * 9 + F.side), f2 = Math.sin(p * 11 - F.side), base = py + T(r / 3);
        drop(g, px, base, T(r * 80 / 100), T(r * (2.2 + 0.4 * f1)), '#ff0000');
        drop(g, px, base + T(r / 8), T(r * 55 / 100), T(r * (1.6 + 0.3 * f2)), '#ff8200');
        drop(g, px, base + T(r / 4), T(r * 30 / 100), r, '#ffff00');
        break;
      }
    }
  }

  function render(g, eye, shape, cw, now, extra = 0) {
    BUF.fill(0xff000000);
    const L = drawEye(CX - 52, CY, true, eye, shape, cw, now);
    const R = drawEye(CX + 52, CY, false, eye, shape, cw, now);
    if (!IMG) IMG = new ImageData(new Uint8ClampedArray(BUF.buffer), H, H);
    g.putImageData(IMG, 0, 0);
    if (L.fx) L.fx(g);
    if (R.fx) R.fx(g);
    if (extra) { drawExtra(g, extra, 0, L, now); drawExtra(g, extra, 1, R, now); }
  }

  function weightedPick(weights) {
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < weights.length; i++) { if (r < weights[i]) return i; r -= weights[i]; }
    return weights.length - 1;
  }
  function roll() {
    return { colorway: weightedPick(COLORWAYS.map((c) => c.w)), shape: weightedPick(SHAPE_WEIGHT), extra: weightedPick(EXTRA_WEIGHT) };
  }
  const rarity = (i) => 100 * COLORWAYS[i].w / TOTAL;

  // how rare one exact look is, as "1 in N"
  const oneIn = (d) => Math.round(1 / (COLORWAYS[d.colorway].w / TOTAL * SHAPE_WEIGHT[d.shape] / 100 * EXTRA_WEIGHT[d.extra] / 100));
  const nameOf = (d) => `${SHAPES[d.shape]} ${COLORWAYS[d.colorway].name}${d.extra ? ' + ' + EXTRAS[d.extra] : ''}`;

  window.StarboyEyes = { EXTRAS, EXTRA_WEIGHT, oneIn, nameOf, COLORWAYS, SHAPES, SHAPE_WEIGHT, FACES, FINISHES, render, roll, rarity, clamp };
})();

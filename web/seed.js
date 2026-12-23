// Exact port of initEyeDesign() in firmware/starboy_firmware/starboy_firmware.ino:
// the same 32-bit LCG and the same weighted picks, so a seed shown here is the
// look a real star rolls, and `seed <hex>` in the serial console sets it.
(function (root) {
  const LCG_MUL = 1664525, LCG_ADD = 1013904223;

  function designFromSeed(seed, weights, shapeWeights, extraWeights) {
    let s = seed >>> 0;
    const rnd = (n) => {
      s = (Math.imul(s, LCG_MUL) + LCG_ADD) >>> 0;
      return ((s >>> 8) % n) & 0xffff;   // (uint16_t)((s >> 8) % n): modulo first, then the cast
    };
    const total = weights.reduce((a, w) => a + w, 0);
    let pick = rnd(total);
    let colorway = weights.length - 1;
    for (let i = 0; i < weights.length; i++) {
      if (pick < weights[i]) { colorway = i; break; }
      pick -= weights[i];
    }
    pick = rnd(100);
    let shape = shapeWeights.length - 1;
    for (let i = 0; i < shapeWeights.length; i++) {
      if (pick < shapeWeights[i]) { shape = i; break; }
      pick -= shapeWeights[i];
    }
    pick = rnd(100);
    let extra = extraWeights.length - 1;
    for (let i = 0; i < extraWeights.length; i++) {
      if (pick < extraWeights[i]) { extra = i; break; }
      pick -= extraWeights[i];
    }
    return { colorway, shape, extra };
  }

  // Random search for a seed that rolls a given look. The rarest look is 1 in
  // ~413,000, so each try stops at the first part that doesn't match.
  function findSeed(want, weights, shapeWeights, extraWeights, random = Math.random, maxTries = 20000000) {
    const from = (w, k) => w.slice(0, k).reduce((a, b) => a + b, 0);
    const total = from(weights, weights.length);
    const c0 = from(weights, want.colorway), c1 = c0 + weights[want.colorway];
    const s0 = from(shapeWeights, want.shape), s1 = s0 + shapeWeights[want.shape];
    const e0 = from(extraWeights, want.extra), e1 = e0 + extraWeights[want.extra];
    for (let i = 0; i < maxTries; i++) {
      const seed = (Math.floor(random() * 0xffffffff) >>> 0) || 1;
      let s = (Math.imul(seed, LCG_MUL) + LCG_ADD) >>> 0, p = (s >>> 8) % total;
      if (p < c0 || p >= c1) continue;
      s = (Math.imul(s, LCG_MUL) + LCG_ADD) >>> 0; p = (s >>> 8) % 100;
      if (p < s0 || p >= s1) continue;
      s = (Math.imul(s, LCG_MUL) + LCG_ADD) >>> 0; p = (s >>> 8) % 100;
      if (p >= e0 && p < e1) return seed;
    }
    return null;
  }

  const toHex = (seed) => (seed >>> 0).toString(16).padStart(8, '0');
  const parseHex = (text) => {
    const clean = String(text).trim().toLowerCase().replace(/^0x/, '');
    if (!/^[0-9a-f]{1,8}$/.test(clean)) return null;
    const v = parseInt(clean, 16) >>> 0;
    return v === 0 ? null : v;   // the firmware treats 0 as "no seed yet"
  };

  const api = { designFromSeed, findSeed, toHex, parseHex, LCG_MUL, LCG_ADD };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StarboySeed = api;
})(typeof window !== 'undefined' ? window : this);

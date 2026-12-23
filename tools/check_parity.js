// Checks that the firmware and every web copy of the eye renderer agree.
// Run from the repo root:  node tools/check_parity.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const failures = [];
let checks = 0;
const expect = (ok, msg) => { checks++; if (!ok) failures.push(msg); };
const near = (a, b) => Math.abs(a - b) < 1e-6;

const ino = read('firmware/starboy_firmware/starboy_firmware.ino');

// ─── firmware tables ─────────────────────────────────────
const fwColorways = [...ino.matchAll(/\{\s*"([a-z]+)",\s*0x([0-9A-F]{6}),\s*0x([0-9A-F]{6}),\s*0x([0-9A-F]{6}),\s*0x([0-9A-F]{6}),\s*(\d),\s*(\d+)\s*\}/g)]
  .map((m) => ({ name: m[1], body: m[2].toLowerCase(), hi: m[3].toLowerCase(), pl: m[4].toLowerCase(), pr: m[5].toLowerCase(), style: +m[6], w: +m[7] }));
const fwShapeWeight = ino.match(/SHAPE_WEIGHT\[NUM_SHAPES\]\s*=\s*\{([^}]+)\}/)[1].split(',').map(Number);
const fwShapeNames = [...ino.match(/SHAPE_NAMES\[NUM_SHAPES\]\s*=\s*\{([^}]+)\}/)[1].matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
const fwPupils = [...ino.matchAll(/\{\s*(\d),\s*(\d),\s*([\d.]+)f,\s*([\d.]+)f,\s*([\d.]+)f,\s*([\d.]+)f\s*\}/g)]
  .map((m) => [+m[1], +m[2], +m[3], +m[4], +m[5], +m[6]]);
const fwNum = (name) => +ino.match(new RegExp(`#define\\s+${name}\\s+\\(?[A-Z]*\\s*[-+]?\\s*([\\d.]+)`))[1];
const fwGeom = { IRIS_RX: fwNum('IRIS_RX'), IRIS_RY: fwNum('IRIS_RY'), EYE_TILT: fwNum('EYE_TILT'), EYE_OFFSET: fwNum('EYE_R_X') };
const fwTune = ino.match(/TUNING_DEFAULTS\s*=\s*\{([^}]+)\}/)[1].split(',').map((v) => parseFloat(v));
const fwShakeMs = +ino.match(/#define\s+SHAKE_MS\s+(\d+)/)[1];

expect(fwColorways.length === 50, `firmware has ${fwColorways.length} palettes, expected 50`);
expect(new Set(fwColorways.map((c) => c.name)).size === fwColorways.length, 'firmware colorway names are not unique');
expect(fwShapeWeight.reduce((a, b) => a + b, 0) === 100, 'firmware shape weights do not add up to 100');
expect(fwPupils.length === 20, `firmware has ${fwPupils.length} pupil shapes, expected 20`);
expect(fwShapeNames.length === 20, `firmware has ${fwShapeNames.length} shape names, expected 20`);
expect(+ino.match(/#define NUM_COLORWAYS (\d+)/)[1] === fwColorways.length, 'firmware: NUM_COLORWAYS does not match the palette table');

// ─── a web renderer, loaded for real ─────────────────────
function loadEyes(rel) {
  const sandbox = { window: {}, Math, console };
  vm.createContext(sandbox);
  vm.runInContext(read(rel), sandbox, { filename: rel });
  return sandbox.window.StarboyEyes;
}

function compareSource(label, src, colorways) {
  expect(colorways.length === fwColorways.length, `${label}: ${colorways.length} colorways vs firmware ${fwColorways.length}`);
  colorways.forEach((c, i) => {
    const f = fwColorways[i];
    if (!f) return;
    const same = c.name === f.name && c.body.replace('#', '') === f.body && c.hi.replace('#', '') === f.hi &&
                 c.pl.replace('#', '') === f.pl && c.pr.replace('#', '') === f.pr && c.style === f.style && c.w === f.w;
    expect(same, `${label}: palette #${i} ${c.name} ${c.body}/${c.hi}/${c.pl}/${c.pr} ${c.style} w${c.w} != firmware ${f.name} #${f.body}/#${f.hi}/#${f.pl}/#${f.pr} ${f.style} w${f.w}`);
  });

  const pupils = [...src.matchAll(/\{\s*kind:\s*(\d),\s*poly:\s*(\d),\s*u:\s*([\d.]+),\s*v:\s*([\d.]+),\s*size:\s*([\d.]+),\s*asp:\s*([\d.]+)\s*\}/g)]
    .map((m) => [+m[1], +m[2], +m[3], +m[4], +m[5], +m[6]]);
  expect(pupils.length === 20, `${label}: found ${pupils.length} pupil shapes`);
  pupils.forEach((p, i) => expect(fwPupils[i] && p.every((v, j) => near(v, fwPupils[i][j])),
    `${label}: pupil shape ${i} [${p}] != firmware [${fwPupils[i]}]`));
  // the shine, finishes and outline shapes use the same numbers on both sides
  const pairs = [
    ['ppx - 0.26 * rx, l1y = ppy - 0.30 * ry, l1r = 0.14 * rx', 'ppx - 0.26f * rx, l1y = ppy - 0.30f * ry, l1r = 0.14f * rx'],
    ['ppx + 0.12 * rx, l2y = ppy + 0.16 * ry, l2r = 0.055 * rx', 'ppx + 0.12f * rx, l2y = ppy + 0.16f * ry, l2r = 0.055f * rx'],
    ['rx * 0.72, ry * 0.72', 'rx * 0.72f, ry * 0.72f'], ['rx * 0.42, ry * 0.42', 'rx * 0.42f, ry * 0.42f'],
    ['rx * 0.80, ry * 0.82', 'rx * 0.80f, ry * 0.82f'], ['ey - 0.10 * ry', 'ey - 0.10f * ry'],
    ['sy > ey + 0.12 * ry', 'sy > ey + 0.12f * ry'], ['(sy - ey + 900) / 9', '(sy - ey + 900.0f) / 9.0f'],
    ['(sy - ey) / ry * 1.6), bodyC, 0.25', '(sy - ey) / ry * 1.6f), bodyC, 0.25f'], ['now * 0.0009', 'nowMs * 0.0009f'],
    ['1 + 2.2 * Math.abs(Math.sin(twinkle + k * 1.7))', '1.0f + 2.2f * fabsf(sinf(nowMs * 0.003f + k * 1.7f))'],
    ['ppx - side * 0.45 * R, ppy - 0.30 * R, 0.80 * R', 'ppx - side * 0.45f * R, ppy - 0.30f * R, 0.80f * R'],
    ['prx * 0.5, pry * 0.5', 'prx * 0.5f, pry * 0.5f'], ['i % 2 ? 0.46 : 1.0', '(i % 2) ? 0.46f : 1.0f'],
    ['-0.35 + i * (2 * Math.PI - 0.80) / 19', '-0.35f + i * (2 * PI - 0.80f) / 19'],
    ['(eye.irY - 1) / 0.1, 0, 1) * 1.5', '(eye.irY - 1.0f) / 0.1f, 0.0f, 1.0f) * 1.5f'],
    ['const w = 0.36', 'const float w = 0.36f'], ['Math.cos(4 * t)) / 17 - 0.12', 'cosf(4 * t)) / 17 - 0.12f'],
    ['[-0.55, -0.35], [0.45, -0.55], [-0.35, 0.55], [0.60, 0.25], [0.05, -0.75]', '{-0.55f,-0.35f}, {0.45f,-0.55f}, {-0.35f,0.55f}, {0.60f,0.25f}, {0.05f,-0.75f}'],
  ];
  for (const [js, fw] of pairs) {
    expect(src.includes(js), `${label}: no longer contains "${js}"; update this check and the firmware together`);
    expect(ino.includes(fw), `firmware: no longer contains "${fw}", but ${label} still does`);
  }

  for (const key of ['IRIS_RX', 'IRIS_RY', 'EYE_TILT']) {
    const m = src.match(new RegExp(`${key}\\s*=\\s*([\\d.]+)`));
    expect(m && near(+m[1], fwGeom[key]), `${label}: ${key} ${m && m[1]} != firmware ${fwGeom[key]}`);
  }
  expect(src.includes(`CX - ${fwGeom.EYE_OFFSET}`) && src.includes(`CX + ${fwGeom.EYE_OFFSET}`),
    `${label}: eyes are not placed at CX ± ${fwGeom.EYE_OFFSET}`);
  expect(src.includes('clamp(eye.irX, 0.5, 1.02)'), `${label}: eye width cap differs from firmware (1.02)`);
}

const E = loadEyes('web/eyes.js');
compareSource('web/eyes.js', read('web/eyes.js'), E.COLORWAYS);
expect(E.SHAPE_WEIGHT.join() === fwShapeWeight.join(), `web/eyes.js: shape weights ${E.SHAPE_WEIGHT} != firmware ${fwShapeWeight}`);
expect(E.SHAPES.join() === fwShapeNames.join(), `web/eyes.js: shape names ${E.SHAPES} != firmware ${fwShapeNames}`);
const fwFaces = ino.match(/FACES\[NUM_SHAPES\]\[17\] = \{\n([\s\S]*?)\n\};/)[1].split('\n')
  .map((l) => l.match(/\{([^}]+)\}/)[1].split(',').map(parseFloat));
expect(fwFaces.length === 20 && E.FACES.length === 20, `faces: firmware ${fwFaces.length}, web ${E.FACES.length}, expected 20`);
fwFaces.forEach((f, i) => expect(E.FACES[i] && f.length === 17 && f.every((v, k) => near(v, E.FACES[i][k])), `face ${fwShapeNames[i]}: web [${E.FACES[i]}] != firmware [${f}]`));
const fwList = (name) => ino.match(new RegExp(name + '\\[NUM_EXTRAS\\]\\s*=\\s*\\{([^}]+)\\}'))[1].replace(/[" ]/g, '');
expect(E.EXTRAS.join() === fwList('EXTRA_NAMES'), 'web/eyes.js: extra names differ from firmware');
expect(E.EXTRA_WEIGHT.join() === fwList('EXTRA_WEIGHT') && E.EXTRA_WEIGHT.reduce((a, b) => a + b, 0) === 100, 'extra weights differ from firmware or do not add up to 100');
{ // drawExtra() must use the same numbers and colours in the same order on both sides
  const nums = (src, start) => {
    const at = src.indexOf(start), body = src.slice(src.indexOf('switch (extra)', at), src.indexOf('case 9:', at) + 200).split(/\n  \}?\n?\}/)[0].replace(/\/\/.*/g, '');
    return body.toLowerCase().replace(/rgb565\(0x([0-9a-f]{6})\)|'#([0-9a-f]{6})'/g, (m, a, b) => `<${(a || b).replace(/./g, (ch) => String.fromCharCode(ch.charCodeAt(0) + (ch <= '9' ? 55 : 0)))}>`)
      .match(/<\w+>|\d+(\.\d+)?/g).join(' ');
  };
  const a = nums(read('web/eyes.js'), 'function drawExtra('), b = nums(read('firmware/starboy_firmware/extras.ino'), 'void drawExtra(');
  expect(a.length > 300 && a === b, `drawExtra() numbers differ:\n    web ${a}\n    fw  ${b}`);
}
expect(E.FINISHES.join() === [...ino.match(/FINISH_NAMES\[7\] = \{([^}]+)\}/)[1].matchAll(/"([a-z]+)"/g)].map((m) => m[1]).join(), 'web/eyes.js: finish names differ from firmware FINISH_NAMES');

// the preview page uses the website's renderer instead of keeping its own copy
const preview = read('firmware/eye_preview.html');
expect(/<script src="\.\.\/web\/eyes\.js"><\/script>/.test(preview), 'firmware/eye_preview.html: no longer loads ../web/eyes.js');
expect(!/const COLORWAYS|function drawEye|function ellSpan/.test(preview),
  'firmware/eye_preview.html: has its own copy of the renderer again; use web/eyes.js');

// ─── sandbox mood logic uses the firmware thresholds ─────
const sandbox = read('web/sandbox.js');
const sbNum = (name) => { const m = sandbox.match(new RegExp(`${name}\\s*=\\s*([\\d.]+)`)); return m && +m[1]; };
expect(sbNum('COLD_C') === fwTune[1], `web/sandbox.js: COLD_C ${sbNum('COLD_C')} != firmware ${fwTune[1]}`);
expect(sbNum('LOUD_P2P') === fwTune[2], `web/sandbox.js: LOUD_P2P ${sbNum('LOUD_P2P')} != firmware ${fwTune[2]}`);
expect(sbNum('SHAKE_MS') === fwShakeMs, `web/sandbox.js: SHAKE_MS ${sbNum('SHAKE_MS')} != firmware ${fwShakeMs}`);

// ─── mood.js transition timings match updateState() ─────
const { TIMING, OFFSETS } = require(path.join(root, 'web/mood.js'));
const fwAge = (to) => { const m = ino.match(new RegExp(`age > (\\d+)\\)[^;\\n]*setState\\(${to}\\)`)); return m && +m[1]; };
const fwAgeIf = (cond, to) => { const m = ino.match(new RegExp(`${cond} && age > (\\d+)\\) setState\\(${to}\\)`)); return m && +m[1]; };
const timingPairs = [
  ['dizzyToSpin', fwAge('S_DIZZY_SEVERE')],
  ['spinCalm', fwAgeIf('!shaking', 'S_RECOVERING')],
  ['angryCalm', fwAge('isCold \\? S_CHILL : S_IDLE')],
  ['startled', fwAge('isLoud \\? S_ANXIOUS : S_IDLE')],
  ['anxiousCalm', fwAgeIf('!isLoud', 'S_IDLE')],
  ['anxiousToOverwhelmed', fwAgeIf('isLoud', 'S_OVERWHELMED')],
  ['dreamLength', fwAge('S_SLEEP')],
];
const recover = ino.match(/case S_RECOVERING:\s*if \(age > (\d+)\)/);
timingPairs.push(['recoverToAngry', recover && +recover[1]]);
const shiver = ino.match(/age > (\d+) && ambientTemp < COLD_C - (\d+)\) setState\(S_SHIVER\)/);
const freeze = ino.match(/age > (\d+) && ambientTemp < COLD_C - (\d+)\) setState\(S_FREEZE\)/);
const thaw = ino.match(/ambientTemp >= COLD_C \+ (\d+)\) setState\(S_IDLE\)/);
const overwhelmed = ino.match(/case S_OVERWHELMED:\s*if \(!isLoud && age > (\d+)\)/);
timingPairs.push(['chillToShiver', shiver && +shiver[1]], ['shiverToFreeze', freeze && +freeze[1]],
                 ['overwhelmedCalm', overwhelmed && +overwhelmed[1]]);
for (const [key, fw] of timingPairs) {
  expect(fw !== null && TIMING[key] === fw, `web/mood.js: TIMING.${key} ${TIMING[key]} != firmware ${fw}`);
}
expect(shiver && OFFSETS.shiver === +shiver[2], `web/mood.js: shiver offset ${OFFSETS.shiver} != firmware ${shiver && shiver[2]}`);
expect(freeze && OFFSETS.freeze === +freeze[2], `web/mood.js: freeze offset ${OFFSETS.freeze} != firmware ${freeze && freeze[2]}`);
expect(thaw && OFFSETS.thaw === +thaw[1], `web/mood.js: thaw offset ${OFFSETS.thaw} != firmware ${thaw && thaw[1]}`);
expect(/soundPeak > LOUD_P2P \* 0\.5f/.test(ino) && /noise > cfg\.loudP2P \* 0\.5/.test(read('web/mood.js')),
  'web/mood.js: wake-from-sleep noise level no longer matches the firmware (half the loud level)');

// ─── seed.js rolls eyes exactly like initEyeDesign() ────
const seedSrc = read('web/seed.js');
const { LCG_MUL, LCG_ADD } = require(path.join(root, 'web/seed.js'));
const lcg = ino.match(/void initEyeDesign\(\)[\s\S]*?s = s \* (\d+)u \+ (\d+)u;\s*return \(uint16_t\)\(\(s >> (\d+)\) % n\);/);
expect(lcg && +lcg[1] === LCG_MUL && +lcg[2] === LCG_ADD, `web/seed.js: LCG ${LCG_MUL}/${LCG_ADD} != firmware ${lcg && lcg[1]}/${lcg && lcg[2]}`);
expect(lcg && seedSrc.includes(`(s >>> ${lcg[3]}) % n`), `web/seed.js: shift/modulo order differs from firmware >> ${lcg && lcg[3]} then % n`);
const initBody = (ino.match(/void initEyeDesign\(\)\s*\{([\s\S]*?)\n\}/) || [])[1] || '';
const rollOrder = [...initBody.matchAll(/pick = rnd\((\w+)\)/g)].map((m) => m[1]);
expect(rollOrder.join() === 'total,100,100', `firmware: eye roll order is [${rollOrder}], seed.js assumes colorway (total), shape (100), extra (100)`);
expect(/if \(eyeSeed == 0\)/.test(initBody), 'firmware: seed 0 is no longer treated as unset; update parseHex in web/seed.js');

// both must skip the shake interrupt while already in the dizzy chain
expect(/shaking && curState != S_DIZZY_MILD && curState != S_DIZZY_SEVERE/.test(ino),
  'firmware: shake interrupt no longer skips S_DIZZY_MILD / S_DIZZY_SEVERE');
expect(/\['dizzy', 'spin', 'recovering', 'angry'\]\.includes\(m\.state\)/.test(read('web/mood.js')),
  "web/mood.js: shake interrupt no longer skips 'dizzy' and 'spin'");

// ─── tilt: same thresholds, and it must not count as attention ─
const { TILT } = require(path.join(root, 'web/mood.js'));
const fwDef = (name) => { const m = ino.match(new RegExp(`#define\\s+${name}\\s+([\\d.]+)`)); return m && +m[1]; };
expect(fwDef('TILT_ON_DEG') === TILT.onDeg, `web/mood.js: TILT.onDeg ${TILT.onDeg} != firmware ${fwDef('TILT_ON_DEG')}`);
expect(fwDef('TILT_OFF_DEG') === TILT.offDeg, `web/mood.js: TILT.offDeg ${TILT.offDeg} != firmware ${fwDef('TILT_OFF_DEG')}`);
expect(fwDef('TILT_REST_TAU_MS') === TILT.restTauMs, `web/mood.js: TILT.restTauMs ${TILT.restTauMs} != firmware ${fwDef('TILT_REST_TAU_MS')}`);
const tiltCase = (ino.match(/case S_TILT:[\s\S]*?break;/) || [''])[0];
expect(tiltCase.includes('TILT_OFF_DEG') && !/lastInteract\s*=/.test(tiltCase.replace(/\/\/.*$/gm, '')),
  'firmware: S_TILT refreshes lastInteract again, so a star left at an angle would never sleep');
expect(!/atan2f\(accelY, accelZ\)/.test(ino), 'firmware: tilt is measured against lying flat again, so a hanging keychain reads as tilted');

// ─── rare effects don't repeat back to back ──────────────
expect(/uint8_t pick = random\(lastPick < 20 \? 19 : 20\);\s*if \(lastPick < 20 && pick >= lastPick\) pick\+\+;/.test(ino),
  'firmware: checkRare() can pick the same rare effect twice in a row again');

// ─── cold hysteresis ─────────────────────────────────────
expect(fwDef('COLD_HYST_C') === OFFSETS.warm, `web/mood.js: OFFSETS.warm ${OFFSETS.warm} != firmware COLD_HYST_C ${fwDef('COLD_HYST_C')}`);
expect((ino.match(/ambientTemp >= COLD_C \+ COLD_HYST_C\) setState\(S_IDLE\)/g) || []).length === 2,
  'firmware: chill and shiver must both exit with COLD_HYST_C, or the mood flickers at 10°C');
expect(/ambientTemp = t \+ tune\.tempOffsetC;/.test(ino), 'firmware: temperature readings no longer apply tune.tempOffsetC');

// ─── frame-rate independence (sleep runs at 8fps, awake at 30) ─
expect(/powf\(0\.85f, frameScale\)/.test(ino), 'firmware: shake smoothing is per-frame again, so shakes register slower while asleep');
expect(/powf\(0\.93f, frameScale\)/.test(ino), 'firmware: sound decay is per-frame again, so noise lingers 4x longer while asleep');
expect(/dozeLevel \+ 0\.002f \* frameScale/.test(ino), 'firmware: doze level ramps per-frame again, so dozing slows at 15fps');
expect(/while \(millis\(\) - now < frameMs\)\s*\{\s*if \(HAS_MIC\) listenMic\(\);/.test(ino),
  'firmware: the frame wait no longer listens to the mic, so a sleeping star can miss claps');
expect(!/shakeE \* 0\.85f|soundPeak \* 0\.93f\)/.test(ino), 'firmware: an old per-frame smoothing line is back');

// ─── the console reference page matches the real console ─
const consoleIno = read('firmware/starboy_firmware/serial_console.ino');
const consolePage = read('web/console.html');
const fwNames = (table) => [...((consoleIno.match(new RegExp(`const NamedState ${table}\\[\\] = \\{([\\s\\S]*?)\\};`)) || [])[1] || '')
  .matchAll(/\{ "([a-z]+)", S_\w+ \}/g)].map((m) => m[1]);
const pageNames = (name) => [...((consolePage.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`)) || [])[1] || '')
  .matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
expect(fwNames('MOODS').length > 0 && fwNames('MOODS').join() === pageNames('MOODS').join(),
  `web/console.html: mood list [${pageNames('MOODS')}] != console [${fwNames('MOODS')}]`);
expect(fwNames('RARES').length > 0 && fwNames('RARES').join() === pageNames('RARES').join(),
  `web/console.html: rare effect list [${pageNames('RARES')}] != console [${fwNames('RARES')}]`);
const pageDefault = (key) => { const m = consolePage.match(new RegExp(`<code>set ${key} (-?[\\d.]+)</code>`)); return m && +m[1]; };
const defaultPairs = [['shake', fwTune[0]], ['cold', fwTune[1]], ['loud', fwTune[2]], ['doze', fwTune[3] / 1000],
                      ['sleep', fwTune[4] / 1000], ['rare', fwTune[5] / 1000], ['tempoffset', fwTune[6]]];
for (const [key, fw] of defaultPairs) {
  expect(pageDefault(key) === fw, `web/console.html: shows "set ${key} ${pageDefault(key)}" but the firmware default is ${fw}`);
}
for (const cmd of ['status', 'hw', 'demo', 'reroll', 'seed', 'save', 'defaults', 'debug', 'fake', 'mood', 'fx', 'set']) {
  expect(new RegExp(`cmd == "${cmd}"`).test(consoleIno), `console command '${cmd}' is documented on web/console.html but no longer exists`);
}

// ─── colorway names used by name in page scripts exist ───
const names = new Set(fwColorways.map((c) => c.name));
for (const rel of ['web/app.js', 'devlog/cards.html']) {
  const src = read(rel);
  // single lookups: c.name === 'x', byName('x'), cell(size, 'x', ...), rare rows ['label', 'x', shape, ...]
  const used = [...src.matchAll(/c\.name === '([a-z]+)'|byName\('([a-z]+)'\)|cell\(\d+,\s*'([a-z]+)'|\['[a-z ]+',\s*'([a-z]+)',\s*\d,/g)]
    .map((m) => m[1] || m[2] || m[3] || m[4]);
  // whole lists of names handed to .forEach((name, ...) =>
  const lists = [...src.matchAll(/\[([^\[\]]*)\]\s*\.forEach\(\(name\b/g)]
    .flatMap((m) => [...m[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1]));
  for (const n of [...used, ...lists]) {
    expect(names.has(n), `${rel}: uses colorway '${n}', which doesn't exist`);
  }
}

// ─── rarity math sanity ──────────────────────────────────
const total = fwColorways.reduce((a, c) => a + c.w, 0);
const rarest = Math.min(...fwColorways.map((c) => c.w)) / total * Math.min(...fwShapeWeight) / 100 * Math.min(...E.EXTRA_WEIGHT) / 100;
expect(Math.abs(1 / rarest - 413333) < 1, `rarest look is 1 in ${Math.round(1 / rarest)}, but the site says 1 in 413,000`);
expect(E.rarity(0).toFixed(1) === (100 * fwColorways[0].w / total).toFixed(1), 'web rarity() disagrees with firmware weights');

if (failures.length) {
  console.error(`✗ ${failures.length} of ${checks} parity checks failed:`);
  failures.forEach((f) => console.error('  - ' + f));
  process.exit(1);
}
console.log(`✓ all ${checks} parity checks passed (firmware, web/eyes.js, eye_preview.html, sandbox.js)`);

// Extras: what he wears on top of his eyes (lashes, brows, specs, horns...).
// Rolled from the seed like the palette and the face. drawExtra() uses the same
// numbers in the same order as drawExtra() in web/eyes.js; tools/check_parity.js
// compares them.

// An ellipse outline: outer radii rx, ry, drawn t thick inwards
static void ringEllipse(float cx, float cy, float rx, float ry, float t, uint16_t c) {
  int y0 = max(0, (int)ceilf(cy - ry)), y1 = min(H - 1, (int)floorf(cy + ry));
  for (int y = y0; y <= y1; y++) {
    float d = (y - cy) / ry, di = (y - cy) / (ry - t);
    float xo = rx * sqrtf(max(0.0f, 1.0f - d * d));
    int   a = (int)lroundf(cx - xo), b = (int)lroundf(cx + xo);
    if (fabsf(di) >= 1.0f) { spr.drawFastHLine(a, y, b - a, c); continue; }
    float xi = (rx - t) * sqrtf(1.0f - di * di);
    int   ia = (int)lroundf(cx - xi), ib = (int)lroundf(cx + xi);
    spr.drawFastHLine(a, y, ia - a, c);
    spr.drawFastHLine(ib, y, b - ib, c);
  }
}

// Screen y of the top of the visible eye at x, lids and blink included
static float edgeTop(int k, float x) {
  const EyeGeo &e = geo[k];
  float q = constrain((x - e.ex) / e.rx, -1.0f, 1.0f);
  float y = max(e.ey - e.ry * sqrtf(1.0f - q * q), e.lidT + e.lidTm * (x - e.ex));
  y = e.pivot + (y - e.pivot) * e.open;
  return e.cutDepth > 0.3f ? max(y, e.cutA + e.cutSlope * x) : y;
}

// k: 0 = left eye, 1 = right
void drawExtra(uint8_t extra, int k) {
  const EyeGeo &e = geo[k];
  const bool  L = k == 0;
  const float side = L ? 1 : -1;
  switch (extra) {
    case 1:   // lashes: three on the outer half of the top lid
      for (int i = 0; i < 3; i++) {
        const float x = e.ex - side * (0.36f + 0.25f * i) * e.rx, y = edgeTop(k, x) + 1;
        fillThickLine(x, y, x - side * (5 + 4 * i), y - (14 - 3 * i), 5, e.acc);
      }
      break;
    case 2:   // blush
      sprFillEllipse(e.ex - side * 24, e.ey + 67, 13, 7, rgb565(0xFF6F9C));
      break;
    case 3: { // brows: ride on the top lid
      const float xi = e.ex + side * 0.60f * e.rx, xm = e.ex - side * 0.05f * e.rx, xo = e.ex - side * 0.70f * e.rx;
      const float yi = edgeTop(k, xi) - 12, ym = edgeTop(k, xm) - 12, yo = edgeTop(k, xo) - 12;
      fillThickLine(xi, yi, xm, ym, 7, e.acc);
      fillThickLine(xm, ym, xo, yo, 7, e.acc);
      break;
    }
    case 4:   // freckles
      spr.fillCircle(e.ex - side * 34, e.ey + 58, 3, rgb565(0xD9935F));
      spr.fillCircle(e.ex - side * 22, e.ey + 68, 3, rgb565(0xD9935F));
      spr.fillCircle(e.ex - side * 9, e.ey + 63, 3, rgb565(0xD9935F));
      break;
    case 5:   // specs: a round frame and a stub of the arm
      ringEllipse(e.ex, e.ey, 48, 57, 3, rgb565(0x000000));
      ringEllipse(e.ex, e.ey, 52, 61, 5, rgb565(0xFFFFFF));
      fillThickLine(e.ex - side * 51, e.ey - 8, e.ex - side * 64, e.ey - 12, 5, rgb565(0xFFFFFF));
      break;
    case 6:   // scar, over the left eye only
      if (!L) break;
      fillThickLine(e.ex - 16, e.ey - 64, e.ex + 6, e.ey + 62, 9, rgb565(0x000000));
      fillThickLine(e.ex - 16, e.ey - 64, e.ex + 6, e.ey + 62, 5, rgb565(0xFF9D9D));
      for (int i = 0; i < 3; i++) {
        const float x = e.ex - 12 + 7 * i, y = e.ey - 40 + 40 * i;
        fillThickLine(x - 8, y + 2, x + 8, y - 2, 5, rgb565(0xFF9D9D));
      }
      break;
    case 7:   // horns
      spr.fillTriangle(e.ex + side * 2, e.ey - 61, e.ex - side * 28, e.ey - 50, e.ex - side * 20, e.ey - 88, rgb565(0xFF3030));
      break;
    case 8:   // monocle on the right eye, with a chain
      if (L) break;
      ringEllipse(e.ex, e.ey, 48, 57, 3, rgb565(0x000000));
      ringEllipse(e.ex, e.ey, 52, 61, 5, rgb565(0xFFC83D));
      for (int i = 0; i < 5; i++) spr.fillCircle(e.ex + 38 - 6 * i, e.ey + 54 + 8 * i, 2, rgb565(0xFFC83D));
      break;
    case 9:   // halo, once for the pair, bobbing
      if (L) ringEllipse(e.ex + 52, e.ey - 87 + 2 * sinf(millis() * 0.002f), 40, 11, 5, rgb565(0xFFD84A));
      break;
  }
}

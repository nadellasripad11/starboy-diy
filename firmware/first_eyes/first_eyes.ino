// first eyes: two eyes that look around, blink, and jump at loud noises.
// xiao esp32c3 + round gc9a01 screen. the mic is optional.
#include <TFT_eSPI.h>

const int  BL_PIN  = 4;       // D2, the screen's backlight
const int  MIC_PIN = 3;       // D1, the mic's output
const bool HAS_MIC = false;   // set to true once a mic is wired up
const int  LOUD    = 600;     // lower = jumps more easily

TFT_eSPI    tft;
TFT_eSprite spr(&tft);        // draw here first, then push: no flicker

float gazeX = 0, gazeY = 0, goalX = 0, goalY = 0;
uint32_t nextLook = 0, nextBlink = 2000, scaredUntil = 0;

int loudness() {              // how far the mic swings in a short burst
  int lo = 4095, hi = 0;
  for (int i = 0; i < 64; i++) {
    int v = analogRead(MIC_PIN);
    lo = min(lo, v);
    hi = max(hi, v);
  }
  return hi - lo;
}

void drawEye(int x, float open, bool scared) {
  int ry = max(3, (int)(56 * open));
  spr.fillEllipse(x, 120, 48, ry, tft.color565(62, 242, 181));
  if (open < 0.3) return;     // nearly shut: no pupil
  int px = x + gazeX, py = 120 + gazeY, r = scared ? 10 : 22;
  spr.fillCircle(px, py, r, tft.color565(5, 38, 27));
  spr.fillCircle(px + r / 3, py - r / 3, r / 4, TFT_WHITE);   // the shine
}

void setup() {
  pinMode(BL_PIN, OUTPUT);
  digitalWrite(BL_PIN, HIGH);
  tft.init();
  spr.setColorDepth(16);
  spr.createSprite(240, 240);
}

void loop() {
  uint32_t now = millis();

  if (HAS_MIC && loudness() > LOUD) scaredUntil = now + 1500;
  bool scared = now < scaredUntil;

  if (now > nextLook) {       // pick somewhere new to look
    goalX = random(-16, 17);
    goalY = random(-12, 13);
    nextLook = now + (scared ? 150 : random(900, 3000));
  }
  gazeX += (goalX - gazeX) * 0.25;   // glide there instead of jumping
  gazeY += (goalY - gazeY) * 0.25;

  if (now > nextBlink + 200) nextBlink = now + random(2000, 6000);
  float open = 1;
  if (now > nextBlink && !scared) open = fabs(1 - (now - nextBlink) / 100.0);

  spr.fillSprite(TFT_BLACK);
  drawEye(68, open, scared);
  drawEye(172, open, scared);
  spr.pushSprite(0, 0);
  delay(16);
}

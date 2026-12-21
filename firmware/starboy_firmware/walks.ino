// ============================================================
// Walks: the pocket step counter
// ============================================================
// steps.h does the counting. This file feeds it the accelerometer, keeps the
// counts in flash, and draws the step count on screen. The moods that go with
// a walk (S_WALK, S_WALK_TIRED, S_WALK_DONE, S_STEP_PARTY) live in
// updateState() with the others.
//
// There's no clock on the star, so a "day" is everything until he's gone
// 6 hours without a step. The next walk after that starts from 0.
// ============================================================

static uint32_t savedTotal = 0;

void loadSteps() {
  prefs.begin("steps", true);
  steps.total = prefs.getUInt("total", 0);
  steps.today = prefs.getUInt("today", 0);
  prefs.end();
  savedTotal = steps.total;
}

// Flash wears out after ~100k writes per spot, so only save at the end of a
// walk and every 250 steps during a long one.
void saveSteps() {
  if (steps.total == savedTotal) return;
  prefs.begin("steps", false);
  prefs.putUInt("total", steps.total);
  prefs.putUInt("today", steps.today);
  prefs.end();
  savedTotal = steps.total;
}

void resetSteps() {
  steps.resetAll();
  savedTotal = 1;   // force the write
  saveSteps();
}

bool walkingNow() {
  return steps.walking(millis()) && steps.walk >= StepCounter::STREAK_NEEDED;
}

// 1 right after a footstep, fading to 0 over ~0.2 s. Makes his eyes bob.
float stepBob(uint32_t now) {
  if (!steps.lastStepMs) return 0;
  return expf(-(float)(now - steps.lastStepMs) / 180.0f);
}

// Samples the accelerometer about 50 times a second. Called once a frame
// and again while each frame waits, so it keeps up at 30 fps and asleep.
void stepTick() {
  uint32_t now = millis();
  static uint32_t lastTick = 0;
  if (now - lastTick < 18) return;
  lastTick = now;

  float x, y, z;
  if (simWalk) {
    // a made-up stride at 110 steps a minute, the same shape the tests use
    float ph = fmodf(now * (110.0f / 60000.0f), 1.0f);
    float b = 5.0f * (expf(-powf((ph - 0.25f) / 0.07f, 2)) - 0.45f * expf(-powf((ph - 0.6f) / 0.15f, 2)));
    x = 0.0f; y = 0.0f; z = 9.81f + b;
  } else if (!imuOK || !imu.readAccel(x, y, z)) {
    return;
  }

  if (steps.lastStepMs && now - steps.lastStepMs > NEW_DAY_MS) steps.newDay();
  uint32_t before = steps.today;
  if (!steps.feed(now, x, y, z, shakeE > SHAKE_ON_G * 0.6f)) return;

  if (steps.today / STEP_MILESTONE > before / STEP_MILESTONE) {
    stepParty = true;
    stepPartyAt = steps.today / STEP_MILESTONE * STEP_MILESTONE;
  }
  if (steps.total - savedTotal >= 250) saveSteps();
}

// "1,234" — the display font has no thousands separator of its own
static void formatSteps(uint32_t n, char *out, size_t len) {
  if (n >= 1000000) snprintf(out, len, "%lu,%03lu,%03lu", (unsigned long)(n / 1000000), (unsigned long)(n / 1000 % 1000), (unsigned long)(n % 1000));
  else if (n >= 1000) snprintf(out, len, "%lu,%03lu", (unsigned long)(n / 1000), (unsigned long)(n % 1000));
  else snprintf(out, len, "%lu", (unsigned long)n);
}

// Under the eyes: the walk's steps when it ends, or the milestone he just hit.
void drawStepText() {
  if (curState != S_WALK_DONE && curState != S_STEP_PARTY) return;
  uint32_t age = millis() - stateMs;
  if (age < 350) return;   // let the face land first
  char num[16];
  formatSteps(curState == S_STEP_PARTY ? stepPartyAt : steps.walk, num, sizeof num);
  uint16_t c = (curState == S_STEP_PARTY) ? 0xFE60 : d_irisC;   // gold for milestones
  spr.setTextDatum(MC_DATUM);
  spr.setTextColor(c);
  spr.setTextSize(2);
  spr.drawString(num, CX, 197, 2);
  spr.setTextSize(1);
  spr.drawString(curState == S_STEP_PARTY ? "steps today!" : "steps", CX, 224, 2);
}

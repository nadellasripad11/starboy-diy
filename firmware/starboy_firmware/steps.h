// Pocket step counter. Plain C++ with no Arduino calls, so the same file runs
// on the star and in tools/test_steps.cpp on a computer.
//
// Feed it accelerometer readings (m/s², any orientation) with their time in
// ms. It works on the length of the acceleration vector, so it doesn't care
// how the keychain hangs or which way it swings.
//
//   1. a slow average of that length tracks gravity (~9.8)
//   2. what's left over is the bounce of each footstep
//   3. a step is a bounce that rises above +STEP_HI after dipping below
//      STEP_LO, at least STEP_MIN_MS after the last one
//   4. steps only count once STREAK_NEEDED of them arrive in a steady rhythm.
//      A bump, a fidget or a shake is too short or too uneven to get there,
//      so random jiggles never add up to fake steps.
#pragma once
#include <math.h>
#include <stdint.h>

class StepCounter {
public:
  static constexpr float    STEP_HI       = 1.2f;    // m/s² above the gravity average
  static constexpr float    STEP_LO       = -0.4f;   // must dip below this before the next step
  static constexpr uint32_t STEP_MIN_MS   = 270;     // ~3.7 steps/s: faster than a sprint
  static constexpr uint32_t STEP_MAX_MS   = 2000;    // slower than this breaks the rhythm
  static constexpr uint8_t  STREAK_NEEDED = 6;       // steady steps before any of them count
  static constexpr float    RHYTHM_JITTER = 0.45f;   // each gap within ±45% of the running average
  static constexpr uint32_t WALK_END_MS   = 3000;    // no steps for this long ends the walk

  uint32_t total = 0;      // every step ever (saved to flash by the firmware)
  uint32_t today = 0;      // steps since the "day" started (see newDay())
  uint32_t walk = 0;       // steps in the current walk
  uint32_t lastStepMs = 0; // time of the last counted step
  float    cadence = 0;    // steps per minute during the current walk

  // Call this every 15-40 ms. `shaking` should be true while the star is
  // being shaken on purpose, so a long shake can never be read as walking.
  // Returns how many steps were added by this sample (0, 1 or STREAK_NEEDED).
  uint32_t feed(uint32_t nowMs, float ax, float ay, float az, bool shaking = false) {
    float mag = sqrtf(ax * ax + ay * ay + az * az);
    float dt = lastMs ? (float)(nowMs - lastMs) : 20.0f;
    lastMs = nowMs;
    if (dt <= 0) dt = 1;
    if (dt > 200) dt = 200;   // a long gap (sprite push, sleep) shouldn't wreck the filters

    if (!started) { grav = mag; started = true; }
    grav += (mag - grav) * (1.0f - expf(-dt / 1000.0f));   // ~1 s: tracks gravity, not steps
    float bounce = mag - grav;
    sm += (bounce - sm) * (1.0f - expf(-dt / 45.0f));      // takes the edge off sensor noise

    uint32_t added = 0;
    if (shaking) { streak = 0; armed = false; return 0; }
    if (sm < STEP_LO) armed = true;
    if (armed && sm > STEP_HI && nowMs - lastCandMs >= STEP_MIN_MS) {
      armed = false;
      uint32_t gap = lastCandMs ? nowMs - lastCandMs : 0;
      lastCandMs = nowMs;
      bool steady = gap > 0 && gap <= STEP_MAX_MS &&
                    (streak < 2 || fabsf((float)gap - avgGap) <= avgGap * RHYTHM_JITTER);
      if (!steady) {
        streak = 1;
        avgGap = 0;
      } else {
        avgGap = streak < 2 ? (float)gap : avgGap * 0.75f + gap * 0.25f;
        if (streak < 255) streak++;
        if (streak == STREAK_NEEDED) added = STREAK_NEEDED;   // the warm-up steps were real after all
        else if (streak > STREAK_NEEDED) added = 1;
      }
      if (added) {
        if (!walking(nowMs)) walk = 0;
        total += added; today += added; walk += added;
        lastStepMs = nowMs;
        cadence = avgGap > 0 ? 60000.0f / avgGap : 0;
      }
    }
    return added;
  }

  bool walking(uint32_t nowMs) const { return lastStepMs && nowMs - lastStepMs < WALK_END_MS; }
  void newDay() { today = 0; }
  void resetAll() { total = today = walk = 0; lastStepMs = 0; cadence = 0; }

private:
  bool     started = false, armed = false;
  float    grav = 9.81f, sm = 0, avgGap = 0;
  uint32_t lastMs = 0, lastCandMs = 0;
  uint8_t  streak = 0;
};

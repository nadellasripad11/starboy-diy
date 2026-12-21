// Feeds made-up accelerometer signals through firmware/starboy_firmware/steps.h
// and checks the counts. Built and run by tools/test_steps.js.
#include "../firmware/starboy_firmware/steps.h"
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <functional>

static int failures = 0;
static uint32_t rng = 12345;
static float noise(float amp) {   // repeatable noise, -amp..amp
  rng = rng * 1664525u + 1013904223u;
  return amp * (((rng >> 8) & 0xffff) / 32767.5f - 1.0f);
}

// Runs `seconds` of signal sampled every `stepMs` (± jitter) and returns the count.
static uint32_t run(float seconds, uint32_t stepMs, uint32_t jitterMs,
                    std::function<void(float t, float &x, float &y, float &z, bool &shaking)> sig) {
  StepCounter sc;
  uint32_t now = 1000;
  while ((now - 1000) / 1000.0f < seconds) {
    float x, y, z; bool shaking = false;
    sig((now - 1000) / 1000.0f, x, y, z, shaking);
    sc.feed(now, x, y, z, shaking);
    now += stepMs + (jitterMs ? (uint32_t)(fabsf(noise(1.0f)) * jitterMs) : 0);
  }
  return sc.total;
}

static void expectNear(const char *name, uint32_t got, float want, float tol) {
  bool ok = fabsf(got - want) <= tol;
  printf("%s %-46s %5u steps (want %.0f ± %.0f)\n", ok ? "  ok " : "  BAD", name, got, want, tol);
  if (!ok) failures++;
}

// A footstep: a sharp bounce up and a softer dip, once per stride, on top of
// gravity, with the keychain hanging at an angle.
static auto walking(float hz, float amp) {
  return [hz, amp](float t, float &x, float &y, float &z, bool &) {
    float ph = fmodf(t * hz, 1.0f);
    float b = amp * (expf(-powf((ph - 0.25f) / 0.07f, 2)) - 0.45f * expf(-powf((ph - 0.6f) / 0.15f, 2)));
    float g = 9.81f + b;
    x = g * 0.34f + noise(0.35f); y = g * 0.12f + noise(0.35f); z = g * 0.93f + noise(0.35f);
  };
}

int main() {
  // walking: 60 s at 1.8 steps/s = 108 steps
  expectNear("walk 60s @ 108/min, 50 Hz", run(60, 20, 0, walking(1.8f, 5.0f)), 108, 4);
  expectNear("walk 60s @ 108/min, 25-35 Hz jittery", run(60, 28, 12, walking(1.8f, 5.0f)), 108, 6);
  expectNear("slow stroll 60s @ 60/min", run(60, 20, 0, walking(1.0f, 3.5f)), 60, 4);
  expectNear("jog 30s @ 165/min", run(30, 20, 0, walking(2.75f, 9.0f)), 82, 5);
  expectNear("gentle walk, small bounce (2.6 m/s²)", run(60, 20, 0, walking(1.7f, 2.6f)), 102, 6);

  // things that must not count
  expectNear("sitting still on a desk", run(120, 20, 0, [](float, float &x, float &y, float &z, bool &) {
    x = noise(0.3f); y = noise(0.3f); z = 9.81f + noise(0.3f); }), 0, 0);
  expectNear("riding in a car (rumble)", run(120, 20, 0, [](float t, float &x, float &y, float &z, bool &) {
    x = 0.8f * sinf(t * 47) + noise(0.6f); y = noise(0.6f); z = 9.81f + 0.9f * sinf(t * 31) + noise(0.8f); }), 0, 0);
  expectNear("five random bumps", run(60, 20, 0, [](float t, float &x, float &y, float &z, bool &) {
    float b = 0; for (float at : {5.0f, 13.0f, 14.1f, 30.0f, 47.0f}) b += 7 * expf(-powf((t - at) / 0.05f, 2));
    x = noise(0.3f); y = noise(0.3f); z = 9.81f + b + noise(0.3f); }), 0, 0);
  expectNear("hard shake, flagged as shaking", run(20, 20, 0, [](float t, float &x, float &y, float &z, bool &s) {
    s = true; x = 14 * sinf(t * 2 * 3.14159f * 4.5f); y = noise(2); z = 9.81f + noise(2); }), 0, 0);
  expectNear("fidgeting: uneven taps", run(60, 20, 0, [](float t, float &x, float &y, float &z, bool &) {
    static const float taps[] = {2.0f, 2.3f, 3.4f, 3.6f, 5.9f, 6.1f, 6.9f, 9.5f, 9.7f, 10.6f, 12.9f, 13.0f};
    float b = 0; for (float at : taps) b += 5 * expf(-powf((t - at) / 0.04f, 2));
    x = noise(0.3f); y = noise(0.3f); z = 9.81f + b + noise(0.3f); }), 0, 0);

  // walk, stop, walk again: the walk counter restarts, the total keeps going
  {
    StepCounter sc;
    auto w = walking(1.8f, 5.0f);
    uint32_t now = 1000, walk1 = 0;
    for (; now < 31000; now += 20) { float x, y, z; bool s = false; w(now / 1000.0f, x, y, z, s); sc.feed(now, x, y, z); }
    walk1 = sc.walk;
    for (; now < 41000; now += 20) sc.feed(now, 0, 0, 9.81f + noise(0.3f));
    bool stopped = !sc.walking(now);
    for (; now < 71000; now += 20) { float x, y, z; bool s = false; w(now / 1000.0f, x, y, z, s); sc.feed(now, x, y, z); }
    bool ok = stopped && fabsf((float)walk1 - 54) <= 4 && fabsf((float)sc.walk - 54) <= 4 && fabsf((float)sc.total - 108) <= 6;
    printf("%s walk, stop 10s, walk: walk1 %u, walk2 %u, total %u, stopped %d\n", ok ? "  ok " : "  BAD", walk1, sc.walk, sc.total, stopped);
    if (!ok) failures++;
    bool cad = fabsf(sc.cadence - 108) < 8;
    printf("%s cadence %.0f/min (want ~108)\n", cad ? "  ok " : "  BAD", sc.cadence);
    if (!cad) failures++;
  }

  if (failures) { printf("%d step counter checks failed\n", failures); return 1; }
  printf("all step counter checks passed\n");
  return 0;
}

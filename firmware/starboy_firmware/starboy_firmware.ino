// ============================================================
// STARBOY DIY — Complete Eye Firmware  v2.0
// ============================================================
// 500+ animations | 100 colorways × 4 eye shapes
// Unofficial fan build, inspired by Creature's starboy (lilguy.net). Not affiliated.
// Behaviors: idle · blink · curious · happy · bored · alert
//   suspicious · dizzy · angry · cold/shiver · loud/anxious
//   tilt-tracking · doze · sleep · 20 rare special effects
//
// Hardware:
//   Seeed XIAO ESP32C3 (built-in LiPo charger; EEMB 402535 320mAh on BAT pads)
//   GC9A01 1.28" Round TFT (240×240) — SPI: SCK D8, MOSI D10, CS D3, DC D6
//   Backlight — PWM on D2 (GPIO4)
//   QMI8658A IMU on the v2 carrier PCB — I2C 0x6B (SDA=D4/GPIO6, SCL=D5/GPIO7)
//   DS18B20 Temperature — OneWire (D7/GPIO20, 4.7kΩ to 3.3V)
//   MAX4467 Mic amp on the carrier PCB — Analog (D1/GPIO3)
//
// Libraries (Arduino Library Manager):
//   TFT_eSPI by Bodmer        ← ALSO copy User_Setup.h to library folder!
//   (IMU driver is qmi8658.h in this folder — no library needed)
//   DallasTemperature
//   OneWire
//
// Board settings: XIAO_ESP32C3 · USB CDC On Boot: Enabled
// ============================================================

#include <TFT_eSPI.h>
#include <Wire.h>
#include "qmi8658.h"
#include "steps.h"
#include <OneWire.h>
#include <DallasTemperature.h>
#include <Preferences.h>
#include <math.h>

// ─── Pins ────────────────────────────────────────────────
// TFT pins defined in User_Setup.h
// Pins are for the Seeed XIAO ESP32C3 (built-in LiPo charger). Inputs are
// kept off the strapping pins GPIO2/8/9; GPIO8 is only used as SPI clock,
// which is what the XIAO routes it for.
#define ONE_WIRE_BUS  20      // D7  — DS18B20 data
#define MIC_PIN       3       // D1  — ADC1_CH3, MAX4467 OUT
#define HAS_MIC       true    // set false to disable mic checks

// Display backlight on a PWM pin so sleep can actually dim it. Wire the
// module's BL pin HERE, not to 3.3V — tied to 3.3V it's full brightness
// forever, even with the eyes shut, and the battery lasts a few hours.
#define BL_PIN        4       // D2
#define BL_PWM_FREQ   5000
#define BL_PWM_BITS   8
#define BL_CH         0       // only used on ESP32 Arduino core 2.x
#define BL_AWAKE      255
#define BL_DOZE       70
#define BL_SLEEP      10
#define DEBUG_SENSORS 0       // 1 = print shake / temp / sound once a second for tuning

// ─── Display ─────────────────────────────────────────────
TFT_eSPI    tft;
TFT_eSprite spr(&tft);        // off-screen sprite — zero flicker
bool        sprOK = false;

#define W  240
#define H  240
#define CX 120
#define CY 120

// ─── Sensors ─────────────────────────────────────────────
QMI8658           imu;
bool              imuOK = false;
OneWire           oneWire(ONE_WIRE_BUS);
DallasTemperature ds18b20(&oneWire);
Preferences       prefs;

// ─── Eye design: 50 palettes × 20 faces × 10 extras = 10,000 looks ─
// All designed for starboy diy. A palette is a body colour, a second colour
// (`hi`), the two pupil colours and a finish that says how the body is
// painted with them. weight = how often it gets rolled (common 28, uncommon
// 17, rare 12, legendary 6). Keep in sync with web/eyes.js
// (tools/check_parity.js checks).
enum Finish : uint8_t { FIN_SOLID = 0, FIN_GLOW, FIN_RING, FIN_SPLIT, FIN_STRIPES, FIN_SPARKLE, FIN_HOLO };
const char *FINISH_NAMES[7] = { "solid", "glow", "ring", "split", "stripes", "sparkle", "holo" };
//   solid   flat body
//   glow    lit from inside: two lighter rings toward `hi`
//   ring    a `hi` rim around the body
//   split   body on top, `hi` along the bottom
//   stripes `hi` bands across the body
//   sparkle twinkling `hi` flecks
//   holo    a rainbow that slides down the eye
struct Colorway { const char *name; uint32_t body, hi, pupL, pupR; uint8_t style, weight; };
#define NUM_COLORWAYS 50
const Colorway COLORWAYS[NUM_COLORWAYS] = {
  { "mint",       0x3EF2B5, 0xB9FFE6, 0x05261B, 0x05261B, 1, 28 },  // glow, common
  { "comet",      0x7CC8FF, 0xDFF3FF, 0x081A36, 0x081A36, 1, 28 },  // glow, common
  { "ember",      0xFF7B2E, 0xFFC98A, 0x2B0C00, 0x2B0C00, 1, 28 },  // glow, common
  { "bubblegum",  0xFF86C3, 0xFFD6EC, 0x3B0A24, 0x3B0A24, 1, 28 },  // glow, common
  { "lime",       0xAEF03A, 0xEAFFB0, 0x1A2600, 0x1A2600, 1, 28 },  // glow, common
  { "marigold",   0xFFB627, 0xFFF0B8, 0x3A2400, 0x3A2400, 1, 28 },  // glow, common
  { "lilac",      0xB79CFF, 0xECE3FF, 0x1D0F45, 0x1D0F45, 1, 28 },  // glow, common
  { "seafoam",    0x59E0C8, 0x1B8F7F, 0x04201B, 0x04201B, 2, 28 },  // ring, common
  { "cherry",     0xFF4D5E, 0xFFB3BA, 0x2E0006, 0x2E0006, 1, 28 },  // glow, common
  { "denim",      0x4C7DFF, 0xA8C1FF, 0x060F33, 0x060F33, 2, 28 },  // ring, common
  { "peach",      0xFFAB8A, 0xFFE2D6, 0x3D1206, 0x3D1206, 0, 28 },  // solid, common
  { "snow",       0xF2F6FF, 0xF2F6FF, 0x1B2A4A, 0x1B2A4A, 0, 28 },  // solid, common
  { "jade",       0x22C97E, 0x8FF0C2, 0x02261A, 0x02261A, 1, 28 },  // glow, common
  { "cobalt",     0x2F6BFF, 0x7FD0FF, 0xFFFFFF, 0xFFFFFF, 1, 28 },  // glow, common
  { "tomato",     0xFF5A36, 0xFFD23F, 0x2A0800, 0x2A0800, 2, 28 },  // ring, common
  { "plum",       0x9B4DFF, 0xD9B8FF, 0x15003A, 0x15003A, 1, 28 },  // glow, common
  { "sunset",     0xFF6F61, 0xFFC65C, 0x2A0A1A, 0x2A0A1A, 3, 28 },  // split, common
  { "ocean",      0x1FB6FF, 0x0A5CFF, 0xE9FBFF, 0xE9FBFF, 3, 28 },  // split, common
  { "matcha",     0xA8D672, 0xE6F5C9, 0x2F3D12, 0x2F3D12, 0, 28 },  // solid, common
  { "rose",       0xFF8FAB, 0xFF4D79, 0x3A0016, 0x3A0016, 2, 28 },  // ring, common
  { "glacier",    0xBFF4FF, 0x5CC8FF, 0x06324A, 0x06324A, 2, 28 },  // ring, common
  { "amber",      0xFFB000, 0xFFE08A, 0x301B00, 0x301B00, 1, 28 },  // glow, common
  { "scanline",   0x39FF9F, 0x0C7A4A, 0x002612, 0x002612, 4, 17 },  // stripes, uncommon
  { "candy",      0xFF7AD9, 0xFFF1A8, 0x2A0030, 0x2A0030, 4, 17 },  // stripes, uncommon
  { "tiger",      0xFF9A1F, 0x2A1400, 0x2A1400, 0x2A1400, 4, 17 },  // stripes, uncommon
  { "twilight",   0x6A5CFF, 0xFF7AB6, 0xFFF3C4, 0xFFF3C4, 3, 17 },  // split, uncommon
  { "reef",       0x00D1C1, 0xFF8A5B, 0x00262A, 0x00262A, 3, 17 },  // split, uncommon
  { "berry",      0xE0218A, 0x6A0DAD, 0xFFD1EC, 0xFFD1EC, 2, 17 },  // ring, uncommon
  { "ufo",        0x8CFF3A, 0xF6FFD9, 0x2A0038, 0x2A0038, 1, 17 },  // glow, uncommon
  { "synth",      0xFF5FD2, 0x5FF2FF, 0x1D0033, 0x1D0033, 3, 17 },  // split, uncommon
  { "bumblebee",  0xFFD21F, 0x1B1400, 0x1B1400, 0x1B1400, 4, 17 },  // stripes, uncommon
  { "mantis",     0x6DFF6D, 0x1B4D00, 0xFF3D7F, 0xFF3D7F, 2, 17 },  // ring, uncommon
  { "ink",        0x1B2440, 0x7AA2FF, 0x9EC1FF, 0x9EC1FF, 2, 17 },  // ring, uncommon
  { "static",     0xE8E8E8, 0x9A9A9A, 0x111111, 0x111111, 4, 17 },  // stripes, uncommon
  { "lava",       0xFF3B1F, 0xFFD000, 0x260000, 0x260000, 1, 17 },  // glow, uncommon
  { "frostbite",  0xDFF8FF, 0x7FD8FF, 0x0B3D91, 0x0B3D91, 3, 17 },  // split, uncommon
  { "stardust",   0x3A2A8C, 0xFFF6C9, 0xFFD36B, 0xFFD36B, 5, 12 },  // sparkle, rare
  { "nebula",     0x6B2FD6, 0xFFD1F5, 0x140033, 0x140033, 5, 12 },  // sparkle, rare
  { "aurora",     0x2FFFA8, 0x8A5CFF, 0x04201A, 0x04201A, 3, 12 },  // split, rare
  { "opal",       0xFFE6F7, 0x9FF5FF, 0x6B3AA8, 0x6B3AA8, 5, 12 },  // sparkle, rare
  { "oddball",    0xF4F4F4, 0xFFFFFF, 0xFF3B5C, 0x2F7BFF, 0, 12 },  // solid, rare
  { "koi",        0xFFFFFF, 0xFF6A2B, 0x111111, 0xFF6A2B, 2, 12 },  // ring, rare
  { "firework",   0x2B1055, 0xFF5EC4, 0xFFE14D, 0xFFE14D, 5, 12 },  // sparkle, rare
  { "toxic",      0xC6FF00, 0x1F2B00, 0xFF00B8, 0xFF00B8, 4, 12 },  // stripes, rare
  { "ghost",      0xE9F0FF, 0xFFFFFF, 0x6F7FA8, 0x6F7FA8, 1, 12 },  // glow, rare
  { "holo",       0xC0C0FF, 0xFFFFFF, 0x101020, 0x101020, 6,  6 },  // holo, legendary
  { "prism",      0xFFFFFF, 0xFFFFFF, 0xFF2BD6, 0x00E5FF, 6,  6 },  // holo, legendary
  { "supernova",  0xFF4E1A, 0xFFF3B0, 0xFFF8E0, 0xFFF8E0, 1,  6 },  // glow, legendary
  { "eclipse",    0x050505, 0xFFB347, 0xFFE6B3, 0xFFE6B3, 2,  6 },  // ring, legendary
  { "goldrush",   0xFFCF33, 0xFFFFFF, 0x3A2200, 0x3A2200, 5,  6 },  // sparkle, legendary
};

#define NUM_SHAPES 20
const char   *SHAPE_NAMES[NUM_SHAPES]  = { "orb", "button", "slit", "donut", "plus", "star", "moon", "heart", "sly", "sleepy", "grumpy", "puppy", "beam", "sideeye", "skeptic", "shock", "squint", "feline", "derp", "toon" };
const uint8_t SHAPE_WEIGHT[NUM_SHAPES] = { 8, 8, 6, 5, 4, 4, 4, 3, 8, 8, 7, 6, 6, 6, 4, 4, 3, 2, 2, 2 };   // percent

// worn on top of the eyes, drawn by drawExtra() in extras.ino
#define NUM_EXTRAS 10
const char   *EXTRA_NAMES[NUM_EXTRAS]  = { "plain", "lashes", "blush", "brows", "freckles", "specs", "scar", "horns", "monocle", "halo" };
const uint8_t EXTRA_WEIGHT[NUM_EXTRAS] = { 40, 12, 10, 10, 8, 7, 5, 4, 2, 2 };   // percent

inline uint16_t rgb565(uint32_t c) {
  return ((c >> 16 & 0xF8) << 8) | ((c >> 8 & 0xFC) << 3) | ((c & 0xFF) >> 3);
}

// ─── Eye design (seed-based, unique per unit) ────────────
uint32_t eyeSeed;
uint8_t  d_colorway;
uint8_t  d_shape;
uint8_t  d_extra;
uint16_t d_irisC;     // eye body
uint16_t d_hiC;       // second colour for the finish
uint8_t  d_style;     // finish (glow, ring, ...)
uint16_t d_pupilC;    // left pupil
uint16_t d_pupilC2;   // right pupil

// ─── Eye geometry ────────────────────────────────────────
// Two big ovals almost touching, filling most of the round display.
#define EYE_L_X   (CX - 52)
#define EYE_R_X   (CX + 52)
#define EYE_Y     CY
#define IRIS_RX   48
#define IRIS_RY   56
#define EYE_TILT  0.10f   // radians; the top of each eye leans outward

// ─── Animation expression table (50 base targets) ───────
// Each entry: gazeX, gazeY, blinkT, pupilR%, irisRx%, irisRy%,
//             browInnerL, browInnerR, browY
// 500+ total animations = these 50 × 8 parametric variants each
//   + 20 rare specials + ~70 named transition sequences
struct ExprDef { int8_t gx,gy; uint8_t bl,pr,ix,iy; int8_t bwl,bwr,bwy; };
const ExprDef EXPR[50] PROGMEM = {
// gx  gy  bl  pr  ix  iy  bwL  bwR bwY
 {  0,  0,  0,100,100,100,   0,   0,  0 }, // 00 neutral
 {  0, -2,  8,110,100, 90,  -3,  -3, -2 }, // 01 happy
 {  2, -3,  0,115,100,100,   2,   2, -4 }, // 02 curious
 {  0,  3, 30, 90,100, 85,   0,   0,  3 }, // 03 bored
 {  0,  0,  0,125,105,105,   5,   5, -3 }, // 04 startled/alert
 { -4,  0, 15, 85,100, 90,  -2,   2,  1 }, // 05 suspicious
 {  0,  0, 50, 85,100, 85,   8,   8,  2 }, // 06 annoyed
 {  0,  0, 60, 75,100, 80,  14,  14,  4 }, // 07 angry
 {  0,  0, 70, 65,100, 75,  20,  20,  6 }, // 08 rage
 {  0,  0, 40, 90,110, 80,   4,   4,  0 }, // 09 squinting
 {  0, -1, 20,100,100, 95,  -1,  -1, -1 }, // 10 content/peaceful
 {  3,  2,  0,100,100,100,   0,   0,  0 }, // 11 glance right
 { -3,  2,  0,100,100,100,   0,   0,  0 }, // 12 glance left
 {  0, -4,  0,100,100,100,   0,   0,  0 }, // 13 look up
 {  0,  4,  5, 95,100, 97,   0,   0,  0 }, // 14 look down
 {  0,  0, 90, 90,100, 90,   0,   0,  3 }, // 15 nearly closed
 {  0,  0,100, 90,100, 90,   0,   0,  3 }, // 16 fully closed
 {  2, -2,  0,120,110,100,   3,   0, -2 }, // 17 smug R
 { -2, -2,  0,120,110,100,   0,   3, -2 }, // 18 smug L
 {  0,  0, 35, 70, 90,120,   6,   6,  2 }, // 19 tired squint
 {  0, -1, 10,130,105, 90,  -2,  -2, -3 }, // 20 excited
 { -3, -1,  0, 70, 85,110,   3,  -1,  0 }, // 21 shifty L
 {  3, -1,  0, 70, 85,110,  -1,   3,  0 }, // 22 shifty R
 {  0,  0, 45, 60,100,120,  12,  12,  5 }, // 23 squint hard
 {  0,  2, 55, 95,100, 80,   0,   0,  4 }, // 24 drowsy
 {  0,  3, 70, 90,100, 75,   0,   0,  5 }, // 25 very drowsy
 {  0,  0, 15, 95, 95, 95,  -2,  -2, -1 }, // 26 gentle/soft
 {  0, -3,  5,105,100,105,  -1,  -1, -4 }, // 27 wondering
 {  0,  0, 30, 80, 90, 90,  10,  10,  3 }, // 28 unamused
 {  1, -1, 10,110,100,100,   2,  -2, -2 }, // 29 playful
 {  0,  0,  0,140,110,100,  -3,  -3, -5 }, // 30 shocked wide
 {  0,  0, 10, 60, 85,115,   5,   5,  0 }, // 31 narrow suspicious
 {  0, -1, 25,105,100, 92,  -1,  -1,  0 }, // 32 relaxed happy
 {  0,  1, 40, 85,100, 88,   7,   7,  2 }, // 33 mildly irritated
 {  0,  0,  0,100,115,115,   0,   0, -1 }, // 34 round cute
 {  5,  0,  0,100, 70,120,   0,   0,  0 }, // 35 extreme look R
 { -5,  0,  0,100, 70,120,   0,   0,  0 }, // 36 extreme look L
 {  0,  0, 50, 50, 80,130,  10,  10,  4 }, // 37 slit/cat eyes
 {  0, -2, 20,115,105, 95,   0,   0, -3 }, // 38 warm happy
 {  0,  0, 65, 70, 95, 90,  15,  15,  6 }, // 39 seething
 {  2,  2, 20, 90,100, 95,   1,   0,  1 }, // 40 glance relax R
 { -2,  2, 20, 90,100, 95,   0,   1,  1 }, // 41 glance relax L
 {  0,  0, 10,125,110,105,  -4,  -4, -4 }, // 42 wide surprised
 {  0,  0, 80, 85,100, 82,   0,   0,  6 }, // 43 barely open
 {  0,  0,100, 90,100, 85,   0,   0,  4 }, // 44 dreaming sleep
 {  0, -1,  5,100,105,105,   0,   0, -2 }, // 45 just woke
 {  0, -2,  0,100,110, 95,  -1,  -1, -2 }, // 46 bright cheerful
 {  4, -4,  0,110,100,100,   0,   0, -1 }, // 47 noticing R
 { -4, -4,  0,110,100,100,   0,   0, -1 }, // 48 noticing L
 {  0,  0, 55, 55, 70,150,  12,  12,  6 }, // 49 horizontal slit angry
};

// ─── Eye rendering state ─────────────────────────────────
struct EyeState {
  float gx, gy;          // gaze offset
  float blinkT;          // top lid (0=open 1=closed)
  float blinkB;          // bottom lid
  float pupR;            // pupil scale (1.0=normal)
  float irX, irY;        // iris x/y scale
  float bwL, bwR;        // brow inner end offset px
  float bwY;             // brow height offset
  float smile;           // bottom lid pushed up in a curve (0-1)
  float colMix;          // 0=design 1=override
  uint16_t colOvr;       // color override
  uint8_t  fx;           // special effect 0=none
  float    fxP;          // effect phase/param
};
EyeState eye, eyeT;      // current + target
float    baseGx = 0, baseGy = 0;            // gaze of the current expression; glances start here
uint32_t lastSaccade = 0, nextSaccade = 2000;

// Helper — load expression into target
void setTarget(uint8_t idx) {
  ExprDef e;
  memcpy_P(&e, &EXPR[idx], sizeof(ExprDef));
  eyeT.gx   = e.gx;  eyeT.gy   = e.gy;
  eyeT.blinkT = e.bl / 100.0f;  eyeT.blinkB = eyeT.blinkT * 0.45f;
  eyeT.pupR  = e.pr / 100.0f;
  eyeT.irX   = e.ix / 100.0f;   eyeT.irY   = e.iy / 100.0f;
  eyeT.bwL   = e.bwl; eyeT.bwR  = e.bwr; eyeT.bwY  = e.bwy;
  eyeT.colMix = 0; eyeT.fx = 0;
  baseGx = eyeT.gx; baseGy = eyeT.gy;
  switch (idx) {   // happy faces squint up from below
    case 1: case 38: eyeT.smile = 0.8f; break;
    case 20: case 46: eyeT.smile = 0.6f; break;
    case 32:         eyeT.smile = 0.5f; break;
    case 10:         eyeT.smile = 0.3f; break;
    default:         eyeT.smile = 0.0f; break;
  }
}

// ─── State machine ───────────────────────────────────────
enum StarState : uint8_t {
  S_IDLE=0, S_CURIOUS, S_HAPPY, S_BORED, S_ALERT,
  S_SUSPICIOUS, S_BLINK,
  S_DIZZY_MILD, S_DIZZY_SEVERE, S_RECOVERING,
  S_ANGRY, S_SEETHING,
  S_CHILL, S_SHIVER, S_FREEZE,
  S_STARTLED, S_ANXIOUS, S_OVERWHELMED,
  S_TILT,
  S_DOZE, S_MICROSLEEP, S_SLEEP, S_DREAMING,
  // Walks (see walks.ino)
  S_WALK, S_WALK_TIRED, S_WALK_DONE, S_STEP_PARTY,
  // Rare specials
  S_RARE_RAINBOW, S_RARE_HEARTS, S_RARE_STARS,
  S_RARE_GLITCH, S_RARE_MATRIX, S_RARE_SPIRAL,
  S_RARE_LOADING, S_RARE_ERROR, S_RARE_DERP,
  S_RARE_SMUG, S_RARE_CRY, S_RARE_LAUGH,
  S_RARE_SHOCKED, S_RARE_DEAD, S_RARE_GALAXY,
  S_RARE_HEARTBEAT, S_RARE_FIRE, S_RARE_HYPNO,
  S_RARE_STARFIELD, S_RARE_GLITCH2,
  S_COUNT
};

StarState  curState = S_IDLE;
uint32_t   stateMs  = 0;
uint32_t   lastInteract = 0;
uint32_t   lastBlink = 0;
uint32_t   nextBlink = 0;
uint32_t   lastGazeShift = 0;
uint32_t   nextGazeShift = 0;
uint32_t   lastTempRead = 0;
uint32_t   lastRareCheck = 0;
uint32_t   lastSpecialIdle = 0;
uint8_t    blinkPhase = 0;   // 0=open 1=closing 2=open
uint32_t   blinkPhaseMs = 0;

// ─── Sensor values ───────────────────────────────────────
float  accelX=0, accelY=0, accelZ=9.8f;
float  shakeE=0;               // smoothed shake energy
// Frame time / 33ms. Smoothing written "per frame" gets raised to this power so
// it runs at the same real-time speed at 30fps awake and 8fps asleep.
float  frameScale=1.0f;
float  ambientTemp=20.0f;
int    soundPeak=0;
uint32_t shakeStart=0;

// ─── Walks: pocket step counter (logic in steps.h, glue in walks.ino) ───
StepCounter steps;
bool     stepParty   = false;   // just crossed another 1,000 steps today
uint32_t stepPartyAt = 0;       // the milestone being celebrated
bool     simWalk     = false;   // console `walk on`: fake footsteps, for testing without walking
#define WALK_TIRED_STEPS   3000                    // one walk this long and he starts to flag
#define WALK_SUMMARY_STEPS 50                      // shorter walks don't show a count at the end
#define STEP_MILESTONE     1000                    // a little party every 1,000 steps in a day
#define NEW_DAY_MS         (6UL * 3600UL * 1000UL) // no steps for 6 h: the next walk starts a new day
// Tilt is measured against where he's been resting lately, not against lying
// flat. A keychain hangs upright, 90° from flat, which used to keep him in
// S_TILT forever, and awake, since tilt counted as attention.
float  tiltLean=0;                     // degrees away from the resting position
float  tiltDX=0, tiltDY=0;             // sideways part of that change, for the gaze
float  restX=0, restY=0, restZ=9.81f;  // slowly learned resting gravity
bool   restInit=false;
#define TILT_REST_TAU_MS 6000.0f       // how long he takes to get used to a new position
#define TILT_ON_DEG      25.0f
#define TILT_OFF_DEG     12.0f

// Thresholds. These are factory defaults; each unit can retune them live over
// Serial (`set shake 12`, `save`) and they load from flash at boot.
// LOUD is the mic's peak-to-peak swing (0-4095): the MAX4467 idles at
// mid-rail, so only the swing matters, and it depends on the gain trimmer.
// tempOffsetC is added to every temperature reading, to cancel out heat from
// the board and battery sitting next to the sensor (measure it per unit).
struct Tuning { float shakeOnG, coldC; int loudP2P; uint32_t dozeMs, sleepMs, rareMs; float tempOffsetC; };
const Tuning TUNING_DEFAULTS = { 16.0f, 10.0f, 600, 25000UL, 75000UL, 90000UL, 0.0f };
#define COLD_HYST_C 1.0f   // must warm this far past COLD_C to stop feeling cold
Tuning tune = TUNING_DEFAULTS;
bool   debugSensors = DEBUG_SENSORS;

#define SHAKE_MS       1000        // must shake this long to trigger
#define SHAKE_ON_G     tune.shakeOnG
#define COLD_C         tune.coldC
#define LOUD_P2P       tune.loudP2P
#define IDLE_DOZE_MS   tune.dozeMs
#define IDLE_SLEEP_MS  tune.sleepMs
#define RARE_PERIOD_MS tune.rareMs

// ─── Procedural animation variables ──────────────────────
float dizzyAngle = 0;
float shiverPhase = 0;
float rarePhase = 0;
float dozeLevel = 0;
uint8_t idleSubState = 0;
uint32_t idleSubMs = 0;

// ─── Forward declarations ────────────────────────────────
void initEyeDesign();
void readSensors();
void updateState();
void updateInterp();
void drawFrame();
void drawEye(int cx, int cy, bool isLeft);
void drawExtra(uint8_t extra, int k);
void drawSpecialFX(int cx, int cy);
void drawFXMatrix();
void drawFXStarfield();
void checkRare();
void setupRareTarget(StarState s);
void handleSerial();
void listenMic();
void loadTuning();
void applySensorOverrides();
void setState(StarState s);
void sprFillEllipse(int cx, int cy, int rx, int ry, uint16_t c);
void sprDrawEllipse(int cx, int cy, int rx, int ry, uint16_t c);
float lerpF(float a, float b, float t);
float easeInOut(float t);
uint16_t blend565(uint16_t a, uint16_t b, float t);

// ════════════════════════════════════════════════════════
// SETUP
// ════════════════════════════════════════════════════════
void setup() {
  Serial.begin(115200);

  // Display
  tft.init();
  tft.setRotation(0);
  tft.fillScreen(TFT_BLACK);

  // Sprite (off-screen buffer)
  sprOK = (spr.createSprite(W, H) != nullptr);
  if (!sprOK) {
    // Try smaller sprite if OOM
    sprOK = (spr.createSprite(200, 200) != nullptr);
  }

  // QMI8658A IMU (carrier PCB, I2C 0x6B, +/-8g, ~17Hz low-pass)
  Wire.begin(6, 7);  // XIAO ESP32C3 default I2C: SDA=D4 (GPIO6), SCL=D5 (GPIO7)
  imuOK = imu.begin();

  // Temperature
  ds18b20.begin();
  ds18b20.setResolution(10);
  ds18b20.setWaitForConversion(false);   // non-blocking, see readSensors()

  // Mic
  analogReadResolution(12);

  // Backlight PWM (see BL_PIN). The ledc API changed in ESP32 Arduino core 3.
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcAttach(BL_PIN, BL_PWM_FREQ, BL_PWM_BITS);
#else
  ledcSetup(BL_CH, BL_PWM_FREQ, BL_PWM_BITS);
  ledcAttachPin(BL_PIN, BL_CH);
#endif
  setBacklight(BL_AWAKE);

  loadTuning();
  loadSteps();

  // Eye design (load or generate)
  buildPolys();
  initEyeDesign();
  Serial.println("type `help` for the tuning console");

  // Initial eye state
  memset(&eye, 0, sizeof(eye));
  eye.pupR=1; eye.irX=1; eye.irY=1;
  eyeT = eye;
  setTarget(45);  // "just woke up" expression to start

  lastInteract = millis();
  lastBlink    = millis();
  nextBlink    = random(2000, 4500);
  lastGazeShift = millis();
  nextGazeShift = random(3000, 7000);
  lastRareCheck = millis();
}

// ════════════════════════════════════════════════════════
// LOOP
// ════════════════════════════════════════════════════════
void loop() {
  uint32_t now = millis();
  static uint32_t lastFrame = 0;
  frameScale = lastFrame ? constrain((now - lastFrame) / 33.33f, 0.25f, 8.0f) : 1.0f;
  lastFrame = now;

  handleSerial();
  readSensors();
  stepTick();
  updateState();
  updateInterp();
  updateBacklight();
  drawFrame();

  // 30fps awake. Dozing and sleeping eyes barely move, so drop to 15 / 8 fps
  // and let the CPU idle in delay() instead of pushing frames over SPI.
  uint32_t frameMs = (curState == S_SLEEP || curState == S_DREAMING) ? 125
                   : (curState == S_DOZE) ? 66 : 33;
  // Keep listening while we wait. At 8fps one short mic burst per frame hears
  // only ~3% of the time, so a clap could slip past a sleeping star.
  while (millis() - now < frameMs) {
    if (HAS_MIC) listenMic();
    stepTick();   // footsteps are ~2 Hz: keep sampling while the frame waits
    delay(8);
  }
}

// ════════════════════════════════════════════════════════
// EYE DESIGN INIT
// ════════════════════════════════════════════════════════
void initEyeDesign() {
  prefs.begin("starboy", false);
  eyeSeed = prefs.getUInt("seed", 0);
  if (eyeSeed == 0) {
    eyeSeed = (uint32_t)esp_random();
    if (eyeSeed == 0) eyeSeed = 0xDEADBEEF;
    prefs.putUInt("seed", eyeSeed);
  }
  prefs.end();

  uint32_t s = eyeSeed;
  auto rnd = [&](uint16_t n) -> uint16_t {
    s = s * 1664525u + 1013904223u;
    return (uint16_t)((s >> 8) % n);
  };

  uint16_t total = 0;
  for (int i = 0; i < NUM_COLORWAYS; i++) total += COLORWAYS[i].weight;
  uint16_t pick = rnd(total);
  d_colorway = NUM_COLORWAYS - 1;
  for (int i = 0; i < NUM_COLORWAYS; i++) {
    if (pick < COLORWAYS[i].weight) { d_colorway = i; break; }
    pick -= COLORWAYS[i].weight;
  }

  pick = rnd(100);
  d_shape = NUM_SHAPES - 1;
  for (int i = 0; i < NUM_SHAPES; i++) {
    if (pick < SHAPE_WEIGHT[i]) { d_shape = i; break; }
    pick -= SHAPE_WEIGHT[i];
  }

  pick = rnd(100);
  d_extra = NUM_EXTRAS - 1;
  for (int i = 0; i < NUM_EXTRAS; i++) {
    if (pick < EXTRA_WEIGHT[i]) { d_extra = i; break; }
    pick -= EXTRA_WEIGHT[i];
  }

  const Colorway &cw = COLORWAYS[d_colorway];
  d_irisC   = rgb565(cw.body);
  d_hiC     = rgb565(cw.hi);
  d_style   = cw.style;
  d_pupilC  = rgb565(cw.pupL);
  d_pupilC2 = rgb565(cw.pupR);

  Serial.printf("Eye seed: 0x%08X | %s %s, %s (%s) | 1 in %.0f\n",
                eyeSeed, SHAPE_NAMES[d_shape], cw.name, EXTRA_NAMES[d_extra], FINISH_NAMES[cw.style],
                10000.0f * total / ((float)cw.weight * SHAPE_WEIGHT[d_shape] * EXTRA_WEIGHT[d_extra]));
}

// ════════════════════════════════════════════════════════
// SENSOR READING
// ════════════════════════════════════════════════════════
// Short mic burst between frames. Attack only: the per-frame decay in
// readSensors() still decides how fast the level falls.
void listenMic() {
  int lo = 4095, hi = 0;
  for (int i = 0; i < 16; i++) {
    int raw = analogRead(MIC_PIN);
    if (raw < lo) lo = raw;
    if (raw > hi) hi = raw;
  }
  if (hi - lo > soundPeak) soundPeak = hi - lo;
}

void readSensors() {
  uint32_t now = millis();

  // QMI8658A IMU
  if (imuOK && imu.readAccel(accelX, accelY, accelZ)) {

    float mag = sqrtf(accelX*accelX + accelY*accelY + accelZ*accelZ);
    float instant = fabsf(mag - 9.81f);
    shakeE += (instant - shakeE) * (1.0f - powf(0.85f, frameScale));  // smooth, frame-rate independent

    static uint32_t lastTiltMs = 0;
    float dt = lastTiltMs ? (float)(now - lastTiltMs) : 0.0f;
    lastTiltMs = now;
    if (!restInit) {
      restX = accelX; restY = accelY; restZ = accelZ;
      restInit = true;
    } else if (shakeE < 3.0f) {          // a shake shouldn't teach a new resting pose
      float k = min(1.0f, dt / TILT_REST_TAU_MS);
      restX += (accelX - restX) * k;
      restY += (accelY - restY) * k;
      restZ += (accelZ - restZ) * k;
    }
    float restMag = sqrtf(restX*restX + restY*restY + restZ*restZ);
    float cosLean = (accelX*restX + accelY*restY + accelZ*restZ) / max(0.001f, mag * restMag);
    tiltLean = acosf(constrain(cosLean, -1.0f, 1.0f)) * 180.0f / PI;
    float scale = mag / max(0.001f, restMag);
    tiltDX = accelX - restX * scale;
    tiltDY = accelY - restY * scale;

    if (shakeE > SHAKE_ON_G) {
      if (shakeStart == 0) shakeStart = now;
    } else {
      shakeStart = 0;
    }
  }

  // Temperature — non-blocking. The old blocking requestTemperatures() froze
  // the animation for ~190ms every 5s. Now: request, keep animating, read
  // once the conversion has had time to finish.
  static bool     tempPending = false;
  static uint32_t tempReqMs   = 0;
  if (!tempPending && now - lastTempRead > 5000) {
    ds18b20.requestTemperatures();
    tempPending = true;
    tempReqMs   = now;
  } else if (tempPending && now - tempReqMs >= 200) {   // 10-bit conversion ≈ 188ms
    tempPending  = false;
    lastTempRead = now;
    float t = ds18b20.getTempCByIndex(0);
    // 85.0 is the sensor's power-on value — it means no conversion happened
    if (t != DEVICE_DISCONNECTED_C && t != 85.0f && t > -50 && t < 100)
      ambientTemp = t + tune.tempOffsetC;
  }

  // Mic — peak-to-peak over a short burst. The MAX4467 output sits at
  // mid-rail (~2048) in silence, so the raw value made every room look loud
  // and the eye got stuck in "anxious". Max minus min over the burst is the
  // real sound level regardless of that offset. 32 samples ≈ a few ms.
  if (HAS_MIC) {
    int lo = 4095, hi = 0;
    for (int i = 0; i < 32; i++) {
      int raw = analogRead(MIC_PIN);
      if (raw < lo) lo = raw;
      if (raw > hi) hi = raw;
    }
    int p2p = hi - lo;
    if (p2p > soundPeak) soundPeak = p2p;                 // fast attack
    else soundPeak = (int)(soundPeak * powf(0.93f, frameScale));  // slow decay, same speed at any fps
  }

  applySensorOverrides();

  static uint32_t lastDbg = 0;
  if (debugSensors && now - lastDbg > 1000) {
    lastDbg = now;
    Serial.printf("shake %.1f  temp %.1fC  sound %d\n", shakeE, ambientTemp, soundPeak);
  }
}

// ════════════════════════════════════════════════════════
// STATE MACHINE
// ════════════════════════════════════════════════════════
void naturalBlink(uint32_t now) {
  if (now - lastBlink <= nextBlink) return;
  blinkPhase = 1;
  blinkPhaseMs = now;
  lastBlink = now;
  nextBlink = random(2200, 6500);
  // Occasional double blink
  if (random(10) == 0) nextBlink = 200;
}

void setState(StarState s) {
  if (curState == s) return;
  curState = s;
  stateMs  = millis();
  rarePhase = 0;
}

void updateState() {
  uint32_t now   = millis();
  uint32_t age   = now - stateMs;
  uint32_t idle  = now - lastInteract;

  // ── Interruptions (always checked, high priority) ──
  bool shaking = imuOK && shakeStart > 0 && (now - shakeStart) > SHAKE_MS;
  bool isCold  = ambientTemp < COLD_C;
  bool isLoud  = HAS_MIC && soundPeak > LOUD_P2P;

  // Rare specials can't be interrupted mid-play
  if (curState >= S_RARE_RAINBOW && age < 5000) return;

  // ── SHAKE ──
  // Only interrupt INTO the dizzy chain. Already-dizzy states fall through, or
  // this returned every frame while shaking: the spin animation never ran
  // and mild dizzy could never escalate to severe.
  if (shaking && curState != S_DIZZY_MILD && curState != S_DIZZY_SEVERE &&
      curState != S_RECOVERING && curState != S_ANGRY && curState != S_SEETHING) {
    setState(shakeE > 30 ? S_DIZZY_SEVERE : S_DIZZY_MILD);
    lastInteract = now;
    return;
  }

  // ── WALK ── going for a walk wakes him up, and he comes along
  if (walkingNow() && (curState <= S_SUSPICIOUS || curState == S_TILT ||
                       (curState >= S_DOZE && curState <= S_DREAMING))) {
    setState(S_WALK);
    dozeLevel = 0;
    lastInteract = now;
    return;
  }

  // ── STATE-SPECIFIC TRANSITIONS ──
  switch (curState) {

    case S_WALK:
    case S_WALK_TIRED:
      if (walkingNow()) {
        lastInteract = now;
        naturalBlink(now);
        if (stepParty) { stepParty = false; setState(S_STEP_PARTY); }
        else if (curState == S_WALK && steps.walk >= WALK_TIRED_STEPS) setState(S_WALK_TIRED);
      } else {
        saveSteps();
        setState(steps.walk >= WALK_SUMMARY_STEPS ? S_WALK_DONE : S_IDLE);
      }
      break;

    case S_WALK_DONE:
      naturalBlink(now);
      if (age > 4000) { setState(S_IDLE); setTarget(10); }
      break;

    case S_STEP_PARTY:
      if (age > 3500) setState(walkingNow() ? S_WALK : S_IDLE);
      break;

    case S_DIZZY_MILD:
      dizzyAngle += 0.08f;
      if (age > 2000) setState(S_DIZZY_SEVERE);
      break;

    case S_DIZZY_SEVERE:
      dizzyAngle += 0.14f;
      if (!shaking && age > 3500) setState(S_RECOVERING);
      break;

    case S_RECOVERING:
      if (age > 2000) {
        setState(S_ANGRY);
        setTarget(7);
      }
      break;

    case S_ANGRY:
      if (age > 3500) setState(isCold ? S_CHILL : S_IDLE);
      break;

    case S_SEETHING:
      if (age > 5000) setState(S_ANGRY);
      break;

    case S_CHILL:
      shiverPhase += 0.08f;
      // hysteresis: the DS18B20 jitters ~0.25°C, so exiting at exactly COLD_C
      // flipped chill/idle on every reading when the air sat right at 10°C
      if (ambientTemp >= COLD_C + COLD_HYST_C) setState(S_IDLE);
      if (age > 4000 && ambientTemp < COLD_C - 5) setState(S_SHIVER);
      break;

    case S_SHIVER:
      shiverPhase += 0.18f;
      if (ambientTemp >= COLD_C + COLD_HYST_C) setState(S_IDLE);
      if (age > 8000 && ambientTemp < COLD_C - 8) setState(S_FREEZE);
      break;

    case S_FREEZE:
      shiverPhase += 0.12f;
      if (ambientTemp >= COLD_C + 2) setState(S_IDLE);
      break;

    case S_STARTLED:
      if (age > 800) setState(isLoud ? S_ANXIOUS : S_IDLE);
      break;

    case S_ANXIOUS:
      if (!isLoud && age > 2500) setState(S_IDLE);
      if (isLoud && age > 4000) setState(S_OVERWHELMED);
      break;

    case S_OVERWHELMED:
      if (!isLoud && age > 3000) setState(S_IDLE);
      break;

    case S_DOZE:
      dozeLevel = min(1.0f, dozeLevel + 0.002f * frameScale);
      if (idle > IDLE_SLEEP_MS) setState(S_SLEEP);
      if (shakeE > 3 || isLoud) { setState(S_IDLE); dozeLevel=0; lastInteract=now; }
      break;

    case S_MICROSLEEP:
      if (age > 1500) setState(S_DOZE);
      break;

    case S_SLEEP:
      if (shakeE > 5 || isLoud || (HAS_MIC && soundPeak > LOUD_P2P * 0.5f)) {
        setState(S_IDLE); dozeLevel=0; lastInteract=now;
        setTarget(45); // just woke up
      }
      break;

    case S_DREAMING:
      if (age > 6000) setState(S_SLEEP);
      break;

    case S_TILT:
      // no lastInteract refresh here: being left at an angle isn't attention,
      // and the resting pose catches up within a few seconds anyway
      if (tiltLean < TILT_OFF_DEG) setState(S_IDLE);
      break;

    default: break; // handled below
  }

  // ── IDLE-GROUP TRANSITIONS ──
  if (curState == S_IDLE || curState == S_CURIOUS || curState == S_HAPPY ||
      curState == S_BORED || curState == S_ALERT || curState == S_SUSPICIOUS) {

    // Cold interrupt
    if (isCold) { setState(S_CHILL); return; }
    // Loud interrupt
    if (isLoud) { setState(S_STARTLED); lastInteract=now; return; }
    // Shake already handled above

    // Tilt
    if (tiltLean > TILT_ON_DEG) { setState(S_TILT); lastInteract=now; return; }

    // Idle timeouts
    if (idle > IDLE_SLEEP_MS && curState != S_SLEEP) setState(S_DOZE);
    else if (idle > IDLE_DOZE_MS && curState == S_IDLE) setState(S_DOZE);

    // Rare check
    checkRare();

    // Idle sub-state cycling (personality micro-expressions)
    if (curState == S_IDLE && now - idleSubMs > nextGazeShift) {
      idleSubMs = now;
      nextGazeShift = random(2500, 7000);
      // Weighted random idle micro-expressions
      uint8_t r = random(100);
      if      (r < 25) { setTarget(0);  idleSubState = 0; }  // neutral
      else if (r < 40) { setTarget(10); idleSubState = 1; }  // content
      else if (r < 50) { setTarget(1);  idleSubState = 2; }  // happy
      else if (r < 58) { setTarget(2);  idleSubState = 3; }  // curious
      else if (r < 64) { setTarget(3);  idleSubState = 4; }  // bored
      else if (r < 70) { setTarget(27); idleSubState = 5; }  // wondering
      else if (r < 75) { setTarget(29); idleSubState = 6; }  // playful
      else if (r < 80) { setTarget(random(11,13)); idleSubState=7; }// glance
      else if (r < 85) { setTarget(46); idleSubState = 8; }  // cheerful
      else if (r < 90) { setTarget(random(40,42)); idleSubState=9; }// relax
      else if (r < 95) { setTarget(random(21,23)); idleSubState=10;}// shifty
      else             { setTarget(random(47,49)); idleSubState=11;}// notice
    }

    // Quick glances between expressions, like a real eye darting around
    if (curState == S_IDLE && now - lastSaccade > nextSaccade) {
      lastSaccade = now;
      nextSaccade = random(900, 3200);
      if (random(3) == 0) {
        eyeT.gx = baseGx; eyeT.gy = baseGy;
      } else {
        eyeT.gx = constrain(baseGx + random(-14, 15), -22.0f, 22.0f);
        eyeT.gy = constrain(baseGy + random(-6, 7), -12.0f, 12.0f);
      }
    }

    // Natural blink
    if (curState != S_SLEEP && curState != S_DOZE) naturalBlink(now);
  }

  // ── BLINK STATE MACHINE ──
  if (blinkPhase > 0) {
    uint32_t bp = now - blinkPhaseMs;
    if (blinkPhase == 1) {       // closing
      float t = min(1.0f, bp / 80.0f);
      eyeT.blinkT = easeInOut(t) * 0.95f;
      eyeT.blinkB = eyeT.blinkT * 0.45f;
      if (bp > 80) blinkPhase = 2;
    } else if (blinkPhase == 2) { // opening
      float t = min(1.0f, (bp - 80) / 120.0f);
      eyeT.blinkT = (1.0f - easeInOut(t)) * 0.95f;
      eyeT.blinkB = eyeT.blinkT * 0.45f;
      if (bp > 200) { blinkPhase = 0; eyeT.blinkT = 0; eyeT.blinkB = 0; }
    }
  }

  // ── TARGET UPDATES per state ──
  uint32_t t = now; // used for oscillators below
  switch (curState) {

    case S_WALK: {
      // eyes up and looking around at the scenery, bobbing with every step
      float bob = stepBob(now);
      setTarget(46);
      eyeT.gx = sinf(t * 0.0011f) * 9.0f + sinf(t * 0.0029f) * 4.0f;
      eyeT.gy = -4.0f + 6.0f * bob;
      eyeT.irY = 1.0f - 0.06f * bob;
      eyeT.smile = 0.35f;
      break;
    }

    case S_WALK_TIRED: {
      // a long walk: droopy, heavier bob, a bead of sweat
      float bob = stepBob(now);
      setTarget(19);
      eyeT.gx = sinf(t * 0.0007f) * 5.0f;
      eyeT.gy = 3.0f + 7.0f * bob;
      eyeT.fx = 12; eyeT.fxP = t * 0.0012f;
      break;
    }

    case S_WALK_DONE:
      setTarget(38);   // warm happy, while the walk's steps show underneath
      eyeT.gy = -2.0f;
      break;

    case S_STEP_PARTY:
      setTarget(42);   // wide, with star pupils, for every 1,000 steps in a day
      eyeT.fx = 3; eyeT.fxP = age * 0.0016f;
      eyeT.gy = sinf(age * 0.012f) * 3.0f;
      break;

    case S_DIZZY_MILD:
    case S_DIZZY_SEVERE: {
      float speed = (curState == S_DIZZY_SEVERE) ? 2.8f : 1.6f;
      float r = 18.0f + (curState == S_DIZZY_SEVERE ? 8.0f : 0);
      eyeT.gx = cosf(dizzyAngle) * r;
      eyeT.gy = sinf(dizzyAngle) * r;
      eyeT.blinkT = 0.2f + 0.2f * sinf(t * 0.005f);
      eyeT.blinkB = eyeT.blinkT * 0.4f;
      eyeT.irX = 1.0f; eyeT.irY = 1.0f;
      eyeT.pupR = 0.8f;
      break;
    }

    case S_RECOVERING:
      eyeT.gx = sinf(t * 0.003f) * (8.0f - age * 0.003f);
      eyeT.gy = cosf(t * 0.004f) * 4.0f;
      eyeT.blinkT = 0.3f;
      break;

    case S_ANGRY:
      setTarget(7);
      eyeT.colMix = 0.5f;
      eyeT.colOvr = 0xF800;  // red tint
      // Subtle tremor
      eyeT.gx = sinf(t * 0.02f) * 1.5f;
      break;

    case S_SEETHING:
      setTarget(39);
      eyeT.colMix = 0.75f;
      eyeT.colOvr = 0xF800;
      eyeT.gx = (random(100) < 15) ? random(-3,3) : eyeT.gx;
      break;

    case S_CHILL:
      setTarget(9);
      eyeT.colMix = 0.3f * fabsf(sinf(shiverPhase * 0.3f));
      eyeT.colOvr = 0x001F; // blue tint
      eyeT.gx = sinf(shiverPhase) * 3.0f;
      break;

    case S_SHIVER: {
      float sv = sinf(shiverPhase) * 7.0f + sinf(shiverPhase * 2.7f) * 4.0f;
      setTarget(23);  // squint
      eyeT.gx = sv;
      eyeT.blinkT = 0.25f + 0.1f * sinf(shiverPhase * 0.4f);
      eyeT.blinkB = eyeT.blinkT * 0.4f;
      eyeT.colMix = 0.5f; eyeT.colOvr = 0x001F;
      // Icicle pupil: override shape via fxP
      eyeT.fx = 10; eyeT.fxP = shiverPhase;
      break;
    }

    case S_FREEZE:
      setTarget(37);  // cat-slit eyes
      eyeT.gx = sinf(shiverPhase * 0.7f) * 3.0f;
      eyeT.colMix = 0.8f; eyeT.colOvr = 0x07FF;  // ice blue
      eyeT.fx = 10; eyeT.fxP = shiverPhase;
      break;

    case S_STARTLED:
      setTarget(4); // alert/wide
      eyeT.gx = (age < 300) ? sinf(age * 0.1f) * 8 : 0;
      break;

    case S_ANXIOUS: {
      setTarget(9); // squint
      // Rapid darting eyes
      static uint32_t dartMs = 0;
      if (now - dartMs > 300) {
        dartMs = now;
        eyeT.gx = random(-18, 18);
        eyeT.gy = random(-12, 12);
      }
      eyeT.blinkT = 0.3f + 0.2f * sinf(t * 0.008f);
      eyeT.blinkB = eyeT.blinkT * 0.4f;
      break;
    }

    case S_OVERWHELMED:
      setTarget(23); // hard squint
      eyeT.colMix = 0.3f; eyeT.colOvr = 0xFFE0; // yellow-ish overwhelm
      eyeT.gx = sinf(t * 0.015f) * 10.0f;
      break;

    case S_TILT: {
      // Gaze follows the change in gravity since he last settled
      float tx = constrain(-tiltDY * 3.5f, -22.0f, 22.0f);
      float ty = constrain( tiltDX * 2.5f, -16.0f, 16.0f);
      eyeT.gx = tx; eyeT.gy = ty;
      eyeT.blinkT = 0; eyeT.irX = 1; eyeT.irY = 1;
      break;
    }

    case S_DOZE: {
      float dl = min(1.0f, dozeLevel);
      eyeT.blinkT = 0.45f + dl * 0.35f;
      eyeT.blinkB = eyeT.blinkT * 0.55f;
      eyeT.gy = 6.0f * dl;
      eyeT.gx *= 0.95f;
      eyeT.bwY = 5.0f * dl;
      eyeT.pupR = 0.85f;
      eyeT.smile = 0;
      break;
    }

    case S_MICROSLEEP:
      eyeT.blinkT = 0.9f; eyeT.blinkB = 0.4f;
      break;

    case S_SLEEP:
      // Gentle breathing oscillation
      eyeT.blinkT = 1.0f - 0.03f * (0.5f + 0.5f * sinf(now * 0.0015f));
      eyeT.blinkB = 0.45f;
      eyeT.pupR = 0.7f;
      eyeT.smile = 0;
      // Occasional dream flicker
      if (random(500) == 0) setState(S_DREAMING);
      break;

    case S_DREAMING: {
      // REM-like rapid eye movement
      float dp = rarePhase;
      rarePhase += 0.12f;
      eyeT.blinkT = 0.8f + 0.15f * sinf(dp);
      eyeT.blinkB = 0.35f;
      eyeT.gx = sinf(dp * 1.7f) * 14.0f;
      eyeT.gy = cosf(dp * 2.3f) * 8.0f;
      eyeT.fx = 11; eyeT.fxP = dp;  // dreamy shimmer
      break;
    }

    default: break;
  }
}

// ─── Rare animation check ────────────────────────────────
void checkRare() {
  uint32_t now = millis();
  if (now - lastRareCheck < RARE_PERIOD_MS) return;
  lastRareCheck = now;

  uint8_t r = random(100);
  // 40% chance something rare happens
  if (r >= 40) return;

  // Pick a rare animation (20 types)
  // never the same effect twice in a row: roll among the other 19, then skip
  // over the last one
  static uint8_t lastPick = 255;
  uint8_t pick = random(lastPick < 20 ? 19 : 20);
  if (lastPick < 20 && pick >= lastPick) pick++;
  lastPick = pick;
  StarState s = (StarState)(S_RARE_RAINBOW + pick);
  setState(s);
}

// ─── Rare animation target setups ────────────────────────
// Called from updateInterp() — these set targets AND drive fx
void setupRareTarget(StarState s) {
  switch (s) {
    case S_RARE_RAINBOW:   setTarget(46); eyeT.fx=1; break;
    case S_RARE_HEARTS:    setTarget(32); eyeT.fx=2; break;
    case S_RARE_STARS:     setTarget(42); eyeT.fx=3; break;
    case S_RARE_GLITCH:    setTarget(4);  eyeT.fx=4; break;
    case S_RARE_MATRIX:    setTarget(0);  eyeT.fx=5; break;
    case S_RARE_SPIRAL:    setTarget(2);  eyeT.fx=6; break;
    case S_RARE_LOADING:   setTarget(0);  eyeT.fx=7; break;
    case S_RARE_ERROR:     setTarget(30); eyeT.fx=8; break;
    case S_RARE_DERP:      setTarget(9);  eyeT.fx=9; break;  // crossed
    case S_RARE_SMUG:      setTarget(17); eyeT.fx=0; break;
    case S_RARE_CRY:       setTarget(24); eyeT.fx=12; break;
    case S_RARE_LAUGH:     setTarget(1);  eyeT.fx=13; eyeT.smile=1.0f;
                           eyeT.gy=sinf(rarePhase*6.0f)*3.0f; break;
    case S_RARE_SHOCKED:   setTarget(30); eyeT.fx=14; eyeT.pupR=0.45f; break;
    case S_RARE_DEAD:      setTarget(0);  eyeT.fx=15; break;  // X eyes, lids open so they show
    case S_RARE_GALAXY:    setTarget(34); eyeT.fx=16; break;
    case S_RARE_HEARTBEAT: setTarget(32); eyeT.fx=17; break;
    case S_RARE_FIRE:      setTarget(33); eyeT.fx=18; break;
    case S_RARE_HYPNO:     setTarget(2);  eyeT.fx=6;  break;
    case S_RARE_STARFIELD: setTarget(44); eyeT.fx=19; break;
    case S_RARE_GLITCH2:   setTarget(5);  eyeT.fx=20; break;
    default: break;
  }
}

// ════════════════════════════════════════════════════════
// INTERPOLATION  (makes every transition smooth)
// ════════════════════════════════════════════════════════
void updateInterp() {
  // Different smoothing speeds for different parameters
  float gazeSpd = 0.10f;
  float blinkSpd = 0.18f;
  float pupSpd  = 0.08f;
  float irSpd   = 0.08f;
  float bwSpd   = 0.07f;
  float colSpd  = 0.10f;

  // Ramp up gaze speed during rapid states
  if (curState == S_ANXIOUS || curState == S_STARTLED) gazeSpd = 0.22f;
  if (curState == S_TILT) gazeSpd = 0.12f;
  if (curState == S_IDLE && millis() - lastSaccade < 140) gazeSpd = 0.4f;  // glances snap

  eye.gx   = lerpF(eye.gx,   eyeT.gx,   gazeSpd);
  eye.gy   = lerpF(eye.gy,   eyeT.gy,   gazeSpd);
  eye.blinkT = lerpF(eye.blinkT, eyeT.blinkT, blinkSpd);
  eye.blinkB = lerpF(eye.blinkB, eyeT.blinkB, blinkSpd);
  eye.pupR = lerpF(eye.pupR, eyeT.pupR, pupSpd);
  eye.irX  = lerpF(eye.irX,  eyeT.irX,  irSpd);
  eye.irY  = lerpF(eye.irY,  eyeT.irY,  irSpd);
  eye.bwL  = lerpF(eye.bwL,  eyeT.bwL,  bwSpd);
  eye.bwR  = lerpF(eye.bwR,  eyeT.bwR,  bwSpd);
  eye.bwY  = lerpF(eye.bwY,  eyeT.bwY,  bwSpd);
  eye.smile = lerpF(eye.smile, eyeT.smile, bwSpd);
  eye.colMix = lerpF(eye.colMix, eyeT.colMix, colSpd);
  eye.colOvr = eyeT.colOvr;
  eye.fx   = eyeT.fx;
  eye.fxP  = eyeT.fxP;

  // Update rare anim targets each frame
  if (curState >= S_RARE_RAINBOW) {
    rarePhase += 0.05f;
    setupRareTarget(curState);
    eyeT.fxP = rarePhase;
    // Exit after ~5 seconds
    if (millis() - stateMs > 5500) {
      setState(S_IDLE);
      setTarget(10); // content after special
    }
  }
}

// ════════════════════════════════════════════════════════
// RENDERING
// ════════════════════════════════════════════════════════
void drawFrame() {
  if (!sprOK) {
    // Fallback: draw directly (will flicker)
    tft.fillScreen(TFT_BLACK);
    drawEye(EYE_L_X, EYE_Y, true);
    drawEye(EYE_R_X, EYE_Y, false);
    return;
  }

  spr.fillSprite(TFT_BLACK);

  // Handle full-screen special FX
  if (eye.fx == 5) { drawFXMatrix(); }
  else if (eye.fx == 19) { drawFXStarfield(); }
  else {
    drawEye(EYE_L_X, EYE_Y, true);
    drawEye(EYE_R_X, EYE_Y, false);
    if (d_extra) { drawExtra(d_extra, 0); drawExtra(d_extra, 1); }
  }

  drawStepText();
  spr.pushSprite(0, 0);
}

// Row span of a rotated, filled ellipse at screen row y. False if the row misses it.
// c, s: cos and sin of the ellipse's angle, worked out once per eye (sinf and
// cosf are slow on the ESP32-C3, which has no floating-point hardware).
static bool ellSpanCS(float cx, float cy, float rx, float ry, float c, float s,
                      float y, float &x0, float &x1) {
  float dy = y - cy;
  float irx = 1.0f / (rx * rx), iry = 1.0f / (ry * ry);
  float A = c * c * irx + s * s * iry;
  float B = 2.0f * dy * c * s * (irx - iry);
  float C = dy * dy * (s * s * irx + c * c * iry) - 1.0f;
  float disc = B * B - 4.0f * A * C;
  if (disc <= 0) return false;
  float r = sqrtf(disc);
  x0 = cx + (-B - r) / (2.0f * A);
  x1 = cx + (-B + r) / (2.0f * A);
  return true;
}
static bool ellSpan(float cx, float cy, float rx, float ry, float ang,
                    float y, float &x0, float &x1) {
  return ellSpanCS(cx, cy, rx, ry, cosf(ang), sinf(ang), y, x0, x1);
}
static bool circleSpan(float cx, float cy, float r, float y, float &x0, float &x1) {
  float dy = y - cy, h = r * r - dy * dy;
  if (h <= 0) return false;
  float w = sqrtf(h);
  x0 = cx - w; x1 = cx + w;
  return true;
}

// Pupils. kind: 0 ellipse, 1 donut, 2 moon, 3 outline (POLYS[poly]).
// u points toward the nose and v down, as fractions of the eye body; size is
// the radius as a fraction of the eye's width, asp its height / width.
struct PupilDef { uint8_t kind, poly; float u, v, size, asp; };
const PupilDef PUPILS[NUM_SHAPES] = {
  { 0, 0, 0.30f, 0.02f, 0.30f, 1.00f },  // orb
  { 0, 0, 0.22f, 0.04f, 0.52f, 1.04f },  // button
  { 0, 0, 0.30f, 0.00f, 0.15f, 4.20f },  // slit
  { 1, 0, 0.27f, 0.02f, 0.44f, 1.00f },  // donut
  { 3, 1, 0.27f, 0.02f, 0.40f, 1.00f },  // plus
  { 3, 0, 0.25f, 0.03f, 0.50f, 1.00f },  // star
  { 2, 0, 0.27f, 0.02f, 0.42f, 1.00f },  // moon
  { 3, 2, 0.25f, 0.04f, 0.46f, 1.00f },  // heart
  { 0, 0, 0.34f, 0.10f, 0.40f, 1.00f },  // sly
  { 0, 0, 0.10f, 0.22f, 0.42f, 1.00f },  // sleepy
  { 0, 0, 0.34f, 0.20f, 0.34f, 1.00f },  // grumpy
  { 0, 0, 0.16f, 0.16f, 0.60f, 1.04f },  // puppy
  { 0, 0, 0.16f, 0.00f, 0.44f, 1.10f },  // beam
  { 0, 0, 0.00f, 0.10f, 0.40f, 1.00f },  // sideeye
  { 0, 0, 0.18f, 0.10f, 0.36f, 1.00f },  // skeptic
  { 0, 0, 0.12f, 0.00f, 0.16f, 1.00f },  // shock
  { 0, 0, 0.24f, 0.06f, 0.42f, 1.00f },  // squint
  { 0, 0, 0.16f, 0.04f, 0.13f, 4.60f },  // feline
  { 0, 0, 0.00f, 0.00f, 0.34f, 1.00f },  // derp
  { 3, 3, 0.18f, 0.16f, 0.50f, 1.35f },  // toon
};

// Faces: how each look holds its eyes. w h shine, then seven numbers for the
// left eye and seven for the right: top lid (height, slope), bottom lid
// (height, slope), pupil shift (right, down), pupil scale. Lid heights are in
// eye radii from the middle (-2 and 2 = no lid), slopes tip toward the nose.
// Same table as FACES in web/eyes.js.
const float FACES[NUM_SHAPES][17] = {
  { 1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1 },  // orb
  { 1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1 },  // button
  { 1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1 },  // slit
  { 1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1 },  // donut
  { 1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1 },  // plus
  { 1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1 },  // star
  { 1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1 },  // moon
  { 1, 1, 1, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1 },  // heart
  { 1, 1.04f, 0, -2, 0, 0.42f, -0.16f, 0, 0, 1, -2, 0, 0.34f, 0.30f, 0, -0.06f, 0.92f },  // sly
  { 1, 0.96f, 0, 0.02f, 0.05f, 2, 0, 0, 0, 1, 0.02f, 0.05f, 2, 0, 0, 0, 1 },  // sleepy
  { 1, 1, 0, -0.18f, 0.52f, 2, 0, 0, 0, 1, -0.18f, 0.52f, 2, 0, 0, 0, 1 },  // grumpy
  { 1, 1, 1, -0.38f, -0.42f, 2, 0, 0, 0, 1, -0.38f, -0.42f, 2, 0, 0, 0, 1 },  // puppy
  { 1, 1.05f, 0, -2, 0, 0.18f, 0, 0, -0.18f, 1, -2, 0, 0.18f, 0, 0, -0.18f, 1 },  // beam
  { 1, 0.96f, 0, -0.20f, 0, 2, 0, 0.52f, 0, 1, -0.20f, 0, 2, 0, 0.52f, 0, 1 },  // sideeye
  { 1, 1, 0, 0.02f, 0.14f, 2, 0, 0, 0.12f, 1, -2, 0, 2, 0, 0, -0.08f, 0.85f },  // skeptic
  { 1, 1.12f, 0, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1 },  // shock
  { 1, 0.95f, 0, -0.26f, 0.14f, 0.44f, -0.10f, 0, 0, 1, -0.26f, 0.14f, 0.44f, -0.10f, 0, 0, 1 },  // squint
  { 1, 0.94f, 0, -0.42f, 0.46f, 0.62f, 0.34f, 0, 0, 1, -0.42f, 0.46f, 0.62f, 0.34f, 0, 0, 1 },  // feline
  { 1, 1, 0, -2, 0, 2, 0, -0.34f, -0.34f, 1.25f, -2, 0, 2, 0, -0.18f, 0.40f, 0.75f },  // derp
  { 0.80f, 1.14f, 0, -2, 0, 2, 0, 0, 0, 1, -2, 0, 2, 0, 0, 0, 1 },  // toon
};

// Unit outlines for the star, plus and heart pupils. Built once at boot from
// the same formulas as POLYS in web/eyes.js.
static float POLY_STAR[10][2], POLY_PLUS[12][2], POLY_HEART[24][2], POLY_PIE[21][2];
static float (*const POLYS[4])[2] = { POLY_STAR, POLY_PLUS, POLY_HEART, POLY_PIE };
static const uint8_t POLY_N[4] = { 10, 12, 24, 21 };

void buildPolys() {
  for (int i = 0; i < 10; i++) {
    float a = -PI / 2 + i * PI / 5, r = (i % 2) ? 0.46f : 1.0f;
    POLY_STAR[i][0] = r * cosf(a); POLY_STAR[i][1] = r * sinf(a);
  }
  const float w = 0.36f;
  const float plus[12][2] = { {-w,-1}, {w,-1}, {w,-w}, {1,-w}, {1,w}, {w,w},
                              {w,1}, {-w,1}, {-w,w}, {-1,w}, {-1,-w}, {-w,-w} };
  memcpy(POLY_PLUS, plus, sizeof plus);
  for (int i = 0; i < 24; i++) {
    float t = i * 2 * PI / 24, s = sinf(t);
    POLY_HEART[i][0] = 16 * s * s * s / 17;
    POLY_HEART[i][1] = -(13 * cosf(t) - 5 * cosf(2 * t) - 2 * cosf(3 * t) - cosf(4 * t)) / 17 - 0.12f;
  }
  // toon pupil: a circle with a slice missing, like a pie
  POLY_PIE[0][0] = POLY_PIE[0][1] = 0;
  for (int i = 0; i < 20; i++) {
    float a = -0.35f + i * (2 * PI - 0.80f) / 19;
    POLY_PIE[i + 1][0] = cosf(a); POLY_PIE[i + 1][1] = sinf(a);
  }
}

// Where row y crosses an outline (even-odd), as [x0, x1] pairs into out.
static int polySpans(float (*pts)[2], int n, float ox, float oy, float sc, float asp,
                     float y, float *out, int maxPairs) {
  float xs[8];
  int k = 0;
  for (int i = 0; i < n && k < 8; i++) {
    const float *p = pts[i], *q = pts[(i + 1) % n];
    float py = oy + p[1] * sc * asp, qy = oy + q[1] * sc * asp;
    if ((py <= y) != (qy <= y)) {
      float px = ox + p[0] * sc, qx = ox + q[0] * sc;
      xs[k++] = px + (y - py) * (qx - px) / (qy - py);
    }
  }
  for (int i = 1; i < k; i++) {   // insertion sort, k is tiny
    float v = xs[i]; int j = i - 1;
    while (j >= 0 && xs[j] > v) { xs[j + 1] = xs[j]; j--; }
    xs[j + 1] = v;
  }
  int m = 0;
  for (int i = 0; i + 1 < k && m < maxPairs; i += 2, m++) { out[2 * m] = xs[i]; out[2 * m + 1] = xs[i + 1]; }
  return m;
}

// sparkle flecks, as fractions of the eye (u toward the nose, v down)
static const float SPARKLES[5][2] = { {-0.55f,-0.35f}, {0.45f,-0.55f}, {-0.35f,0.55f}, {0.60f,0.25f}, {0.05f,-0.75f} };

// Set by drawEye() so the per-eye effects know where to draw
float    fxPx, fxPy, fxRx, fxRy, fxSide;
uint16_t fxBodyC, fxPupC;

// Where each eye and its lids ended up, for the extras. 0 = left, 1 = right.
struct EyeGeo { float ex, ey, rx, ry, open, pivot, lidT, lidTm, cutDepth, cutA, cutSlope; uint16_t acc; };
EyeGeo geo[2];
static int luma565(uint16_t c) { return 2 * (c >> 11 << 3) + 5 * (c >> 5 << 2 & 0xFC) + (c << 3 & 0xF8); }

static uint16_t hue565(float p) {
  return tft.color565((int)(128 + 127 * sinf(p)),
                      (int)(128 + 127 * sinf(p + 2.094f)),
                      (int)(128 + 127 * sinf(p + 4.189f)));
}

// Effects that draw their own pupil instead of the design one
static bool fxReplacesPupil(uint8_t fx) {
  return fx == 2 || fx == 3 || fx == 6 || fx == 7 || fx == 8 ||
         fx == 15 || fx == 16 || fx == 18;
}

void drawEye(int cx, int cy, bool isLeft) {
  float side = isLeft ? 1.0f : -1.0f;   // +1 = toward the nose
  float gx = constrain(eye.gx, -26.0f, 26.0f);
  float gy = constrain(eye.gy, -18.0f, 18.0f);

  // width is capped so the two eyes never merge; tall stretches are fine
  float rx = IRIS_RX * constrain(eye.irX, 0.5f, 1.02f);
  float ry = IRIS_RY * constrain(eye.irY, 0.5f, 1.2f);
  const float *fc = FACES[d_shape], *fe = fc + (isLeft ? 3 : 10);
  rx *= fc[0]; ry *= fc[1];
  if (eye.fx == 17) {   // heartbeat: two quick thumps per cycle
    float a = max(0.0f, sinf(eye.fxP * 3.0f));
    float b = max(0.0f, sinf(eye.fxP * 3.0f - 0.7f));
    float beat = powf(a, 12.0f) + 0.6f * powf(b, 12.0f);
    rx *= 1.0f + 0.06f * beat;
    ry *= 1.0f + 0.06f * beat;
  }
  float ex = cx + gx * 0.35f;
  float ey = cy + gy * 0.35f;
  float bodyAng = -side * EYE_TILT;     // top of each eye leans outward
  float bc = cosf(bodyAng), bs = sinf(bodyAng);

  // Blinking squashes the whole eye toward a point just below its middle
  float open  = 1.0f - 0.94f * constrain(eye.blinkT, 0.0f, 1.0f);
  float pivot = ey + ry * 0.45f;

  // Pupil
  const PupilDef &pd = PUPILS[d_shape];
  float ps  = constrain(eye.pupR, 0.4f, 1.6f) * fe[6];
  float R   = pd.size * rx * ps;
  float prx = R, pry = R * pd.asp;
  float pu = pd.u, pv = pd.v;
  if (eye.fx == 9) { pu = min(0.62f, pu + 0.30f); pv -= 0.10f; }   // derp: cross-eyed
  float ppx = ex + (side * pu + fe[4]) * rx + gx * 0.65f;
  float ppy = ey + (pv + fe[5]) * ry + gy * 0.55f;
  float pext = max(prx, pry) * 1.05f;
  float pc = cosf(side * 0.04f), psn = sinf(side * 0.04f);
  bool drawPupil = !fxReplacesPupil(eye.fx);

  // Shine: a big highlight up and out from the pupil, a small one below it
  float l1x = ppx - 0.26f * rx, l1y = ppy - 0.30f * ry, l1r = 0.14f * rx;
  float l2x = ppx + 0.12f * rx, l2y = ppy + 0.16f * ry, l2r = 0.055f * rx;

  // Colours
  auto mix = [&](uint16_t c) -> uint16_t {
    return (eye.colMix > 0.5f) ? eye.colOvr : blend565(c, eye.colOvr, eye.colMix);
  };
  uint16_t bodyC = mix(d_irisC), hiC = mix(d_hiC);
  uint8_t  style = d_style;
  if (eye.fx == 1)  { bodyC = hue565(eye.fxP * 1.5f + (isLeft ? 0.0f : 0.6f)); style = FIN_SOLID; }
  if (eye.fx == 16) { bodyC = blend565(bodyC, 0x0009, 0.8f); style = FIN_SOLID; }
  if (style == FIN_HOLO && eye.colMix > 0.5f) style = FIN_SOLID;   // a mood colour wins over the rainbow
  uint16_t pupC = isLeft ? d_pupilC : d_pupilC2;
  uint16_t glowMid = blend565(bodyC, hiC, 0.5f);
  float gcy = ey - 0.10f * ry;   // glow centre: a little above the middle

  // Expression lids: a slanted black cut across the top (angry, drowsy)
  // and a flat one along the bottom
  float top = pivot + (ey - ry - pivot) * open;
  float bot = pivot + (ey + ry - pivot) * open;
  float bw  = isLeft ? eye.bwL : eye.bwR;
  float cutDepth = max(0.0f, eye.bwY) * 1.6f + max(0.0f, bw) * 0.9f;
  float cutSlope = max(0.0f, bw) * 0.025f * side;
  float cutA     = top + cutDepth - cutSlope * ex;
  float botCut   = bot - max(0.0f, eye.blinkB - 0.45f * eye.blinkT) * ry * 1.4f;

  // Smile: the bottom lid pushes up in a curve, highest in the middle
  float smile     = constrain(eye.smile, 0.0f, 1.0f);
  float smileBase = bot - smile * ry * 0.45f * open;
  float smileK    = smile * ry * 0.45f * open / (1.69f * rx * rx);   // arc spans the full eye width

  // Face lids: they lift out of the way when his eyes go wide or an effect takes over
  float lift  = (eye.fx != 0) ? 1.5f : constrain((eye.irY - 1.0f) / 0.1f, 0.0f, 1.0f) * 1.5f;
  float lidT  = ey + (fe[0] - lift) * ry, lidTm = fe[1] * side * ry / rx;
  float lidB  = ey + (fe[2] + lift) * ry, lidBm = fe[3] * side * ry / rx;

  int y0 = max(0,     (int)floorf(pivot + (ey - ry - 2 - pivot) * open));
  int y1 = min(H - 1, (int)ceilf (pivot + (ey + ry + 2 - pivot) * open));
  uint32_t nowMs = millis();
  uint32_t glitchSeed = nowMs / 90;
  float holoT = nowMs * 0.0009f + (isLeft ? 0.0f : 0.5f);
  float sparkR[5];
  for (int k = 0; k < 5; k++) sparkR[k] = 1.0f + 2.2f * fabsf(sinf(nowMs * 0.003f + k * 1.7f));
  float pup[6];
  int   npup;

  for (int Y = y0; Y <= y1; Y++) {
    if (Y > botCut) break;
    float sy = pivot + (Y - pivot) / open;
    float bx0, bx1;
    if (!ellSpanCS(ex, ey, rx, ry, bc, bs, sy, bx0, bx1)) continue;

    if (cutDepth > 0.3f || cutSlope != 0.0f) {
      if (fabsf(cutSlope) < 1e-4f) {
        if (Y < cutA) continue;
      } else {
        float xl = (Y - cutA) / cutSlope;
        if (cutSlope > 0) bx1 = min(bx1, xl);
        else              bx0 = max(bx0, xl);
      }
    }
    float lt = sy - lidT, lb = sy - lidB;
    if (fabsf(lidTm) < 1e-4f) { if (lt < 0) continue; }
    else if (lidTm > 0) bx1 = min(bx1, ex + lt / lidTm);
    else                bx0 = max(bx0, ex + lt / lidTm);
    if (fabsf(lidBm) < 1e-4f) { if (lb > 0) continue; }
    else if (lidBm > 0) bx0 = max(bx0, ex + lb / lidBm);
    else                bx1 = min(bx1, ex + lb / lidBm);
    if (bx1 - bx0 < 0.5f) continue;

    // glitch: random bands of rows jump sideways and swap colours
    int  shift = 0;
    bool swapC = false;
    if (eye.fx == 4) {
      uint32_t h = (uint32_t)(Y / 7) * 2654435761u ^ glitchSeed * 40503u;
      h ^= h >> 13;
      if ((h & 7) == 0) { shift = (int)((h >> 4) % 17) - 8; swapC = (h >> 9) & 1; }
    }

    // this row's body colour, by finish
    uint16_t rowBody = bodyC;
    if      (style == FIN_RING) rowBody = hiC;                                   // rim first
    else if (style == FIN_SPLIT && sy > ey + 0.12f * ry) rowBody = hiC;
    else if (style == FIN_STRIPES && ((int)floorf((sy - ey + 900.0f) / 9.0f) & 1)) rowBody = hiC;
    else if (style == FIN_HOLO) rowBody = blend565(hue565(holoT + (sy - ey) / ry * 1.6f), bodyC, 0.25f);
    uint16_t rowPup = pupC;
    if (swapC) { uint16_t t = rowBody; rowBody = rowPup; rowPup = t; }

    // pupil spans on this row
    npup = 0;
    if (drawPupil && sy >= ppy - pext && sy <= ppy + pext) {
      float a0, a1, b0, b1;
      if (pd.kind == 0) {
        if (ellSpanCS(ppx, ppy, prx, pry, pc, psn, sy, a0, a1)) { pup[0] = a0; pup[1] = a1; npup = 1; }
      } else if (pd.kind == 1) {          // donut
        bool o = ellSpanCS(ppx, ppy, prx, pry, 1, 0, sy, a0, a1);
        bool i = ellSpanCS(ppx, ppy, prx * 0.5f, pry * 0.5f, 1, 0, sy, b0, b1);
        if (o && i) { pup[0] = a0; pup[1] = b0; pup[2] = b1; pup[3] = a1; npup = 2; }
        else if (o) { pup[0] = a0; pup[1] = a1; npup = 1; }
      } else if (pd.kind == 2) {          // moon: a circle with a bite out of it
        bool a = circleSpan(ppx, ppy, R, sy, a0, a1);
        bool m = circleSpan(ppx - side * 0.45f * R, ppy - 0.30f * R, 0.80f * R, sy, b0, b1);
        if (a && m) { pup[0] = a0; pup[1] = min(a1, b0); pup[2] = max(a0, b1); pup[3] = a1; npup = 2; }
        else if (a) { pup[0] = a0; pup[1] = a1; npup = 1; }
      } else {
        npup = polySpans(POLYS[pd.poly], POLY_N[pd.poly], ppx, ppy, R, pd.asp, sy, pup, 3);
      }
    }

    auto seg = [&](float a0, float a1) {
      if (a1 - a0 < 0.5f) return;
      // one piece of colour, clipped to this piece of the eye
      auto put = [&](float x0, float x1, uint16_t c) {
        float q0 = max(x0, a0), q1 = min(x1, a1);
        if (q1 - q0 < 0.5f) return;
        int j0 = (int)lroundf(q0) + shift;
        spr.drawFastHLine(j0, Y, max(1, (int)lroundf(q1) + shift - j0), c);
      };
      int i0 = (int)lroundf(a0) + shift, i1 = (int)lroundf(a1) + shift;
      if (eye.fx == 20) {   // rgb split fringes
        spr.drawFastHLine(i0 - 3, Y, i1 - i0, 0xF800);
        spr.drawFastHLine(i0 + 3, Y, i1 - i0, 0x07FF);
      }
      spr.drawFastHLine(i0, Y, i1 - i0, rowBody);

      float x0, x1;
      if (!swapC) {
        if (style == FIN_GLOW) {
          if (fabsf(sy - gcy) < ry * 0.72f && ellSpanCS(ex, gcy, rx * 0.72f, ry * 0.72f, bc, bs, sy, x0, x1)) put(x0, x1, glowMid);
          if (fabsf(sy - gcy) < ry * 0.42f && ellSpanCS(ex, gcy, rx * 0.42f, ry * 0.42f, bc, bs, sy, x0, x1)) put(x0, x1, hiC);
        } else if (style == FIN_RING) {
          if (ellSpanCS(ex, ey, rx * 0.80f, ry * 0.82f, bc, bs, sy, x0, x1)) put(x0, x1, bodyC);
        } else if (style == FIN_SPARKLE) {
          for (int k = 0; k < 5; k++) {
            float fy = ey + SPARKLES[k][1] * ry;
            if (fabsf(sy - fy) >= sparkR[k]) continue;
            if (circleSpan(ex + side * SPARKLES[k][0] * rx, fy, sparkR[k], sy, x0, x1)) put(x0, x1, hiC);
          }
        }
      }
      for (int k = 0; k < npup; k++) put(pup[2 * k], pup[2 * k + 1], rowPup);
      if (drawPupil && !swapC && fc[2] > 0) {
        if (fabsf(sy - l1y) < l1r && circleSpan(l1x, l1y, l1r, sy, x0, x1)) put(x0, x1, TFT_WHITE);
        if (fabsf(sy - l2y) < l2r && circleSpan(l2x, l2y, l2r, sy, x0, x1)) put(x0, x1, TFT_WHITE);
      }
    };

    if (smileK > 1e-6f && Y > smileBase) {
      float h = sqrtf((Y - smileBase) / smileK);
      seg(bx0, min(bx1, ex - h));
      seg(max(bx0, ex + h), bx1);
    } else {
      seg(bx0, bx1);
    }
  }

  geo[isLeft ? 0 : 1] = { ex, ey, rx, ry, open, pivot, lidT, lidTm, cutDepth, cutA, cutSlope,
                          luma565(bodyC) >= luma565(hiC) ? bodyC : hiC };   // the one that shows up on black
  fxPx = ppx;
  fxPy = pivot + (ppy - pivot) * open;
  fxRx = rx;
  fxRy = ry * open;
  fxSide = side;
  fxBodyC = bodyC;
  fxPupC = pupC;
  if (eye.fx != 0 && eye.fx != 5 && eye.fx != 19 && (open > 0.3f || eye.fx == 11)) {
    drawSpecialFX((int)ex, (int)(pivot + (ey - pivot) * open));
  }
}

// ─── Flat shapes for the effects ─────────────────────────
static void fillThickLine(float x0, float y0, float x1, float y1, float w, uint16_t c) {
  float dx = x1 - x0, dy = y1 - y0, len = sqrtf(dx * dx + dy * dy);
  if (len < 0.01f) return;
  float nx = -dy / len * w * 0.5f, ny = dx / len * w * 0.5f;
  spr.fillTriangle((int)(x0 + nx), (int)(y0 + ny), (int)(x1 + nx), (int)(y1 + ny),
                   (int)(x1 - nx), (int)(y1 - ny), c);
  spr.fillTriangle((int)(x0 + nx), (int)(y0 + ny), (int)(x1 - nx), (int)(y1 - ny),
                   (int)(x0 - nx), (int)(y0 - ny), c);
  spr.fillCircle((int)x0, (int)y0, (int)(w * 0.5f), c);
  spr.fillCircle((int)x1, (int)y1, (int)(w * 0.5f), c);
}

static void fillHeart(int x, int y, int r, uint16_t c) {
  spr.fillCircle(x - r / 2, y - r / 4, r / 2 + 1, c);
  spr.fillCircle(x + r / 2, y - r / 4, r / 2 + 1, c);
  spr.fillTriangle(x - r - 1, y - r / 8, x + r + 1, y - r / 8, x, y + r + 2, c);
}

static void fillStar(int x, int y, int r, float rot, uint16_t c) {
  int ir = r * 45 / 100;
  for (int i = 0; i < 5; i++) {
    float a0 = rot - PI / 2 + i * 2 * PI / 5;
    float a1 = a0 + PI / 5, a2 = a0 + 2 * PI / 5;
    int tx = x + (int)(r * cosf(a0)),  ty = y + (int)(r * sinf(a0));
    int ix = x + (int)(ir * cosf(a1)), iy = y + (int)(ir * sinf(a1));
    int nx = x + (int)(r * cosf(a2)),  ny = y + (int)(r * sinf(a2));
    spr.fillTriangle(x, y, tx, ty, ix, iy, c);
    spr.fillTriangle(x, y, ix, iy, nx, ny, c);
  }
}

// A drop: round at the bottom, pointed at the top
static void fillDrop(int x, int y, int r, int tip, uint16_t c) {
  spr.fillCircle(x, y, r, c);
  spr.fillTriangle(x - r, y, x + r, y, x, y - tip, c);
}

static void fillDiamond(int x, int y, int r, uint16_t c) {
  spr.fillTriangle(x - r, y, x + r, y, x, y - r, c);
  spr.fillTriangle(x - r, y, x + r, y, x, y + r, c);
}

// ─── Per-eye special effects ─────────────────────────────
// Same flat style as the eyes: solid shapes in the eye's own colours.
void drawSpecialFX(int cx, int cy) {
  float p  = eye.fxP;
  int   px = (int)fxPx, py = (int)fxPy;
  int   r  = max(4, (int)(fxRx * 0.42f));

  switch (eye.fx) {
    case 2: {   // heart pupils that beat
      float s = 1.0f + 0.15f * max(0.0f, sinf(p * 4.0f));
      fillHeart(px, py, (int)(r * s), 0xF8A6);
      break;
    }
    case 3:     // spinning star pupils
      fillStar(px, py, r * 115 / 100, p * 0.6f * fxSide, 0xFE60);
      break;
    case 6: {   // hypnotic rings sliding inward
      int maxR = (int)(min(fxRx, fxRy) * 0.78f);
      int off  = (int)fmodf(p * 10.0f, 12.0f);
      for (int ring = maxR + 12; ring > 2; ring -= 6) {
        int rr = ring - off;
        if (rr < 2 || rr > maxR) continue;
        spr.fillCircle(cx, cy, rr, ((ring / 6) % 2) ? fxPupC : fxBodyC);
      }
      break;
    }
    case 7: {   // loading spinner
      int head = (int)(p * 8.0f) % 8;
      int dr   = max(3, (int)(fxRx * 0.09f));
      for (int i = 0; i < 8; i++) {
        float a = i * PI / 4 * fxSide - PI / 2;
        int age = (head - i + 8) % 8;
        spr.fillCircle(cx + (int)(fxRx * 0.48f * cosf(a)), cy + (int)(fxRy * 0.48f * sinf(a)),
                       dr, blend565(fxPupC, fxBodyC, age / 8.0f));
      }
      break;
    }
    case 8:     // error: square pupils blinking on and off
      if ((int)(p * 6.0f) % 2 == 0)
        spr.fillRect(px - r * 6 / 10, py - r * 6 / 10, r * 12 / 10, r * 12 / 10, fxPupC);
      break;
    case 10: {  // frost sparkles
      const float SP[3][2] = { { -0.35f, -0.40f }, { 0.30f, -0.10f }, { -0.10f, 0.45f } };
      for (int i = 0; i < 3; i++) {
        int s = 2 + (int)(3.0f * fabsf(sinf(p * 0.8f + i * 2.1f)));
        fillDiamond(cx + (int)(SP[i][0] * fxRx * fxSide), cy + (int)(SP[i][1] * fxRy), s, 0xDFFF);
      }
      break;
    }
    case 11: {  // dream bubbles drifting up
      for (int i = 0; i < 3; i++) {
        float t = fmodf(p * 0.25f + i * 0.33f, 1.0f);
        int by = cy - (int)fxRy - 6 - (int)(t * 34.0f);
        if (by < 2) continue;
        spr.fillCircle(cx - (int)(fxSide * (8 - i * 8)), by, 2 + i, fxBodyC);
      }
      break;
    }
    case 12: {  // a tear running down from the inner corner
      float t = fmodf(p * 0.8f, 1.0f);
      int tx = cx + (int)(fxSide * fxRx * 0.45f);
      int ty = cy + (int)(fxRy * 0.55f) + (int)(t * 46.0f);
      if (ty < H - 6) fillDrop(tx, ty, 5, 12, 0x5D1F);
      break;
    }
    case 15: {  // dead: big X eyes
      int xr = (int)(min(fxRx, fxRy) * 0.5f);
      float w = max(5.0f, xr * 0.45f);
      fillThickLine(cx - xr, cy - xr, cx + xr, cy + xr, w, fxPupC);
      fillThickLine(cx + xr, cy - xr, cx - xr, cy + xr, w, fxPupC);
      break;
    }
    case 16: {  // galaxy: stars orbiting inside a darkened eye
      float lim = min(fxRx, fxRy) * 0.78f;
      for (int i = 0; i < 14; i++) {
        float ang = p * (0.6f + 0.08f * i) * fxSide + i * 2.4f;
        float rad = min(lim, fxRx * (0.10f + 0.05f * i));
        int sx = cx + (int)(rad * cosf(ang));
        int sy = cy + (int)(rad * sinf(ang) * fxRy / fxRx);
        spr.fillCircle(sx, sy, (i % 4 == 0) ? 2 : 1, (i % 3 == 0) ? 0xFFFF : fxPupC);
      }
      break;
    }
    case 18: {  // fire pupils
      float f1 = sinf(p * 9.0f + fxSide), f2 = sinf(p * 11.0f - fxSide);
      int base = py + r / 3;
      fillDrop(px, base,         r * 80 / 100, (int)(r * (2.2f + 0.4f * f1)), 0xF800);
      fillDrop(px, base + r / 8, r * 55 / 100, (int)(r * (1.6f + 0.3f * f2)), 0xFC00);
      fillDrop(px, base + r / 4, r * 30 / 100, r,                             0xFFE0);
      break;
    }
    default:
      break;   // 1, 4, 9, 13, 14, 17 and 20 happen inside drawEye()
  }
}

// ─── Full-screen special effects ─────────────────────────
void drawFXMatrix() {
  // Matrix rain — green characters falling
  spr.fillSprite(TFT_BLACK);
  static uint8_t col[20] = {0};
  static uint32_t lastDrop = 0;
  uint32_t now = millis();
  if (now - lastDrop > 80) {
    lastDrop = now;
    for (int c = 0; c < 20; c++) {
      if (col[c] > 0 || random(5) == 0) {
        if (col[c] < 15) col[c]++;
        else col[c] = 0;
        spr.drawChar(c * 12 + 2, col[c] * 16, (char)('A' + random(26)),
                     0x07E0, TFT_BLACK, 1);
        if (col[c] > 1)
          spr.drawChar(c * 12 + 2, (col[c]-1) * 16, (char)('0' + random(10)),
                       0x0320, TFT_BLACK, 1);
      }
    }
  }
}

void drawFXStarfield() {
  // Stars scrolling — sleep dreamscape
  spr.fillSprite(TFT_BLACK);
  float sp = rarePhase;
  uint32_t s = eyeSeed;
  for (int i = 0; i < 80; i++) {
    s = s * 1664525u + 1013904223u;
    float x = fmodf(((s >> 16) & 0xFF) + sp * 15, 240.0f);
    s = s * 1664525u + 1013904223u;
    float y = (s >> 16) & 0xFF;
    float bright = 0.4f + 0.6f * fabsf(sinf(sp + i));
    uint8_t br = (uint8_t)(bright * 31);
    uint16_t sc = tft.color565(br, br, (uint8_t)(bright * 63));
    spr.fillCircle((int)x % W, (int)y % H, (i % 3 == 0) ? 2 : 1, sc);
  }
  rarePhase += 0.04f;
}

// ════════════════════════════════════════════════════════
// UTILITY
// ════════════════════════════════════════════════════════
void sprFillEllipse(int cx, int cy, int rx, int ry, uint16_t c) {
  if (rx < 1 || ry < 1) return;
  for (int y = -ry; y <= ry; y++) {
    float t = 1.0f - (float)(y*y) / (float)(ry*ry);
    if (t < 0) continue;
    int xw = (int)(rx * sqrtf(t));
    if (xw > 0) spr.drawFastHLine(cx - xw, cy + y, xw * 2, c);
  }
}

void sprDrawEllipse(int cx, int cy, int rx, int ry, uint16_t c) {
  if (rx < 1 || ry < 1) return;
  int steps = max(rx, ry) * 4;
  int px = cx + rx, py = cy;
  for (int i = 1; i <= steps; i++) {
    float a = 2 * PI * i / steps;
    int nx = cx + (int)(rx * cosf(a));
    int ny = cy + (int)(ry * sinf(a));
    spr.drawLine(px, py, nx, ny, c);
    px = nx; py = ny;
  }
}

float lerpF(float a, float b, float t) {
  return a + (b - a) * t;
}

float easeInOut(float t) {
  t = constrain(t, 0.0f, 1.0f);
  return t < 0.5f ? 2*t*t : -1 + (4 - 2*t)*t;
}

uint16_t blend565(uint16_t a, uint16_t b, float t) {
  t = constrain(t, 0.0f, 1.0f);
  uint8_t ar=(a>>11)&0x1F, ag=(a>>5)&0x3F, ab=a&0x1F;
  uint8_t br=(b>>11)&0x1F, bg=(b>>5)&0x3F, bb=b&0x1F;
  return ((uint16_t)((uint8_t)(ar+(br-ar)*t) & 0x1F) << 11) |
         ((uint16_t)((uint8_t)(ag+(bg-ag)*t) & 0x3F) << 5) |
          (uint16_t)((uint8_t)(ab+(bb-ab)*t) & 0x1F);
}

// ─── Backlight ───────────────────────────────────────────
void setBacklight(uint8_t duty) {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcWrite(BL_PIN, duty);
#else
  ledcWrite(BL_CH, duty);
#endif
}

// Dims with the eyes: full while awake, easing down through doze, nearly off
// asleep. Wakes fast, fades slow, so nothing snaps.
void updateBacklight() {
  static float bl = BL_AWAKE;
  float target = BL_AWAKE;
  if (curState == S_DOZE)
    target = BL_AWAKE + (BL_DOZE - BL_AWAKE) * min(1.0f, dozeLevel);
  else if (curState == S_SLEEP || curState == S_DREAMING)
    target = BL_SLEEP;
  float rate = (target > bl) ? 0.25f : 0.02f;
  bl += (target - bl) * (1.0f - powf(1.0f - rate, frameScale));
  setBacklight((uint8_t)constrain(bl, 0.0f, 255.0f));
}

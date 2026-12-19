# starboy diy v2 — hardware design

How the hardware actually works, and why it's built this way. v1 was a
pitch with parts hand-wired to the XIAO on a cut-up perfboard; v2 is a
designed stack: a custom carrier PCB everything solders onto, sensors as
real chips on that board, and a shell modelled in Onshape (editable
features, true solid STEP) instead of a code-generated mesh.

Unofficial fan build inspired by Creature's Starboy (lilguy.net). Not
affiliated, not for sale.

## architecture

```
                 ┌────────────────────────────────────────────┐
   USB-C ───────►│ Seeed XIAO ESP32C3                          │
   (charge +     │  ESP32-C3 · LiPo charger · 3V3 regulator    │
    flashing)    │  U.FL antenna (unused — firmware has no     │
                 │  Wi-Fi/BLE, so the antenna is optional)     │
                 └──┬──────┬──────┬──────┬──────┬─────────────┘
              SPI   │ I2C  │ 1-Wire│ ADC  │ PWM  │ BAT+/BAT-
          ┌─────────▼─┐ ┌──▼───┐ ┌▼────┐ ┌▼────┐ ┌▼───┐ ┌▼──────────────┐
          │ GC9A01    │ │QMI   │ │DS18 │ │MAX  │ │ BL │ │ 402535 LiPo   │
          │ round TFT │ │8658A │ │B20  │ │4467 │ │    │ │ 320mAh, JST-PH│
          │ (the eye) │ │ IMU  │ │temp │ │mic  │ │    │ │ + protection  │
          └───────────┘ └──────┘ └─────┘ └─────┘ └────┘ └───────────────┘
        all of it soldered to one round carrier PCB (Ø40mm + sensor tabs)
```

**Why keep the XIAO instead of a bare ESP32-C3 on the PCB?** The XIAO
already solves the three hardest parts of a tiny wearable: LiPo charging,
USB-C, and a certified antenna path, for $4.90. A bare-chip design saves
~$2 and adds charger IC, USB connector, antenna matching and RF risk.
The carrier PCB is where the design work belongs: sensors, connectors,
pull-ups, decoupling, test points.

**Why QMI8658A instead of MPU-6050?** The genuine MPU-6050 chip is
obsolete (TDK EOL, last-time-buy Jan 2024) and costs ~$19–22 from
legit distributors. The $1.88 GY-521 modules are clone/grey-market
silicon. The QMI8658A is a current part, ~$2 on LCSC, same I2C
shake/tilt job. Firmware driver is register-level (`qmi8658.h`), no
library. Rule for this build: **no sensor over $7** — IMU $1.99,
mic amp $3.23, temp $0.56, mic capsule $0.31.

**Why MAX4467 instead of MAX4466?** Same family; the 4466 bare chip is
SC-70 (2.0×1.25mm, miserable to hand-solder) and isn't stocked on LCSC.
The 4467 is SOT-23-8, LCSC-stocked, and adds a shutdown pin + switched
mic bias. Gain set by resistors to ~50× (RIN 2k, RFB 100k).

## the carrier PCB

`hardware/pcb/` — KiCad schematic + layout, Gerbers, BOM, CPL.
Ø40mm round, 2-layer, 1.0mm, plus two tabs reaching into the star arms:
DS18B20 tab at 144° (temp vent) and mic tab at 288° (sound port), so
both sensors sit at their shell openings instead of sealed inside.

- **XIAO** solders flat on the back by its castellated edge pads *and*
  its underside BAT+/BAT− pads (matching pads on the carrier — pre-tin
  and reflow/hot-air; see `hardware/pcb/README.md`). Copper keepout
  under the XIAO body except intended pads (its underside JTAG grid and
  centre pad would short on exposed copper).
- **Display** pins solder flat to 8 pads at 2.0mm pitch on the front.
  ⚠️ **Waveshare-type round module only** (Ø37.5mm PCB, pin order
  VCC GND DIN CLK CS DC RST BL). The square blue AliExpress module has
  VCC/GND reversed and doesn't fit the pocket. Check the silkscreen on
  the module you actually receive before soldering.
- **Battery** plugs into a JST-PH connector — no more cutting plugs and
  soldering wires to pads. Polarity is silkscreened; still meter-check
  each cell, JST polarity isn't standardised across vendors.
- **No power switch, on purpose.** Charger and load share the XIAO's BAT
  pads, so a switch in the battery line would also block charging.
  Unplug the JST for a hard off; firmware sleep (backlight nearly off,
  shake/noise wake) is the everyday off.
- **Strapping-pin fix:** 10kΩ pull-up on D8/GPIO8 (display SCK). GPIO8
  must be high to enter download mode; the hand-wired v1 could fail to
  flash if the display pulled SCK low at reset.
- Test points for 3V3, GND, BAT+, SDA, SCL, DQ, MIC, INT1, RST.
- RST tied to 3V3 through a 0Ω resistor + test point, so a future GPIO
  reset is a resistor move, not a respin.

## pin map (unchanged from v1 firmware)

| signal | XIAO pin | GPIO | notes |
|---|---|---|---|
| TFT SCK | D8 | 8 | strapping pin — 10k pull-up on carrier |
| TFT MOSI (DIN) | D10 | 10 | |
| TFT CS | D3 | 5 | |
| TFT DC | D6 | 21 | UART0 TX; boot log pulses hit DC, harmless (CS idle) |
| TFT BL | D2 | 4 | PWM dimming for doze/sleep |
| TFT RST | — | — | 3V3 via 0Ω |
| IMU SDA | D4 | 6 | QMI8658A @ 0x6B (SA0=GND), 4.7k pull-up |
| IMU SCL | D5 | 7 | 4.7k pull-up |
| DS18B20 DQ | D7 | 20 | 4.7k pull-up, local power (not parasite) |
| Mic OUT | D1 | 3 | ADC1_CH3, ~1.65V centre, 100Ω + 1nF at ADC |
| D0, D9 | — | 2, 9 | left free (strapping pins) |

## power

- Cell: EEMB 402535, 3.7V 320mAh, protection circuit, ~4h runtime.
  Kept over ~$3.47 uncertified AliExpress cells — it's a lithium cell
  worn on a belt loop.
- Charging: XIAO's built-in charger, 380mA fast ≈ 1.2C for this cell —
  above the usual 1C guidance. Charge where you can see it; unplug if
  it gets warm. (Known compromise of using the XIAO; documented, not
  hidden.)
- 3V3 rail: design to the XIAO regulator's 500mA figure (Seeed's docs
  also say 700mA in one place — 500 is the safe number). Budget: ESP32-C3
  ~75mA avg (no radio in firmware), display+backlight ~30–60mA
  (measure on first build), IMU ~1mA accel-only, mic amp 24µA, DS18B20
  1.5mA during conversion. Comfortable margin.
- No battery-voltage sensing (no spare ADC pin without giving up a
  strapping pin). Serial console says so honestly.

## mechanical stack (front → back)

```
front shell wall / display lip        1.2mm
GC9A01 module (glass + PCB)           5.4mm   Ø37.5 PCB in Ø38.6 pocket
carrier PCB                           1.0mm   Ø40 + sensor tabs
XIAO (over USB-C)                     4.5mm   USB flush to 180° valley wall
battery 402535                        4.3mm   36 × 25.5, foam pad
back shell wall                       3.0mm   medallion dish + engraving
                                     ─────
total                                19.4mm   in a 20.5mm body → 1.1mm slack
```

v1 had 0.2mm slack and didn't count its perfboard. v2 gains slack by
deleting the GY-521 module (~3mm) and perfboard (1.2mm) and putting
sensors on the carrier. Shell: Onshape model (link in CAD/README),
exported STEP is a true solid; STLs for front/back/bezel. Display
module thickness and tab position still need caliper checks on the
physical unit before the final print — listings quote the glass
(Ø32.4), not the board (Ø37.5).

## sensors, honestly

- **Shake/tilt** — QMI8658A accel-only, ±8g, 125Hz, ~17Hz low-pass
  (matches the old MPU6050 21Hz filter the thresholds were tuned on).
  Gyro off: firmware never used it, saves current. Tilt is
  change-from-rest, so hanging on a belt loop doesn't read as tilted.
- **Cold** — DS18B20 TO-92 body sits in the 144° vent hole on its tab,
  thermally isolated from the carrier. Sealed inside it would read
  board heat and the shiver behaviour would never trigger. Firmware
  `tempoffset` calibrates the rest.
- **Loud** — electret capsule at the 288° port, MAX4467 gain ~50×,
  output centred at 1.65V. ESP32-C3 ADC tops out ~2.5V at 11dB
  attenuation, so very loud sounds saturate the counts — fine for
  loud-detection, thresholds are peak-to-peak. Re-tune `set loud`
  after first build (gain differs from the old module's trimmer).
- **Camera** — the reference has a lens; ESP32-C3 can't do gesture
  recognition, so v2 keeps the lens pocket in the shell for looks and
  a future ESP32-S3 spin, but no camera in the BOM. No fake features.

## cost (checked 2026-12-19)

Per star, parts consumed: **~$24–26** electronics+hardware (XIAO $4.90
Seeed, display ~$3.39–4.29 AliExpress, battery $9.99, SMD sensor set
~$5.50, PCB ~$0.60 amortised over 5, keyrings ~$0.45) vs $31.82/star
in v1. Cash to build two stars is ~$70–85 once MOQs and shipping count,
with 3 spare PCBs left over. JLCPCB SMT assembly adds ~$45/order in
fees — not worth it for two stars; hand-solder/hot-air, or assemble
all 5 carriers and keep spares. Full list: BOM.md / BOM.csv.
Prices are listing prices, not checkout-verified; shipping/tariffs extra.

## build + test order

1. Order PCBs (JLCPCB: 2-layer, 1.0mm, qty 5) + LCSC parts + XIAO +
   display + battery. Verify display variant on arrival.
2. Solder carrier: SMD first (QMI8658A LGA needs hot air/reflow),
   then XIAO (BAT pads pre-tinned), display flat, JST, DS18B20, mic.
3. Flash `firmware/hardware_test` — screen, backlight, I2C scan
   (expect 0x6b), gravity ~9.8, temp, mic idle ~2048. Fix before
   closing the shell; every FAIL line says what to check.
4. Flash main firmware, tune with the serial console (`debug on`,
   `set loud`, `set tempoffset`), dry-fit stack, then close shell.
5. Print/finish shell per BUILD.md (PETG, sand, primer, chrome —
   outside only; chrome paint can shield RF, another reason the
   antenna stays optional).

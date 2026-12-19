# starboy-diy v2 carrier PCB

Custom carrier board that turns the pitch into hardware: a Seeed XIAO
ESP32-C3, a round GC9A01 display, a QMI8658A IMU, a MAX4467 mic preamp
with electret capsule, and a DS18B20 temperature sensor, all on one
Ø40mm round PCB with two sensor tabs. No perfboard, no flying wires,
no custom PCB-less wiring loom.

**Status: designed and routed in KiCad 7, DRC/ERC checked headless
(see below), NOT ordered, NOT hardware-tested.** Nothing here has been
fabbed yet; treat first spin as a prototype.

## Board spec

| Item | Value |
|---|---|
| Outline | Ø40mm circle (r=20) + two tabs, width 10mm, rounded ends, tip at r≈27 |
| Tabs | 144° = DS18B20 temp vent, 288° = mic port (angles from front, 0° = +X keyring, 180° = USB) |
| Layers / thickness | 2-layer, **1.0mm** (order this thickness, not 1.6) |
| Front (F.Cu) | display solder tab (J1), DS18B20 + mic capsule bodies |
| Back (B.Cu) | XIAO module, QMI8658A, MAX4467, JST battery, all 0603 passives, test points |
| Mounting | 3× M2 NPTH Ø2.2 at r=17.5, angles 36° / 90° / 265° |
| Tracks | power 0.5mm (tapered to 0.3mm into LGA/SOT pads), signal 0.25mm, clearance 0.15mm |
| Ground | pour both sides, full pad connection (no thermal relief — use a hot iron / preheat for GND pads), stitching vias |
| Vias | Ø0.6 / Ø0.3 drill, tented |

## Pin map (firmware unchanged)

| Function | XIAO pin | GPIO | Notes |
|---|---|---|---|
| Display DIN | D10 | 10 | SPI MOSI |
| Display CLK | D8 | 8 | SPI SCK; 10k pull-up (GPIO8 strapping, must be high at boot) |
| Display CS | D3 | 5 | |
| Display DC | D6 | 21 | |
| Display BL | D2 | 4 | backlight |
| Display RST | — | — | tied to 3V3 via 0Ω (R5) + test point; remove R5 to drive RST from a spare GPIO |
| IMU SDA | D4 | 6 | I2C, 4.7k pull-up |
| IMU SCL | D5 | 7 | I2C, 4.7k pull-up |
| Temp DQ | D7 | 20 | 1-Wire, 4.7k pull-up |
| Mic ADC | D1 | 3 | MAX4467 OUT via 100Ω + 1nF |
| Spare | D0, D9 | 2, 9 | test points only |

QMI8658A (U2): I2C address **0x6B** (SA0=GND, CS=3V3 selects I2C mode).
INT1/INT2 go to test points only — poll, or wire INT1 to D0/D9 with a
jumper wire if firmware wants interrupts later. SDx/SCx/RESV are NC
(float, per datasheet). Silkscreen marks pin 1 and the axis note
"IMU X=E Y=N (front view)": with the board front facing you and USB
west, IMU +X points east (keyring) and +Y north; firmware axis mapping
must account for the chip being on the back side — verify sign flips
against the QMI8658A datasheet axis drawing before trusting tilt/shake
directions.

## Circuits

**Display J1** — 8 pads, 2.0mm pitch (PH2.0 solder tab), pin 1 = VCC
north, then GND DIN CLK CS DC RST BL. **Waveshare-type round GC9A01
module ONLY.** The common square AliExpress variant has reversed
VCC/GND and will be destroyed / destroy the board. Silkscreen says
"WAVESHARE PINOUT - CHECK MODULE" — check yours with a multimeter
before soldering, every time.

**Mic preamp U3 MAX4467** — gain = 1 + RFB/RIN = 1 + 100k/2k = **51
(34dB)**, AC only: C8 (1µF) in series with RIN blocks DC gain so the
output sits at the IN+ bias point (1M/1M divider = 1.65V). MIC_BIAS
feeds the capsule through 2.2k; capsule AC-couples through 10nF into
IN+. 100pF across RFB sets a ~15.9kHz pole; the MAX4467's 200kHz
gain-bandwidth at gain 51 gives roughly 4kHz audio bandwidth — fine
for loud-sound/shake-style detection, not hi-fi. If firmware wants
more bandwidth, drop RFB to 47k (gain ≈ 24.5). SHDN is tied to GND
(enabled; the MAX4467 shutdown is active-high).

**Battery J2** — JST-PH 2-pin, pin 1 = BAT+, pin 2 = BAT−/GND,
silkscreened "+ −". **There is deliberately no power switch**: a
switch in series with BAT+ would block USB charging through the
XIAO's charger. Off = unplug the JST. BAT+ also routes to the XIAO
underside BAT+ pad; BAT− to its BAT− pad / GND.

**XIAO U1** — castellated SMD lands from Seeed's official
XIAO-ESP32-C3 footprint geometry, USB toward −X with the USB edge at
x≈−20.5 (just past the carrier edge so a plug fits in the shell
valley), D0–D6 row north, 5V/GND/3V3/D10/D9/D8/D7 row south.
Underside BAT pads: pad 22 = BAT− (8.25mm from USB edge), pad 21 =
BAT+ (10.16mm), offset toward the D0–D6 edge — verified against the
official footprint. The JTAG pads (15–20) are **omitted** and there
is a copper keepout (no vias, no pour) under the module body so the
JTAG grid and centre pad cannot short. There is also an antenna
keepout (no tracks/vias/pour, both layers) east of the module far
end — keep battery metal and shell screws out of that rectangle too.

## Assembly order

1. **Reflow / hot-air the back side first**: QMI8658A LGA (hot air or
   reflow plate; hand-ironing an LGA-14 at 0.5mm pitch is miserable),
   MAX4467, 0603s. Check QMI pin-1 dot against silkscreen.
2. **Pre-tin the XIAO BAT pads** (both the module underside pads and
   the carrier pads), then solder the XIAO castellations. The BAT
   joints are hidden under the module — verify BAT+/GND continuity
   and no BAT+–GND short *before* connecting a battery. A short here
   is a LiPo short.
3. JST-PH connector (back), test points need nothing.
4. **Front side last**: DS18B20 (flat side outward toward the vent —
   verify pin order GND/DQ/VDD against your part's marking), mic
   capsule (+ pad silkscreened), then the display module soldered
   flat onto J1. Display last because it covers the front and makes
   rework underneath impossible.
5. First power-up on USB with **no battery**: check 3V3, then I2C
   scan (expect 0x6B), then 1-Wire, then mic ADC noise floor, then
   display. Only then plug in the battery.

## Test points (all B.Cu, Ø1.0, labelled)

3V3, GND, BAT+, SDA, SCL, DQ, MIC (ADC node), INT1, INT2, RST,
D0, D9, 5V.

## Ordering (JLCPCB)

Upload `gerbers/` as a zip. Settings: **2 layers, 1.0mm thickness**,
qty 5, HASL (lead-free) is fine, ENIG if you want flatter LGA/display
pads and don't mind the cost. Default solder mask colour, tented
vias, no impedance control, no castellated holes needed (the XIAO
lands that reach the board edge are ordinary pads clipped by the
outline — see deviations). `BOM.csv` lists LCSC numbers where known
(QMI8658A C3021082, MAX4467 C490742, capsule C233905, DS18B20
C376006); 0603 passives are generic — pick basic parts. `CPL.csv` is
the placement file if you ever use assembly service; **verify CPL
rotations against the renders before submitting an assembly order**
(bottom-side rotation conventions differ between fabs).

## Regenerating / checking

```sh
python3 tools/generate.py   # schematic, PCB, BOM, CPL (~75s: autorouter)
bash tools/export.sh        # check reports, gerbers, drill, renders
```

`tools/generate.py` is the reproducible source: design tables at the
top drive the custom symbol/footprint libraries, the label-driven
schematic, placement, and a grid A* autorouter (0.1mm grid, two
layers, analogue/SPI separation penalties, hand-placed escape stubs
for pads a sequential router walls off). KiCad files are the source
of truth once generated — edit in KiCad if you prefer, but then the
generator no longer matches.

**DRC/ERC caveat:** KiCad 7.0's `kicad-cli` has no `pcb drc` /
`sch erc` subcommands (those arrived in KiCad 8), so `drc.rpt` /
`erc.rpt` are produced by `tools/check.py`: pcbnew connectivity with
pours filled (unconnected count), exact geometry clearance checks
(pads/tracks/vias per layer, copper-to-edge), net-by-net pad
inventory vs the design table, and schematic label / pin-type rules.
Open the project in the KiCad GUI and run DRC/ERC there before
ordering — the headless report is a substitute, not a replacement.

**Current check results** (2026-12-19, `tools/check.py` + KiCad's own
DRC engine via `WriteDRCReport`, full text in `drc-full.rpt`):
DRC-lite **0 errors** (minimum different-net clearance 0.150mm,
0 unconnected items, every net's pad inventory matches the design
table), ERC-lite **0 errors**. The full KiCad DRC engine reports
6 error-severity items, all intentional/justified: 2× copper-edge
clearance at the XIAO D0/5V castellated pads (deviation 3 below) and
4× courtyard overlaps (R10 vs U1/U3, C10 vs R7, R5 vs J2 — 0603
courtyards overlap module courtyards; all pads clear by >= 0.15mm,
hand assembly unaffected). Remaining warnings are silkscreen
overlap/over-copper, silk edge clipping, and library-footprint
notices for the custom/system libs — cosmetic, no electrical impact.
Board: 1007 track segments, 78 vias (61 routed + 17 GND stitching),
outline bbox 42.79 x 45.92mm.

## Known risks / verify before ordering

- **Display variant pinout** (above) — the single easiest way to kill
  this board.
- **XIAO BAT pad soldering** — hidden joints, LiPo short risk.
- **QMI8658A LGA hand-soldering** — reflow/hot-air strongly advised;
  land pattern is from the datasheet (p.83) with toe extended ~0.1mm.
- **Mic capsule pin spacing/polarity** — footprint assumes Ø6 capsule,
  pins 2.54mm apart, pin 1 = +. The GMI6027P-2C44DB drawing was not
  in the reference set; verify against the LCSC listing/datasheet and
  adjust `Electret_6mm_TH` if needed.
- **DS18B20 pin order** — footprint assumes TO-92 flat-side order
  GND/DQ/VDD with flat side outward; verify UMW part marking.
- **JST-PH pin 1** — footprint is KiCad's B2B-PH-K; confirm your
  battery lead polarity with a meter before first plug-in regardless
  of silkscreen.
- **Antenna keepout** — shell/battery metal over the keepout
  rectangle east of the XIAO will detune Wi-Fi/BLE.
- **Battery placement** — JST and QMI/passives are on the back;
  the pouch cell needs foam/standoff so it doesn't press on the
  connector or short against test points.

## Deviations from the locked spec (and why)

1. **Mounting holes at 36°/90°/265°**, not 36°/180°/252°: a hole at
   180°, r=17.5 sits directly under the XIAO module/USB and could
   never take a screw; 252° collided with mic-preamp passives.
2. **No thermal isolation slot** in the temp tab: DQ, 3V3 and GND
   cannot all cross the two slot bridges with 0.15mm clearance
   (routing + DRC both failed with the slot). Spec allowed the slot
   only "if routable without breaking DRC". The sensor is still on
   a tab away from the XIAO/display heat; expect a small positive
   offset when the display backlight is on.
3. **XIAO D0/5V castellated pads reach the board edge** (copper-edge
   clearance < 0.3mm at those two pads, flagged as warnings in
   `drc.rpt`): consequence of USB edge at x≈−20.5 on a Ø40 carrier.
   The pads are mostly on-board and solderable; the fab will mill
   through the pad corners. This is intentional, not a short risk.
4. **Power tracks taper to 0.3mm** into QMI LGA / SOT-23-8 pads:
   a 0.5mm track cannot clear adjacent pads at 0.5/0.65mm pitch.
   Main power runs are 0.5mm.
5. **INT2 test point added** (spec listed INT1 in the test-point
   list but also specified INT2 = testpoint on the pinout).

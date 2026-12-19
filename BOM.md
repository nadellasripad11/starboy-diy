# bill of materials

everything to build **one** star (v2, custom carrier pcb). prices checked 2026-12-19, listing prices not checkout-verified.

**parts that end up in the star: ~$26.43**
**actually ordering one: ~$42-48 delivered** (pcbs come in 5s, minimum quantities, shipping)

| part | qty in star | cost/star | where | notes |
|------|-----|-------|-------|-------|
| seeed xiao esp32c3 | 1 | $4.99 | seeed / aliexpress bundle | built-in lipo charger. aliexpress is ~$8.81 but bundles into free choice shipping |
| gc9a01 1.28" round tft | 1 | ~$3.84 | aliexpress choice | **waveshare-type round module only** (ø37.5 pcb, vcc gnd din clk cs dc rst bl). the square blue variant has vcc/gnd reversed and doesn't fit |
| eemb 402535 3.7v 320mah lipo | 1 | $9.99 | amazon | certified cell with protection. cheaper cells exist, not worth it on a belt loop |
| carrier pcb | 1 of 5 | ~$0.60 | jlcpcb | ø40mm round + sensor tabs, 2-layer 1.0mm, gerbers in hardware/pcb/gerbers. 5 boards ~$3 |
| qmi8658a imu | 1 | $1.99 | lcsc C3021082 | shake + tilt. genuine mpu-6050 is ~$19-22 and obsolete, that's why this exists |
| max4467 mic amp | 1 | $3.23 | lcsc C490742 | loud sound. max4466 bare chip is sc-70, miserable to solder |
| ds18b20 to-92 | 1 | $0.58 | lcsc C376006 | cold detection, sits in the vent on a pcb tab |
| electret mic capsule ø6 | 1 | $0.31 | lcsc C233905 | at the sound port tab |
| jst-ph 2pin socket | 1 | $0.05 | lcsc | battery plugs in, no cut wires |
| resistors/caps 0603 | ~21 | ~$0.40 | lcsc | pull-ups, decoupling, mic gain. exact list in hardware/pcb/BOM.csv |
| keyring + split ring | 1 | ~$0.45 | aliexpress choice | packs of 10 |
| m2 self-tapping screws | 3 | ~$0.10 | lcsc / aliexpress | clamp back plate + carrier pcb into the shell bosses (pilot ø1.7, bosses end at pcb back face). m2x16 reaches from back plate through pcb into boss; verify length on first dry fit |
| | | **~$26.43** | | |

no sensor over $7 — that was the rule, and all of them are way under it.

## cheapest way to actually order one

shipping from 5 stores kills a single build. consolidate to 3 orders, only one with a shipping fee:

1. **jlcpcb + lcsc combined shipment** — 5 carrier pcbs + all the chips/passives in one box (~$10 parts + ~$8-15 slow shipping). lcsc lets you combine an lcsc order with a jlcpcb order into a single shipment.
2. **aliexpress choice bundle** — display + xiao + keyrings, free shipping over $10. you pay more for the xiao there (~$8.81 vs $4.99) but kill the seeed shipping fee, net win.
3. **amazon** — eemb battery $9.99, free with prime or bundled over $35.

jlcpcb smt assembly adds ~$45/order in fees — not worth it for one star. hand-solder / hot-air the board (qmi8658a lga needs hot air or reflow).

## not included

- filament + plastic primer + chrome paint: ~$28.25 shared, lasts many stars
- tools: soldering iron, hot air, solder, flush cutters, multimeter, usb-c cable, 3d printer

## before ordering, verify

- display listing is the round waveshare-type module, not square
- mic capsule pin spacing/polarity against the footprint (assumes 2.54mm, pin1 = +)
- battery jst polarity with a multimeter when it arrives
- run drc/erc in kicad gui once (headless checks are 0 errors, gui is the final word)

hardware design + why each part: [HARDWARE.md](HARDWARE.md)

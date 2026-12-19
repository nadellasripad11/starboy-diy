# bill of materials

everything to build **one** star (v2, custom carrier pcb). prices checked 2026-12-19, listing prices not checkout-verified. full order list with links: [`BOM.csv`](BOM.csv).

**parts in the star: ~$36**
**ordering one: $75.82 delivered** (pcbs come in 5s, minimum quantities, spares, shipping)
**tools for a first build: $75.61** — total $151.43

| part | qty ordered | cost | where | notes |
|------|-------------|------|-------|-------|
| seeed xiao esp32c3 | 1 | $4.90 | seeed studio | built-in lipo charger |
| waveshare 1.28" round lcd 19192 | 1 | $14.99 | robotshop | genuine module only, ph2.0 pin order vcc gnd din clk cs dc rst bl. cheap round clones have reversed power pins and a different connector — they do not fit the carrier |
| easylander 402535 3.7v 320mah lipo | 1 | $8.69 | aliexpress | variant "402535 2.0 2pin rb" only, jst-ph 2.0, free shipping. meter-check polarity when it arrives |
| carrier pcb | 5 | $3.00 | jlcpcb | ø40mm round + sensor tabs, 2-layer 1.0mm, gerbers in hardware/pcb/gerbers |
| qmi8658a imu | 2 | $4.00 | lcsc C3021082 | 1 used + 1 spare. shake + tilt. genuine mpu-6050 is ~$19-22 and obsolete, that's why this exists |
| max4467 mic amp | 2 | $5.68 | lcsc C490742 | 1 used + 1 spare. loud sound. max4466 bare chip is sc-70, miserable to solder |
| ds18b20 to-92 | 2 | $1.12 | lcsc C376006 | 1 used + 1 spare. cold detection, sits in the vent on a pcb tab |
| electret mic capsule ø6 | 5 | $1.58 | lcsc C233905 | moq 5, at the sound port tab |
| jst-ph 2pin socket | 20 | $0.63 | lcsc C131337 | moq 20. battery plugs in, no cut wires |
| resistors/caps 0603 | 8 + 6 values ×100 | $4.50 | lcsc | pull-ups, decoupling, mic gain. exact list in BOM.csv |
| m2x16 self-tapping screws | 100 | $0.40 | lcsc | 3 used, clamp back plate + carrier pcb into the shell bosses (pilot ø1.7, bosses end at pcb back face). verify length on first dry fit |
| split key rings 30mm | 1 pack | $2.33 | aliexpress | keyring through star point |
| shipping | - | $24.00 | lcsc/jlcpcb + robotshop + seeed | battery and tools ship free |
| | | **$75.82** | | |

no sensor over $7 — that was the rule, and all of them are way under it.

## tools (first build only)

the qmi8658a is lga-14 with pads underneath — it cannot be iron-soldered, it needs a hot plate / hot air and solder paste (or jlcpcb smt assembly, not included above).

| tool | cost | where |
|------|------|-------|
| mhp30-style mini hot plate | $19.89 | aliexpress |
| solder paste | $5.73 | aliexpress |
| fnirsi hs-01 usb-c iron kit | $32.99 | aliexpress |
| esd tweezers | $3.36 | aliexpress |
| flush cutters | $3.75 | aliexpress |
| aneng m129 multimeter | $9.89 | aliexpress |
| | **$75.61** | |

not included: filament + plastic primer + chrome paint (shared across many stars), 65w usb-c pd supply for the hot plate, usb-c cable, 3d printer access.

## before ordering, verify

- display is the genuine waveshare 19192, not a cheap clone
- battery variant is the jst-ph 2.0 one, and polarity with a multimeter when it arrives
- mic capsule polarity against the footprint (pitch 2.54mm confirmed, pin1 = + not datasheet-confirmed)
- run drc/erc in kicad gui once (headless checks are 0 errors, gui is the final word)

hardware design + why each part: [HARDWARE.md](HARDWARE.md)

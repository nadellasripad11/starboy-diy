# 1. get the parts

← [guide](README.md) · next: [print the shell](02-print-the-shell.md) →

everything is in [BOM.md](../BOM.md) with links. one star is about **$36** in parts, or **~$76 delivered** for your first build once shipping, spares and minimum quantities are counted (the boards come in fives). tools are extra if you don't own any — see the tools section in [BOM.md](../BOM.md).

## three orders

shipping from lots of stores adds up, so it's split into three:

1. **jlcpcb + lcsc, shipped together.** the carrier boards, all the chips, tiny resistors/capacitors and the screws in one box.
2. **seeed + robotshop.** the xiao direct from seeed, the screen is the genuine waveshare module from robotshop. don't substitute cheap clones for either — the xiao's charger matters, and clone screens have reversed power pins and a different connector, they do not fit the carrier.
3. **aliexpress.** the battery and the keyrings.

## the carrier board (jlcpcb)

zip up the [`hardware/pcb/gerbers/`](../hardware/pcb/gerbers/) folder and upload it. change these settings, leave the rest default:

| setting | value |
|---------|-------|
| layers | 2 |
| **pcb thickness** | **1.0mm** (not the default 1.6, or nothing fits) |
| quantity | 5 |
| surface finish | hasl lead-free is fine. enig makes the tiny sensor pads flatter and easier to solder |

## the chips and small parts (lcsc)

| part | lcsc | what it does |
|------|------|--------------|
| qmi8658a | C3021082 | feels shaking and tilting |
| max4467 | C490742 | amplifies the mic |
| electret mic capsule ø6mm | C233905 | hears loud sounds |
| ds18b20 (to-92) | C376006 | feels the cold |
| jst-ph 2-pin socket | | the battery plugs in here |
| 0603 resistors and capacitors | | pull-ups, filtering, mic gain. exact values in [`hardware/pcb/BOM.csv`](../hardware/pcb/BOM.csv) |

order a few spares of the 0603 parts. they're tiny and they will escape the tweezers.

## everything else

| part | what it does | look for |
|------|--------------|----------|
| seeed xiao esp32c3 | the brain, and it charges the battery over usb-c | the real seeed board, the charger matters |
| waveshare 1.28" round lcd (19192) | his face | **genuine waveshare module only**: a round board ø37.5mm, ph2.0 connector, pins in the order vcc gnd din clk cs dc rst bl. cheap round clones have reversed power pins and do not fit |
| easylander 402535 320mah lipo | the battery | aliexpress, variant "402535 2.0 2pin rb" only — jst-ph 2.0 plug, red +, black −, built-in protection. check polarity with a meter before plugging in |
| 3× m2 × 16mm self-tapping screws | hold the back plate and the board in the shell | self-tapping, for plastic. they bite into the 1.7mm holes in the front half's bosses |
| petg filament, primer, chrome spray | the shell | any filament color, it gets painted |
| split ring + keyring | | |
| kapton tape, thin foam tape | insulation, and stops the battery rattling | |

## when it arrives

- **the screen:** check the pin labels printed on its board match **vcc gnd din clk cs dc rst bl** in that order. if they don't, don't use it with this board.
- **the battery:** measure it with calipers. the stack has about 1mm to spare, so a thicker cell won't fit.

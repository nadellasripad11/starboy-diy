# 1. get the parts

← [guide](README.md) · next: [print the shell](02-print-the-shell.md) →

everything is in [BOM.md](../BOM.md) with links. one star is about **$26.50** in parts, or **$42–48** for your first build once shipping and minimum quantities are counted (the boards come in fives).

## three orders

shipping from lots of stores adds up, so it's split into three:

1. **jlcpcb + lcsc, shipped together.** the carrier boards and all the chips and tiny resistors/capacitors in one box.
2. **aliexpress choice.** the xiao, the screen, the keyrings and the screws, free shipping over $10.
3. **amazon.** the battery.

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
| gc9a01 1.28" round screen | his face | **round waveshare-style module only**: a round board ø37.5mm, pins in the order vcc gnd din clk cs dc rst bl |
| eemb 402535 320mah lipo | the battery | 25.5 × 36 × 4.3mm or smaller, protection circuit, jst-ph plug |
| 3× m2 × 14mm self-tapping screws | hold the back plate and the board in the shell | self-tapping, for plastic. they bite into the 1.7mm holes in the front half's bosses |
| petg filament, primer, chrome spray | the shell | any filament color, it gets painted |
| split ring + keyring | | |
| kapton tape, thin foam tape | insulation, and stops the battery rattling | |

## when it arrives

- **the screen:** check the pin labels printed on its board match **vcc gnd din clk cs dc rst bl** in that order. if they don't, don't use it with this board.
- **the battery:** measure it with calipers. the stack has about 1mm to spare, so a thicker cell won't fit.

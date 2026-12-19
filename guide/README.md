# build your own starboy, by hand

this guide takes you from a pile of parts to a working star on your keychain. everything solders onto one small round circuit board (the **carrier pcb**) that you order ready-made from jlcpcb, so there's no loose wiring. you need a 3d printer, a soldering iron, a hot-air station or reflow plate for one tiny chip, and a weekend.

> **v2, not built yet.** this is the v2 design: custom carrier pcb, bare sensor chips, shell in onshape. none of it has been assembled yet, so treat the first build as a prototype and expect to adjust things.

<p align="center"><img src="../images/render_front.png" width="46%" alt="the finished black chrome star with its round screen and a keyring through its point"></p>

## the steps

| # | step | time | you'll need |
|---|------|------|-------------|
| 1 | [get the parts](01-get-the-parts.md) | 10 min to order, 1–3 weeks to arrive | the parts list |
| 2 | [print the shell](02-print-the-shell.md) | ~6 h of printing | 3d printer, petg |
| 3 | [sand and chrome it](03-sand-and-chrome.md) | 1 h of work, a day of drying | sandpaper, primer, chrome spray |
| 4 | [check the parts and the bare board](04-test-the-parts.md) | 20 min | multimeter, magnifier |
| 5 | [build the carrier board](05-wire-it.md) | 2–3 h | soldering iron, hot air or reflow plate, solder paste, flux |
| 6 | [flash the firmware](06-flash-the-firmware.md) | 10 min | chrome or edge, usb-c cable |
| 7 | [put it all together](07-put-it-together.md) | 1 h | 3× m2 × 14mm screws, kapton tape, foam tape |
| 8 | [tune him](08-tune-him.md) | 15 min | the serial monitor |
| ? | [when something's wrong](09-troubleshooting.md) | | |

do them in order. step 4 is the one people skip, and it's the one that stops you soldering a screen that kills the board.

## tools

- 3d printer that can print petg (0.4mm nozzle is fine)
- soldering iron with a fine tip, thin solder (0.5–0.8mm), flux
- **hot-air station or a small reflow plate** plus solder paste. the motion sensor is a tiny chip with no legs (0.5mm pad spacing) and can't be done with an iron
- multimeter (polarity and short checks, don't skip them)
- fine tweezers and a magnifier or loupe
- flush cutters, a hobby knife
- sandpaper: 400, 800 and 1500 grit
- a usb-c cable that carries data, not just power

## before you start

- **only the round waveshare-style screen fits.** the common square blue gc9a01 module has power and ground swapped, so soldering it to this board destroys it. step 4 shows how to check.
- **the battery plugs in, it doesn't get soldered.** but jst plugs don't have a standard polarity, so meter every battery before the first plug-in.
- **there's no power switch.** a switch would also block charging. to turn him fully off, unplug the battery.
- **lithium batteries are not a toy.** don't puncture or squash the cell, and charge it where you can see it the first few times.

## what's in the rest of the repo

- [`hardware/pcb/`](../hardware/pcb/) the carrier pcb: kicad files, gerbers to order it, its own parts list, and the full assembly notes
- [`HARDWARE.md`](../HARDWARE.md) how the hardware works and why each part was picked
- [`CAD/`](../CAD/) a link to the shell in onshape (the files in `stl/` are the old v1 shell)
- [`firmware/`](../firmware/) the code that runs on the star, plus a hardware test sketch
- [`BOM.md`](../BOM.md) the parts list with prices and links

stuck? open an [issue](https://github.com/nadellasripad11/starboy-diy/issues) with a photo and i'll help.

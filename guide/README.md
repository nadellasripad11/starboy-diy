# build your own starboy, by hand

this guide takes you from a pile of parts to a working star on your keychain. no custom circuit board, no special machines: a 3d printer, a soldering iron and a weekend.

<p align="center"><img src="../images/render_front.png" width="46%" alt="the finished black chrome star with its round screen and a keyring through its point"></p>

## the steps

| # | step | time | you'll need |
|---|------|------|-------------|
| 1 | [get the parts](01-get-the-parts.md) | 10 min to order, 1–3 weeks to arrive | the parts list |
| 2 | [print the shell](02-print-the-shell.md) | ~6 h of printing | 3d printer, petg |
| 3 | [sand and chrome it](03-sand-and-chrome.md) | 1 h of work, a day of drying | sandpaper, primer, chrome spray |
| 4 | [test every part before soldering](04-test-the-parts.md) | 30 min | breadboard, jumper wires, usb-c cable |
| 5 | [wire it up](05-wire-it.md) | 2–3 h | soldering iron, 30awg wire, prototype board |
| 6 | [flash the firmware](06-flash-the-firmware.md) | 20 min | a computer with the arduino ide |
| 7 | [put it all together](07-put-it-together.md) | 1 h | glue, kapton tape |
| 8 | [tune him](08-tune-him.md) | 15 min | the serial monitor |
| ? | [when something's wrong](09-troubleshooting.md) | | |

do them in order. step 4 is the one people skip, and it's the one that saves you from desoldering everything later.

## tools

- 3d printer that can print petg (0.4mm nozzle is fine)
- soldering iron with a fine tip, thin solder (0.5–0.8mm), flux
- multimeter (you'll use it to check the battery's polarity, don't skip this)
- flush cutters, tweezers, a hobby knife
- sandpaper: 400, 800 and 1500 grit
- a usb-c cable that carries data, not just power
- a breadboard and a few jumper wires for testing

## before you start

- **depth is tight.** the inside of the shell has about 12mm of room front to back, and the parts stacked together use almost all of it. measure your battery and mpu6050 board when they arrive, and dry-fit before gluing anything.
- **leave the headers off.** the display and the mpu6050 often come with pin headers. don't solder them on: they make the boards ~8mm taller and nothing will fit.
- **lithium batteries are not a toy.** check polarity before soldering, don't puncture or squash the cell, and charge it where you can see it the first few times.

## what's in the rest of the repo

- [`stl/`](../stl/) the print-ready shell files
- [`CAD/`](../CAD/) the 3d model
- [`firmware/`](../firmware/) the code that runs on the star, plus a hardware test sketch
- [`BOM.md`](../BOM.md) the parts list with prices and links
- [`BUILD.md`](../BUILD.md) the engineering notes: fit numbers, feature angles, print settings

stuck? open an [issue](https://github.com/nadellasripad11/starboy-diy/issues) with a photo and i'll help.

<img src="images/social_preview.png" alt="starboy diy: a chrome star keychain with a round screen for an eye">

# starboy diy

[![tests](https://github.com/nadellasripad11/starboy-diy/actions/workflows/tests.yml/badge.svg)](https://github.com/nadellasripad11/starboy-diy/actions/workflows/tests.yml) [![firmware](https://github.com/nadellasripad11/starboy-diy/actions/workflows/firmware.yml/badge.svg)](https://github.com/nadellasripad11/starboy-diy/actions/workflows/firmware.yml) [![license: MIT](https://img.shields.io/badge/license-MIT-2a6fdb.svg)](LICENSE) [![share on x](https://img.shields.io/badge/share%20on%20x-000000?logo=x&logoColor=white)](https://twitter.com/intent/tweet?text=i%20found%20a%20pocket%20pet%20you%20build%20by%20hand%3A%20a%20chrome%20star%20keychain%20with%20a%20round-screen%20eye%20that%20gets%20dizzy%2C%20shivers%20and%20panics.%20open%20source%2C%20esp32-c3&url=https%3A%2F%2Fgithub.com%2Fnadellasripad11%2Fstarboy-diy&hashtags=esp32%2C3dprinting%2Copensource)

an **esp32-c3 diy virtual pet keychain**: a 3d printed chrome star with a little round screen for an eye. shake him and he gets dizzy, take him somewhere cold and he shivers, yell and he panics, walk and he counts your steps. leave him alone and he falls asleep.

| | |
|-|-|
| **status** | software done and tested on every push · hardware designed, **not built yet** |
| **skill level** | intermediate to advanced: fine-pitch smd soldering, one chip needs hot air or a reflow plate |
| **soldering** | yes, about 2–3 h on the carrier pcb |
| **cost** | ~$36 of parts in one star · $75.82 to order one delivered (pcb minimums, spares, shipping) · tools extra |
| **time** | a weekend of building, plus 1–3 weeks for parts to arrive |

**[try him live](https://starboy-diy.nadellasripad11.workers.dev/)** · **[build your own](guide/)** · **[install the firmware](https://starboy-diy.nadellasripad11.workers.dev/flash)** · **[parts list](BOM.md)**

<img src="images/starboy.gif" alt="starboy reacting: shaken he gets dizzy, below 10°c he shivers, yelled at he jumps, left alone he falls asleep">

<sub>**simulator, not real footage.** rendered from the real eye code. real footage comes once the parts arrive.</sub>

## what he does

| you | he |
|-----|----|
| shake him | gets dizzy, then mad |
| take him below 10°c | shivers, then freezes blue |
| make a loud noise | jumps and darts around |
| ignore him | dozes off and dreams |
| take him for a walk | bobs along, counts your steps, parties every 1,000 |

every star rolls his own eyes the first time he turns on: one of **10,000 looks** (50 palettes × 20 faces × 10 extras), the rarest 1 in 413,000. no app, no wifi.

## inside

a seeed xiao esp32c3, a 1.28" round screen, a qmi8658a motion sensor, a ds18b20, a max4467 mic amp and a 320mah battery, all soldered onto a custom round carrier pcb inside a 3d printed shell designed in onshape. about **$36 in parts** for one star, ~$76 delivered with spares/shipping, tools extra. the full hardware writeup is in [`HARDWARE.md`](HARDWARE.md), the pcb is in [`hardware/pcb/`](hardware/pcb/), and the shell lives in [onshape](https://cad.onshape.com/documents/2305c442292adf64927b8d20/w/3c49c4e7ad3b6e8c1a842002/e/d1d79899f83cf3da0eeda4b4) (see [`CAD/README.md`](CAD/README.md)). not hardware-tested yet.

## in this repo

| | |
|-|-|
| [`guide/`](guide/) | how to build one, step by step |
| [`stl/`](stl/) · [`CAD/`](CAD/) | the shell |
| [`firmware/`](firmware/) | the code that runs on him |
| [`hardware/pcb/`](hardware/pcb/) · [`HARDWARE.md`](HARDWARE.md) | the carrier pcb and how the hardware works |
| [`web/`](web/) | the website |
| [`tools/`](tools/) | tests and render scripts |

## license

open source under [MIT](LICENSE). build one, change it, remix it, and if you make one, open an issue with a photo.

unofficial fan build inspired by [creature's starboy](https://lilguy.net), not affiliated with them. "starboy" is their name. the eye palettes, pupils and odds are our own.

made by [sripadbuilds](https://github.com/nadellasripad11)

## pcb

![carrier pcb top](hardware/pcb/render-top.png)
![carrier pcb schematic](hardware/pcb/schematic.png)

## bom

full order list with links in [`BOM.csv`](BOM.csv). summary:

| part | qty | price |
|------|-----|-------|
| seeed xiao esp32c3 | 1 | $4.90 |
| waveshare 1.28" round lcd 19192 | 1 | $14.99 |
| easylander 402535 320mah lipo jst-ph | 1 | $8.69 |
| carrier pcb (jlcpcb, 5 boards) | 5 | $3.00 |
| qmi8658a imu | 2 | $4.00 |
| max4467 mic amp | 2 | $5.68 |
| ds18b20 + mic capsules + jst sockets | - | $3.33 |
| 0603 resistors/caps + m2 screws | - | $4.90 |
| keyrings | 1 pack | $2.33 |
| shipping (parts) | - | $24.00 |
| **parts subtotal** | | **$75.82** |
| tools: hot plate, solder paste, iron, tweezers, cutters, multimeter | - | $75.61 |
| **total** | | **$151.43** |

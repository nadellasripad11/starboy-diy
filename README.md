<img src="images/social_preview.png" alt="starboy diy: a chrome star keychain with a round screen for an eye">

# starboy diy

[![tests](https://github.com/nadellasripad11/starboy-diy/actions/workflows/tests.yml/badge.svg)](https://github.com/nadellasripad11/starboy-diy/actions/workflows/tests.yml) [![firmware](https://github.com/nadellasripad11/starboy-diy/actions/workflows/firmware.yml/badge.svg)](https://github.com/nadellasripad11/starboy-diy/actions/workflows/firmware.yml) [![license: MIT](https://img.shields.io/badge/license-MIT-2a6fdb.svg)](LICENSE)

a chrome star keychain with a little screen for an eye. shake him and he gets dizzy, take him somewhere cold and he shivers, yell and he panics. leave him alone and he falls asleep.

**[try him live](https://starboy-diy.nadellasripad11.workers.dev/)** · **[build your own](guide/)** · **[install the firmware](https://starboy-diy.nadellasripad11.workers.dev/flash)** · **[parts list](BOM.md)**

<img src="images/starboy.gif" alt="starboy reacting: shaken he gets dizzy, below 10°c he shivers, yelled at he jumps, left alone he falls asleep">

<sub>simulated with the real eye code while the parts are on the way</sub>

## what he does

| you | he |
|-----|----|
| shake him | gets dizzy, then mad |
| take him below 10°c | shivers, then freezes blue |
| make a loud noise | jumps and darts around |
| ignore him | dozes off and dreams |

every star rolls his own eyes the first time he turns on: one of **400 looks**, some only 0.04% rare. no app, no wifi.

## inside

a seeed xiao esp32c3, a 1.28" round screen, an mpu6050, a ds18b20, a max4466 mic and a 320mah battery, hand-wired into a 3d printed shell. about **$46 per star** in parts.

## in this repo

| | |
|-|-|
| [`guide/`](guide/) | how to build one, step by step |
| [`stl/`](stl/) · [`CAD/`](CAD/) | the shell |
| [`firmware/`](firmware/) | the code that runs on him |
| [`web/`](web/) | the website |
| [`tools/`](tools/) | tests and render scripts |

## license

open source under [MIT](LICENSE). build one, change it, remix it, and if you make one, open an issue with a photo.

unofficial fan build inspired by [creature's starboy](https://lilguy.net), not affiliated with them. "starboy" is their name, and the eye colors and odds are based on their public eye gallery.

made by [sripadbuilds](https://github.com/nadellasripad11)

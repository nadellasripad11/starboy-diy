# starboy diy

a chrome star keychain with a little animated eye in the middle. shake it and the eye gets dizzy, take it somewhere cold and it starts shivering, yell near it and it gets nervous. leave it alone long enough and it falls asleep.

**see it live → [starboy-diy.nadellasripad11.workers.dev](https://starboy-diy.nadellasripad11.workers.dev/)** (the eyes on the site run the same code as the firmware)

**build your own → [the step-by-step guide](guide/)**: parts, printing, chrome, wiring, flashing and assembly, all by hand.

it's **open source** under the [MIT license](LICENSE), so build one, change it, remix it. if you make one, open an issue with a photo, i'd love to see it.

it's my handbuilt take on the [creature starboy](https://lilguy.net). i wanted one, and more than that i wanted to know how one works inside, so i designed the shell from scratch in openscad, picked the smallest parts i could find that would fit, and wrote the eye animations myself.

<p align="center">
  <img src="images/render_front.png" width="48%" alt="front of the black chrome star shell with the round display and a keyring through its point">
  <img src="images/render_back.png" width="48%" alt="back of the star shell with the engraved sripadbuilds medallion">
</p>

---

## how it works

the brain is a seeed xiao esp32c3, a board about the size of a thumbnail with a battery charger built in. it drives a 1.28" round screen that acts as the eye, and it listens to three sensors:

- an **mpu6050** that feels shaking and tilting
- a **ds18b20** that pokes out of a tiny vent to read the air temperature
- a **max4466** mic that hears loud sounds

a small lipo sits at the back, and it charges through the xiao's usb-c port, which lines up with a cutout in the shell. the whole thing is 20.5mm thick and clips onto your pants.

---

## what the eye does

| if you... | the eye... |
|-----------|-----------|
| shake it hard for a second | gets dizzy, then angry, then calms down |
| take it below 10°c | gets chilly, shivers, then freezes with a blue tint |
| make a loud noise | jumps, then darts around nervously |
| tilt it | looks toward the ground |
| ignore it for 25s | starts dozing and the screen dims |
| ignore it for 75s | falls asleep and breathes slowly |
| shake it or make noise while it sleeps | wakes up |
| just let it sit | cycles through 50 little expressions |
| wait around | every so often plays one of 20 rare effects like rainbow eyes, hearts, glitches, matrix rain or a galaxy swirl |

the first time a star turns on, it rolls one of 100 colorways and one of 4 eye shapes (dot, circle, cat or acorn) and keeps them forever. some colorways are way rarer than others, so your eyes could be a 0.4% pull.

---

## what's in here

- [`guide/`](guide/): how to build one yourself, step by step
- [`cad/starboy_assembly.step`](CAD/starboy_assembly.step): the full 3d assembly (front, back and bezel)
- [`cad/starboy_star.scad`](CAD/starboy_star.scad): the parametric openscad file everything comes from
- [`stl/`](stl/): print-ready front, back and bezel
- [`firmware/`](firmware/starboy_firmware/): the arduino code, the screen config and the pin-by-pin wiring
- [`bom.csv`](BOM.csv): parts, prices and buy links
- [`bom.md`](BOM.md): the same list in plain words, plus how the parts work together
- [`build.md`](BUILD.md): printing, painting and putting it together

there's no custom pcb. everything is hand-wired to the xiao with thin 30awg wire, because that's the only way it all fits in the shell.

---

## what it costs

i'm building two stars, and everything for both comes to **$91.88** in parts, filament included (shipping comes on top). each part comes from the cheapest reliable place for it: seeed for the xiao, lcsc for the temperature sensor, aliexpress for the modules and wire, amazon for the battery and paint. the full list with links is in [bom.md](BOM.md).

most parts come in multi-packs, so only the xiao and the battery get bought twice.

---

## wiring

![wiring diagram](images/wiring.svg)

every module runs off the xiao's 3.3v pin. if you want every single connection spelled out, it's in [wiring.md](firmware/starboy_firmware/WIRING.md).

---

## printing and finishing

the full walkthrough is in [the guide](guide/02-print-the-shell.md). the short version:

print the three files in [`stl/`](stl/) in white petg. everything gets chromed anyway, so one color is all you need. petg holds up way better than pla when it's hanging off a belt loop every day or sitting in a hot car. orientation and supports are in [build.md](BUILD.md).

for the chrome look, sand it smooth (400, then 800, then 1500), hit it with plastic primer, spray the chrome, and buff it lightly with 0000 steel wool once it's dry.

---

## flashing the firmware

the full walkthrough is in [the guide](guide/06-flash-the-firmware.md). the short version:

open `firmware/starboy_firmware/starboy_firmware.ino` in the arduino ide, pick **xiao_esp32c3** as the board, and turn on **usb cdc on boot**.

install these from the library manager:

- tft_espi by bodmer
- adafruit mpu6050
- adafruit unified sensor
- dallastemperature
- onewire

one extra step for tft_espi: copy [`user_setup.h`](firmware/starboy_firmware/User_Setup.h) into its library folder so it knows about the round screen and which pins it's on.

before closing the shell, flash [`firmware/hardware_test`](firmware/hardware_test/hardware_test.ino) first. it checks the screen, backlight and all three sensors one by one and tells you which wire to fix. once the real firmware is on, open the serial monitor and type `help` for the tuning console.

both sketches compile clean for the xiao esp32c3 (esp32 core 3.3.11).

### checking everything at once

```
node tools/test_all.js --compile
```

runs the parity check, the mood tests, the seed tests and the demo tour check, then builds both sketches (point `ARDUINO_CLI` at arduino-cli if it isn't on your PATH). drop `--compile` for the 3-second version. the sections below explain each check.

### keeping the eyes in sync

the eye design lives in the firmware and in the website's copy of the renderer. after changing colorways, shapes or thresholds, run:

```
node tools/check_parity.js
```

it checks ~300 values across the firmware, the site, the preview page and the sensor sandbox (colorways, odds, pupil shapes, geometry, thresholds and mood timings), and fails with the exact file and value if anything drifted.

the mood logic has its own tests too, run with a fake clock so the slow paths (freezing, falling asleep) finish instantly:

```
node tools/test_mood.js
```

### choosing a star's eyes

the website rolls eyes with the exact same math as the firmware. tap any look on the [eye looks page](https://starboy-diy.nadellasripad11.workers.dev/eyes.html) and it gives you a command like `seed 1da79c35`. type that in the star's serial console and he gets those eyes for good. it also works backwards: paste the seed a star prints on boot to see which look he rolled.

```
node tools/test_seed.js
```

checks the port against a second reference implementation, confirms the odds over 400,000 rolls, and finds a working seed for all 400 looks.

---

## about the battery

the xiao doesn't have a battery plug, just two little pads on the bottom marked bat+ and bat−. so the plug gets cut off the battery and the wires get soldered straight onto those pads. check which wire is which with a multimeter before soldering, since cheap batteries don't always use red for positive.

a full charge lasts around 4 hours, and the screen dims itself whenever the eye gets sleepy to save power.

---

## credits & legal

this is an **unofficial fan build**. it's inspired by the starboy from [creature](https://lilguy.net), and it isn't affiliated with, endorsed by, or sold by them. "starboy" is their name. i'm not selling these, just building my own and sharing how.

- the shell cad, 3d models, firmware, website, images and docs are my own work, and they're **open source** under the [MIT license](LICENSE), which covers all of it, hardware files included. use them, change them, build your own
- the license covers my own work only, not creature's name, product or designs
- the eye style and the 100 colorway colors and odds are based on creature's public eye gallery. the colorway names are my own
- libraries: [TFT_eSPI](https://github.com/Bodmer/TFT_eSPI) (FreeBSD), Adafruit MPU6050 + Unified Sensor (BSD), DallasTemperature + OneWire (LGPL / MIT-style). each keeps its own license
- site fonts are Caveat, Kalam, JetBrains Mono, Figtree and Nunito from Google Fonts (SIL Open Font License)

made by [@nadellasripad11](https://github.com/nadellasripad11) · sripadbuilds

# 6. flash the firmware

← [build the carrier board](05-wire-it.md) · next: [put it together](07-put-it-together.md) →

## the easy way: from your browser

open the [installer page](https://starboy-diy.nadellasripad11.workers.dev/flash) in chrome or edge, plug in the xiao, and click **install starboy**. no arduino ide needed.

## the command line way

use this if you'd rather use a terminal than a browser. it installs the same files the installer page does, over the same usb-c cable.

1. install [python 3](https://www.python.org/downloads/), then esptool:

   ```bash
   python3 -m pip install esptool
   ```

   on windows, type `python` instead of `python3` in every command here.

2. download the four firmware files into an empty folder:

   ```bash
   mkdir starboy-fw && cd starboy-fw
   curl -fLO https://starboy-diy.nadellasripad11.workers.dev/firmware/starboy_firmware.bootloader.bin
   curl -fLO https://starboy-diy.nadellasripad11.workers.dev/firmware/starboy_firmware.partitions.bin
   curl -fLO https://starboy-diy.nadellasripad11.workers.dev/firmware/boot_app0.bin
   curl -fLO https://starboy-diy.nadellasripad11.workers.dev/firmware/starboy_firmware.bin
   ```

3. plug in the xiao and flash it:

   ```bash
   python3 -m esptool --chip esp32c3 --baud 921600 write_flash \
     0x0 starboy_firmware.bootloader.bin \
     0x8000 starboy_firmware.partitions.bin \
     0xe000 boot_app0.bin \
     0x10000 starboy_firmware.bin
   ```

   esptool finds the board on its own. if it picks the wrong port, add `--port` after `--chip esp32c3`: something like `/dev/cu.usbmodem1101` on a mac, `/dev/ttyACM0` on linux, `COM3` on windows (device manager shows which).

4. unplug and replug the xiao. the screen wakes up and he rolls his eyes.

**updating later keeps his eyes.** these commands skip the spot where he saves his rolled look and his step count, so a new version doesn't re-roll him. to wipe him back to a fresh star, run this once before step 3:

```bash
python3 -m esptool --chip esp32c3 erase_flash
```

**the hardware test (step 4) works the same way.** swap `starboy_firmware` for `hardware_test` in the four file names and the flash command. `boot_app0.bin` stays the same.

## the arduino ide way

use this if you've changed the code. set it up once:

1. install the [arduino ide](https://www.arduino.cc/en/software).
2. **boards manager** → install **esp32 by espressif**.
3. **library manager** → install **TFT_eSPI** (bodmer), **DallasTemperature** and **OneWire**. the motion sensor needs no library: its driver is `qmi8658.h`, already in the firmware folder.
4. copy [`firmware/starboy_firmware/User_Setup.h`](../firmware/starboy_firmware/User_Setup.h) into the TFT_eSPI library folder (usually `Documents/Arduino/libraries/TFT_eSPI/`), replacing the one there. this tells it about the round screen and its pins.

then:

1. open [`firmware/starboy_firmware/starboy_firmware.ino`](../firmware/starboy_firmware/starboy_firmware.ino).
2. check **tools → board** is **XIAO_ESP32C3** and **usb cdc on boot** is **enabled**.
3. pick the port and click **upload**.
4. when it finishes, the screen wakes up and he rolls his eyes. the first boot picks his palette, face and extra forever, so this is the fun part.

## if the upload won't start

hold the **BOOT** button on the xiao, tap **RESET**, let go of BOOT, then click upload (or run the esptool command) again. this puts the chip into upload mode by hand.

## check he's alive

open the serial monitor at **115200**, set line endings to **newline**, and type:

```
hw
```

it lists every part it can see, and for anything missing it tells you what to check on the board. then try:

```
status
```

to see his mood, his eyes and what every sensor reads right now.

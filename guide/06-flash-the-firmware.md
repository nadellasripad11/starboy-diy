# 6. flash the firmware

← [build the carrier board](05-wire-it.md) · next: [put it together](07-put-it-together.md) →

## the easy way: from your browser

open the [installer page](https://starboy-diy.nadellasripad11.workers.dev/flash) in chrome or edge, plug in the xiao, and click **install starboy**. no arduino ide needed.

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
4. when it finishes, the screen wakes up and he rolls his eyes. the first boot picks his palette and pupil shape forever, so this is the fun part.

## if the upload won't start

hold the **BOOT** button on the xiao, tap **RESET**, let go of BOOT, then click upload again. this puts the chip into upload mode by hand.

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

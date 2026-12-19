# 4. test every part before soldering

← [sand and chrome it](03-sand-and-chrome.md) · next: [wire it up](05-wire-it.md) →

cheap modules are sometimes dead on arrival. find out now, on a breadboard, not after everything's soldered and glued.

**quickest:** install the hardware test from the [installer page](https://starboy-diy.nadellasripad11.workers.dev/flash) in chrome or edge and skip to [run the test](#run-the-test). or set up the arduino ide, which you'll need anyway if you change the code:

## set up the arduino ide

do this once (it's the same setup as [step 6](06-flash-the-firmware.md)):

1. install the [arduino ide](https://www.arduino.cc/en/software).
2. **boards manager** → install **esp32 by espressif**.
3. **library manager** → install **TFT_eSPI** (bodmer), **Adafruit MPU6050**, **Adafruit Unified Sensor**, **DallasTemperature** and **OneWire**.
4. copy [`firmware/starboy_firmware/User_Setup.h`](../firmware/starboy_firmware/User_Setup.h) into the TFT_eSPI library folder (usually `Documents/Arduino/libraries/TFT_eSPI/`), replacing the one there. this tells it about the round screen and which pins it's on.
5. **tools → board → XIAO_ESP32C3**, and **tools → usb cdc on boot → enabled**.

## wire it on a breadboard

use the same connections as the real build, from the table in [step 5](05-wire-it.md). don't solder headers on (they won't fit in the shell later). instead, push a loose header strip into the breadboard, rest the board's holes on it and press it down while you test, or tack jumper wires on with a little solder that you'll reuse in step 5.

## run the test

1. open [`firmware/hardware_test/hardware_test.ino`](../firmware/hardware_test/hardware_test.ino) and upload it.
2. open the serial monitor at **115200**.
3. watch the screen: it flashes red, green, blue and white, then fades the backlight up and down.
4. it checks the mpu6050, the ds18b20 and the mic one at a time, and prints **PASS** or **FAIL** on the screen and in the serial monitor. every FAIL line says which wire to check.
5. then it goes live: shake it and the SHAKE bar moves, clap and the SOUND bar moves.

when everything passes, you know every part works. pull the breadboard apart and move on.

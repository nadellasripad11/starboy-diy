# 6. flash the firmware

← [wire it up](05-wire-it.md) · next: [put it together](07-put-it-together.md) →

if you did [step 4](04-test-the-parts.md), the arduino ide is already set up. if not, do the "set up the arduino ide" part there first.

1. open [`firmware/starboy_firmware/starboy_firmware.ino`](../firmware/starboy_firmware/starboy_firmware.ino).
2. check **tools → board** is **XIAO_ESP32C3** and **usb cdc on boot** is **enabled**.
3. pick the port and click **upload**.
4. when it finishes, the screen wakes up and he rolls his eyes. the first boot picks his colorway and eye shape forever, so this is the fun part.

## if the upload won't start

hold the **BOOT** button on the xiao, tap **RESET**, let go of BOOT, then click upload again. this puts the chip into upload mode by hand.

## check he's alive

open the serial monitor at **115200**, set line endings to **newline**, and type:

```
hw
```

it lists every part it can see, and for anything missing it tells you which wire to check. then try:

```
status
```

to see his mood, his eyes and what every sensor reads right now.

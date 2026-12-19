# 5. wire it up

← [test every part](04-test-the-parts.md) · next: [flash the firmware](06-flash-the-firmware.md) →

![wiring diagram](../images/wiring.svg)

everything runs off the xiao's **3V3** pin and **GND**. the pin names below are what's printed on the xiao, with the gpio number the code uses in brackets.

## the connections

**screen (gc9a01)**

| screen | xiao |
|--------|------|
| VCC | 3V3 |
| GND | GND |
| SCL | D8 (GPIO8) |
| SDA | D10 (GPIO10) |
| DC | D6 (GPIO21) |
| CS | D3 (GPIO5) |
| RST | 3V3 |
| BL | D2 (GPIO4). don't tie this to 3V3: the code dims it when he sleeps |

**mpu6050 (gy-521)**

| gy-521 | xiao |
|--------|------|
| VCC | 3V3 |
| GND | GND |
| SDA | D4 (GPIO6) |
| SCL | D5 (GPIO7) |
| AD0 | GND |

**temperature sensor (ds18b20)**

| ds18b20 | xiao |
|---------|------|
| VDD | 3V3 |
| GND | GND |
| DATA | D7 (GPIO20) |

plus the **4.7kΩ resistor between DATA and VDD**. without it the sensor reads nothing.

**mic (max4466)**

| max4466 | xiao |
|---------|------|
| VCC | 3V3 |
| GND | GND |
| OUT | D1 (GPIO3) |

**battery:** + to the **BAT+** pad, − to the **BAT−** pad, both on the underside of the xiao.

D0 and D9 are left empty on purpose. they decide how the chip boots, and wiring them can stop it starting.

## build it

1. **cut the board.** draw a circle about 36mm wide on the prototype board and cut it out with a hobby knife (score both sides along the holes and snap it bit by bit) or a small saw. sand the edge smooth. it sits behind the screen.
2. **plan the layout.** lay the xiao, the gy-521 and the resistor on the circle before soldering. keep the xiao's usb-c port at the edge, pointing at the valley across from the keyring hole, where the charging cutout is.
3. **solder the xiao and the gy-521 flat** onto the board, no headers. keep the gy-521 parallel to the board: he works out tilt from it.
4. **make a 3V3 rail and a GND rail.** run one wire around the board for each, then connect every part's power to them. it's much tidier than six wires on the xiao's pins.
5. **solder the signal wires** one table at a time, checking each one off. use different wire colors for power, ground and signals.
6. **leave the ds18b20 and the mic on short flying wires** (3–4cm). they need to reach their holes in the shell wall.
7. **leave the battery for last.** before soldering it, check which wire is + with a multimeter. cheap batteries don't always use red for +, and getting it backwards can kill the xiao.

## check before you power it

- with the multimeter on continuity, check that **3V3 and GND are not connected** to each other. if they beep, there's a short. find it before plugging anything in.
- look for solder blobs bridging neighbouring pads.
- cover exposed pins on the back of the screen with kapton tape.

then plug in usb-c and run the [hardware test](04-test-the-parts.md#run-the-test) one more time.

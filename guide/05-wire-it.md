# 5. build the carrier board

← [check the parts](04-test-the-parts.md) · next: [flash the firmware](06-flash-the-firmware.md) →

everything solders to one round board with two tabs. the **back** carries the xiao, the motion sensor, the mic amp, the battery socket and the tiny resistors and capacitors. the **front** carries the screen, the temperature sensor and the mic capsule.

<p align="center">
  <img src="../hardware/pcb/render-top.png" width="45%" alt="the front of the carrier board">
  <img src="../hardware/pcb/render-bottom.png" width="45%" alt="the back of the carrier board, with the xiao outline">
</p>

the [schematic](../hardware/pcb/schematic.pdf) shows every connection, and [`hardware/pcb/README.md`](../hardware/pcb/README.md) has the full notes. every part's position is printed on the board.

the order matters: small parts first, and the screen **last**, because it covers the whole front and nothing under it can be fixed afterwards.

## 1. the tiny parts on the back (hot air or reflow)

1. put a thin line of solder paste on the pads for **U2** (qmi8658a), **U3** (max4467) and all the **R** and **C** parts.
2. place them with tweezers. check the **dot on U2** lines up with the pin-1 mark on the board, and U3's pin 1 too.
3. heat with hot air or on the reflow plate until the paste goes shiny and the parts pull themselves straight.
4. under a magnifier, check for solder bridges between U2's pads. fix with flux and a clean iron tip.

## 2. the xiao on the back

1. **tin first.** put a little solder on the xiao's **BAT+** and **BAT−** pads underneath it, and on the matching pads on the board.
2. lay the xiao flat in its outline, usb-c sticking just past the edge of the board.
3. solder the castellated edge pads (the half-holes along both sides) with the iron.
4. heat the board around the BAT pads with hot air until the hidden joints reflow.
5. **check right away:** continuity between **BAT+** and **GND** must **not** beep. that's the battery's + and −, and a short there shorts the lithium cell.

## 3. the battery socket

solder the jst-ph socket on the back. the **+ −** marks next to it must match what you measured in step 4.

## 4. power it up (usb, no battery, no screen yet)

the hardware test is already on the xiao from step 4. plug in usb-c and open a serial monitor at **115200** (the arduino ide's, or any other). there's no screen yet, so read the results there:

- **i2c** should find **0x6b** (the motion sensor). if not, look again at U2's solder.
- **qmi8658** should read gravity around **9.8**.
- the **mic** should sit at a steady middle value that jumps when you clap.

the temperature sensor and the screen fail for now. they're next.

## 5. the front

1. **ds18b20** on the 144° tab. its flat side faces **outward**, toward the vent. check the pin order on your part's label against the board (gnd, dq, vdd).
2. **mic capsule** on the 288° tab, **+** to the **+** pad, facing out toward the port.
3. run the hardware test again: the **ds18b20** should now read room temperature.
4. **the screen, last.** one more look at its pin labels (VCC first). lay it flat on the front so its 8 pins line up with the 8 pads, and solder them.

## check before the battery

- run the hardware test one last time: the screen flashes red, green, blue and white, and everything says **PASS**.
- only then plug in the battery. the screen should stay on when you unplug usb.

# when something's wrong

← [guide](README.md)

start with `hw` in the serial monitor (115200, newline). it names the part that's missing and what to check on the board.

| problem | likely cause | fix |
|---------|--------------|-----|
| screen stays black | backlight pad, or `User_Setup.h` not copied | reflow the screen's **BL** pin. if you used the arduino ide, re-copy `User_Setup.h` and re-upload |
| screen is white or shows noise | a screen pin not soldered, or the wrong module | reflow all 8 screen pins. check its labels read VCC GND DIN CLK CS DC RST BL |
| gets warm while charging | the xiao charges fast for a cell this small | normal-ish. charge where you can see it and unplug if it gets hot |
| colors look wrong | wrong driver in `User_Setup.h` | make sure you copied the one from this repo |
| `hw` says qmi8658 missing | the motion sensor's tiny pads | i2c should find 0x6b. reflow U2 with flux and hot air, check its pin-1 dot, look for bridges |
| temperature reads -127 | ds18b20 joint, or it's in backwards | reflow its three legs. check the flat side faces outward and the pin order matches the board |
| he never shivers | sensor sealed inside the shell | the ds18b20 must sit in the vent and touch outside air |
| he's always anxious | mic too sensitive | `debug on`, then `set loud` a few hundred above the quiet level |
| he never reacts to noise | mic capsule in backwards, or port blocked | check the capsule's **+** is on the **+** pad. check the port isn't painted shut. `set loud` lower |
| upload won't start | not in upload mode | hold BOOT, tap RESET, release BOOT, try again. the board's pull-up on D8 should make this rare |
| nothing on usb at all | charge-only cable | use a cable that carries data |
| won't run on battery | battery plug backwards, flat, or a BAT pad joint | meter the plug against the + − marks, charge over usb-c, reflow the xiao's BAT pads |
| halves won't close | paint on the mating faces, or the stack is too thick | sand the faces flat. measure the battery (max 4.3mm) and check the screen sits fully in its pocket |

still stuck? open an [issue](https://github.com/nadellasripad11/starboy-diy/issues) with a photo of both sides of your board and what `hw` says.

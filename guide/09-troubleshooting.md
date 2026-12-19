# when something's wrong

← [guide](README.md)

start with `hw` in the serial monitor (115200, newline). it names the part that's missing and the wire to check.

| problem | likely cause | fix |
|---------|--------------|-----|
| screen stays black | backlight wire, or `User_Setup.h` not copied | check BL → D2. re-copy `User_Setup.h` into the TFT_eSPI folder and re-upload |
| screen is white or shows noise | SPI wires swapped | check SCL → D8, SDA → D10, DC → D6, CS → D3 |
| colors look wrong | wrong driver in `User_Setup.h` | make sure you copied the one from this repo |
| `hw` says mpu6050 missing | I2C wires | SDA → D4, SCL → D5. if it says address 0x69, tie AD0 to GND |
| temperature reads -127 | no pull-up resistor, or DATA wire | 4.7kΩ between DATA and VDD, DATA → D7 |
| he never shivers | sensor sealed inside the shell | the ds18b20 must sit in the vent and touch outside air |
| he's always anxious | mic too sensitive | `debug on`, then `set loud` above the quiet level. or turn the gain screw on the mic down |
| he never reacts to noise | mic too quiet or blocked | turn the gain screw up, check the mic port isn't painted shut |
| upload won't start | not in upload mode | hold BOOT, tap RESET, release BOOT, upload |
| nothing on usb at all | charge-only cable | use a cable that carries data |
| won't run on battery | battery backwards or flat | check polarity with a multimeter, charge over usb-c |
| halves won't close | paint on the mating faces, or parts too thick | sand the faces flat; measure the battery and gy-521 against [BUILD.md](../BUILD.md) |

still stuck? open an [issue](https://github.com/nadellasripad11/starboy-diy/issues) with a photo of your wiring and what `hw` says.

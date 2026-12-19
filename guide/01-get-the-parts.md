# 1. get the parts

← [guide](README.md) · next: [print the shell](02-print-the-shell.md) →

everything is in [BOM.md](../BOM.md) with links. for two stars it's about **$92** in parts, plus shipping.

## the electronics (one of each per star)

| part | what it does | look for |
|------|--------------|----------|
| seeed xiao esp32c3 | the brain, and it charges the battery over usb-c | buy it from seeed, the charger matters |
| gc9a01 1.28" round screen | his face | 240×240, spi, the kind with a round pcb |
| gy-521 (mpu6050) | feels shaking and tilting | the small blue board |
| max4466 mic | hears loud sounds | the one with a tiny gain screw on the back |
| ds18b20 (to-92) | feels the cold | the 3-leg transistor-shaped one, not the waterproof probe |
| 4.7kΩ resistor | needed by the ds18b20 | any 1/4w resistor |
| 320mah lipo (eemb 402535) | the battery | **25.5 × 36 × 4.3mm or smaller**, with a protection circuit |

## the rest

- 30awg silicone wire, a few colors (thin enough to fold inside the shell)
- a 5×7cm prototype board, 1.2mm thick (you'll cut a circle out of it)
- petg filament, any color (it gets painted)
- plastic primer and chrome spray paint
- a split ring and a carabiner keyring

## small extras worth having

- **kapton tape** to stop metal pins touching each other inside the shell
- **thin double-sided foam tape** to stop parts rattling
- **a tiny slide switch** if you want to be able to turn him fully off. the current design doesn't have one, so he runs until the battery's empty. you can solder one between the battery's + wire and the xiao's BAT+ pad if you have room.

## when it arrives

measure the battery and the gy-521 with calipers. the shell is designed around a 4.3mm battery and a ~3mm gy-521 without headers. if yours are thicker, note it down: you'll need a little more depth (see [BUILD.md](../BUILD.md)).

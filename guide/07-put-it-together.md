# 7. put it all together

← [flash the firmware](06-flash-the-firmware.md) · next: [tune him](08-tune-him.md) →

**dry-fit first.** put everything in and close the halves without glue. only glue once it closes flat with no forcing.

where everything goes, going round the star from the keyring hole (the angles match [BUILD.md](../BUILD.md)):

| feature | where |
|---------|-------|
| keyring hole | one point of the star (0°) |
| usb-c charging cutout | the valley straight across from the keyring (180°) |
| temperature vent | the point right next to that valley (144°) |
| mic port | the point right next to the keyring (288°) |

## order

1. **bezel ring on the outside** of the front, around the opening. thin layer of glue, line it up, hold it for a minute.
2. **the finished board goes into the front half, screen first.** the screen sits in its round pocket behind the opening. the two tabs drop into place by the vent and the mic port, and the xiao's usb-c pushes **flush** against the inside of the usb-c valley.
3. **plug a usb-c cable in** to make sure it seats all the way before you screw anything down.
4. **three m2 screws** through the board's holes into the bosses. snug, not tight: the board is only 1mm thick.
5. **check the two sensors**: the ds18b20 body has to sit in the vent and touch outside air, otherwise it only feels the board's heat and never shivers. the mic capsule faces the port.
6. **kapton tape** over the back of the board (test points, joints) where the battery will rest.
7. **battery last**, plugged into the jst socket, on a strip of foam tape. keep it and the screws away from the end of the xiao opposite the usb-c: that's where its antenna is.
8. **test once more** with everything in place: shake it, clap, breathe cold air on the vent.
9. **close it.** a thin line of glue on the mating faces (not too much, it squeezes out), clamp gently with rubber bands for an hour. or skip the glue if your onshape model closes with a snap fit, so you can still open it.
10. split ring through the keyring hole, keyring on the ring.

## charging

plug usb-c into the charging cutout. the xiao charges the battery by itself. there's no power switch: unplug the battery inside if you need him fully off. the first few times, charge him where you can see him and unplug if he gets warm: the xiao charges fast for a battery this small.

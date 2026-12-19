# 2. print the shell

← [get the parts](01-get-the-parts.md) · next: [sand and chrome it](03-sand-and-chrome.md) →

there are three parts in [`stl/`](../stl/):

| file | what it is | how to lay it on the bed | supports |
|------|------------|--------------------------|----------|
| `starboy_front.stl` | front half with the screen opening | outer face **down** | none |
| `starboy_back.stl` | back half with the engraved medallion | flat mating side **down**, engraving up | yes, inside the hollow (tree supports, build plate only) |
| `starboy_bezel.stl` | the ring around the screen | flat | none |

## slicer settings

- **material:** petg. it survives a hot car and daily use on a belt loop much better than pla
- **layer height:** 0.16mm or finer, because the back engraving is only 0.5mm deep
- **walls:** 3 or more perimeters, since the keyring hole takes all the load
- **infill:** 30% or more
- **don't scale anything.** every gap in the model is sized in real millimetres

## after printing

1. pull the supports out of the back half with pliers and clean the inside with a hobby knife.
2. hold the two halves together. they should close flat with no gap. if they don't, sand the flat mating faces on a sheet of sandpaper on a table until they do.
3. push the usb-c cable through the cutout in the valley across from the keyring hole. the plastic grip of the plug should fit, not just the metal part.
4. check the small holes: the 4mm temperature vent and the 2.5mm mic port must be open all the way through.

if something doesn't fit, it's much easier to fix now than after painting.

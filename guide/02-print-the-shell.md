# 2. print the shell

← [get the parts](01-get-the-parts.md) · next: [sand and chrome it](03-sand-and-chrome.md) →

the v2 shell lives in [onshape](https://cad.onshape.com/documents/2305c442292adf64927b8d20/w/3c49c4e7ad3b6e8c1a842002/e/d1d79899f83cf3da0eeda4b4) as an editable model. open the **Shell** part studio and export three stls, in millimetres:

| part | what it is | how to lay it on the bed |
|------|------------|--------------------------|
| front | front half with the screen opening, the screen pocket and the screw bosses | outer face **down** |
| back | back half with the medallion | flat mating side **down** |
| bezel | the ring around the screen | flat |

the files already in [`stl/`](../stl/) are the old v1 shell. they don't fit the v2 board.

## slicer settings

- **material:** petg. it survives a hot car and daily use on a belt loop much better than pla
- **layer height:** 0.16mm or finer, for the medallion detail
- **walls:** 3 or more perimeters, since the keyring hole takes all the load
- **infill:** 30% or more
- **supports:** only where your slicer says the back half needs them
- **don't scale anything.** every gap is sized in real millimetres

## after printing

1. clean any supports out and check the inside with a hobby knife.
2. hold the two halves together. they should close flat with no gap. if not, sand the flat mating faces on sandpaper on a table.
3. push a usb-c cable through the cutout in the valley across from the keyring hole. the plastic grip of the plug should fit, not just the metal.
4. check the temperature vent and the mic port are open all the way through.
5. test-fit the bare carrier board in the front half: its two tabs should line up with the vent and the mic port, its three holes with the screw bosses, and it should sit flat right behind the screen pocket, with the bosses ending against its back.

if something doesn't fit, it's much easier to fix now than after painting.

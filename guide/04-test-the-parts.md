# 4. check the parts and the bare board

← [sand and chrome it](03-sand-and-chrome.md) · next: [build the carrier board](05-wire-it.md) →

v1 tested everything on a breadboard first. v2 can't: the sensors are bare chips that only work once they're soldered to the board. so this step is about catching the mistakes that can't be undone: a wrong screen, a backwards battery, or a faulty board.

## 1. the screen

look at the pin labels on the back of the screen's board. they must read, in order:

**VCC · GND · DIN · CLK · CS · DC · RST · BL**

if the first two are the other way round (GND then VCC), or the board is square, it's the wrong module. power and ground would be swapped and it would destroy itself and possibly the board. don't solder it.

## 2. the battery

1. multimeter on dc volts. touch the red probe to one pin inside the battery's plug and the black to the other.
2. you want a **positive** reading around 3.7–4.2v. if it's negative, the plug is wired the other way round from the board, and it must not be plugged in as it is.
3. compare with the **+** and **−** printed next to the jst socket on the board.

## 3. the bare board

before soldering anything, with the multimeter on continuity (the beep setting):

| check between | should it beep? |
|---------------|-----------------|
| **3V3** and **GND** test points | no |
| **BAT+** and **GND** test points | no |
| **5V** and **GND** test points | no |
| the **GND** test point and the xiao's GND pad | yes |

a beep where there shouldn't be one is a fault in the board itself. it's rare, but worth knowing before you put an hour of soldering into it.

## 4. the xiao on its own

plug the xiao into your computer, open the [installer page](https://starboy-diy.nadellasripad11.workers.dev/flash) in chrome or edge and install the **hardware test** (or flash it from a terminal, see [the command line way](06-flash-the-firmware.md#the-command-line-way)). if it installs, the xiao works. all the sensor checks will fail for now, which is expected: nothing's connected yet.

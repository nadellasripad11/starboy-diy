# journal

## started
september 13, 2026 · 7h

![front render](devlog/photos/05-the-shell.png)
![starboy](devlog/photos/01-starboy-diy.png)

star shaped keychain with a round display eye that reacts to shaking, cold, noise and gets sleepy when left alone. runs on an esp32-c3 with an accelerometer, temp sensor and mic, and every unit generates its own eye colours and pupil style from a seed so no two come out the same. the shell took a few tries to get right, first a rounded blob then long thin spikes, before landing on a fat middle with short points. caught a display pocket that was 4mm too small (every listing quotes the glass size, not the board) and the back engraving cutting into the electronics cavity, then added checks in the cad so those can't sneak back in. stls are exported and ready.

## website
september 14, 2026 · 3h 48m

![eye shapes](devlog/photos/02-eye-shapes.png)
![reactions](devlog/photos/03-reactions.png)
![colorways](devlog/photos/06-colorways.png)

i'm building a tiny wearable pet from scratch: a chrome star with a round screen for a face that clips onto your belt loop. he reacts to you, so shake him and he gets dizzy and mad, take him somewhere cold and he shivers, and yell near him and he gets nervous. every star rolls his own eyes on first boot, with 4 shapes and 100 colorways for 400 looks, and some only show up 0.04% of the time. i designed the 20.5mm shell in openscad with a stepped pocket so the 37.5mm screen board actually fits, hand-wired everything to a seeed xiao esp32c3, and finished the eye firmware with 20 rare effects. you can play with him live at starboy-diy.nadellasripad11.workers.dev, and next up the parts arrive so i can print and chrome the shell and wake him up for real 👀

## interactivity on website
september 14, 2026 · 4h

![sensor sandbox](devlog/photos/devlog3/1-sensor-sandbox.png)
![bugs caught](devlog/photos/devlog3/2-bugs-caught.png)
![pick his eyes](devlog/photos/devlog3/3-pick-his-eyes.png)

parts aren't here yet so this one was all software. the firmware compiles for the first time, and i wrote a hardware test that checks the screen, backlight and every sensor one by one so i can catch a bad wire before closing the shell. i added a tuning console so i can make him shiver, play any effect or change how sensitive he is over usb without reflashing. then i wrote tests for his mood logic, and they caught 3 bugs that would've only shown up on the real star: shaking froze his eyes, hanging on a belt loop counted as tilted forever so he'd never sleep, and my battery saver made him deaf while asleep. the website got a sensor sandbox where you control his temperature, noise, tilt and shake, plus you can tap any of the 400 eye looks to get the exact seed for a real star.

## animations
september 19, 2026 · 6h

![intro](devlog/photos/devlog4_intro.png)
![keyring](devlog/photos/devlog4_keyring.png)

this session was all about making starboy feel real before the parts even show up. the website now opens with an intro where he hops onto a dark stage, a spotlight flickers on and finds him, and when you hit "leap into the experience" he jumps straight at the camera and his screen opens up onto the page. i wrote a renderer from scratch so his body reads as actual polished chrome instead of flat grey, and gave him new glowing mint eyes. i also moved the keyring off the outside of the star and into a hole through its point, rebuilt the 3d files around it, and re-rendered everything in black chrome with a steel ring through it. every link and heading on the site now reacts when you hover, with letters that roll and ripple as your cursor moves over them. next up is building the real one once the parts arrive.

## cad model
december 19, 2026 · 4h

![pcb bottom render](hardware/pcb/render-bottom.png)

today i spent around 3 hours rebuilding my cad model in onshape after realizing my old openscad step file was just a faceted mesh, not actual solids.

i made the 10-point star shell, added fillets, the back plate, display and camera pockets, holes, and usb cutout. i also fixed the pcb mounting bosses because they were too deep and blocked the board.

finally, i exported the step and stl files and checked the dimensions. the hardest part was getting measurements accurate since some circles were placed by clicking instead of using exact dimensions. next time, i'd use more constraints instead of eyeballing things.

## redesigned website
december 21, 2026 · 5h

![website](https://fabricate.hackclub-assets.com/5b685010a8e74a84ffd0f926aa079281a987af5d563c3f22614b70bf59103126/image-png/social_preview.png)

redesigned the whole website. it's a blue cutting mat with a grid and rulers now, with handwritten headings, a sticky-note todo list, taped-on photos and a blueprint drawing of the star with real measurements. the "what he does" section shows the whole chrome star, and his eyes react when you tap a card. also added a page that installs the firmware straight from your browser.

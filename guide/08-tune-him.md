# 8. tune him

← [put it together](07-put-it-together.md) · next: [troubleshooting](09-troubleshooting.md) →

every star's sensors are a little different. you can tune him without reflashing: open the serial monitor at **115200** with **newline** line endings and type commands.

## the useful ones

| command | what it does |
|---------|--------------|
| `status` | his mood, his eyes and every sensor reading |
| `debug on` | prints shake, temperature and sound once a second |
| `set loud 900` | how loud before he gets anxious (default 600) |
| `set shake 12` | how hard you shake before he gets dizzy (default 16) |
| `set cold 8` | the temperature in °c where he starts shivering (default 10) |
| `set doze 25` / `set sleep 75` | seconds alone before he dozes / falls asleep |
| `set tempoffset -3` | corrects the temperature if it reads high |
| `save` | keeps your settings after a restart |
| `defaults` | back to factory settings |
| `demo` | a ~77 second tour of everything he can do, good for filming |
| `help` | lists everything |

## a good first tune

1. `debug on` and leave him still on a table for a minute. note the **sound** number when the room is quiet.
2. `set loud` to a few hundred above that number.
3. compare his temperature in `status` with a real thermometer and fix it with `set tempoffset`. the sensor sits next to the board and battery, so it usually reads a bit warm.
4. `save`.

the website's [sandbox](https://starboy-diy.nadellasripad11.workers.dev/sandbox) and [console](https://starboy-diy.nadellasripad11.workers.dev/console) let you try all of this in the browser first.

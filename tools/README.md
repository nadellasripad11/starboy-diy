# tools

scripts for checking the firmware and website, and for drawing the pictures.

| script | what it does |
|--------|--------------|
| `test_all.js` | runs every check below. add `--compile` to also build both sketches (set `ARDUINO_CLI` if arduino-cli isn't on your PATH) |
| `check_parity.js` | checks ~300 values match between the firmware, the website, the preview page and the sandbox: colorways, odds, pupil shapes, geometry, thresholds, mood timings. fails with the exact file and value if anything drifted |
| `test_mood.js` | tests the mood logic with a fake clock, so the slow paths (freezing, falling asleep) finish instantly |
| `test_seed.js` | checks the website's seed math against a second implementation, confirms the odds over 400,000 rolls, and finds a seed for all 10,000 looks |
| `test_demo.js` | checks the `demo` tour ends every step in the right mood |
| `serve.js` | serves `web/` locally: `node tools/serve.js 8766` |
| `render_shell.js` | renders the shell pictures in `web/` from the stl files |
| `social_preview.py` | draws `images/social_preview.png` for the repo's link preview |

```
node tools/test_all.js
```

## choosing a star's eyes

the website rolls eyes with the exact same math as the firmware. tap any look on the [eye looks page](https://starboy-diy.nadellasripad11.workers.dev/eyes.html) and it gives you a command like `seed 1da79c35`. type that in the star's serial console and he gets those eyes for good. it also works backwards: paste the seed a star prints on boot to see which look he rolled.

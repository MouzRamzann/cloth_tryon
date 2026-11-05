# 3D mannequin review pages

Built with the **teardown** skill's kit. The mannequin itself is app code:
[`src/lib/mannequin3d/`](../src/lib/mannequin3d) (plain three.js, no React Native). These pages
render that same module in a browser so it can be reviewed and captured frame by frame.

| Folder              | What it is                                                                     |
| ------------------- | ------------------------------------------------------------------------------ |
| `mannequin-shared/` | Stage (studio, lights, shadows), console (controls, readouts, spec), script    |
| `mannequin-film/`   | A 41 s tour as a pure function of time, plus `timeline.json` of its beats      |
| `mannequin-live/`   | The page you drive: buttons, drag to orbit, wheel to zoom, auto tour when idle |

One input poses everything: the body config (presentation, build, height, skin, hair). The
measurement readouts and the `body` spec panel are computed from the same sections that build the
mesh, so nothing on screen can disagree with the shape.

## Build and capture

`TEARDOWN` is the teardown skill folder (first run: `npm install && npx playwright install chromium`
inside it). Output goes to `./teardown-out/` (git-ignored).

```bash
node "$TEARDOWN/sims/build.mjs" ./tools/mannequin-film ./tools/mannequin-live
```

```bash
node "$TEARDOWN/sims/capture.mjs" mannequin-film --size 1600x900 --dpr 1.2 --stills beats --timeline tools/mannequin-film/timeline.json --cols 4 --out teardown-out/mannequin-beats.png
```

Open `teardown-out/dist/mannequin-live.html` in a browser to drive it.

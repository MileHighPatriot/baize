# Verification notes

This build was exercised locally on macOS using Node 22.23.1, installed Chrome and Playwright 1.65.1 with its WebKit browser. The phone checks used emulated viewport and touch input. They do not establish frame rate, sound routing or network compatibility on a physical iPhone.

## Reproduce the automated checks

Run from the **Baize** source directory. An existing Node 22 installation is sufficient.

```sh
node --test tests/*.test.js
node tests/calibrate.mjs
```

The first command uses the built-in Node test runner. The second prints table-speed comparisons and exercises 600 seeded strokes against different full racks. Both commands fail on a broken assertion. There is no package installation step.

To run the optional end-to-end tests, an existing Playwright module, desktop Chrome and the Playwright WebKit browser must already be available. In a first terminal, run the following commands from the same folder.

```sh
node bundle.js
node server.js
```

In a second terminal, run `node tests/play.cjs`. If Playwright lives outside the usual module search path, set `PLAYWRIGHT_PATH` to the absolute path of its existing module directory. Set the same `PORT` in both terminals if you change it. Stop the development server with Control-C after testing.

The browser script first opens the standalone file with an empty browser profile. It verifies the straight-in drill and retry, and checks for outside requests. It then opens the development page and injects a read-only state observer for the test. An external shot planner chooses candidate lines. Clicks, touch taps, keyboard events, power control and the call dialog drive both sides of a local match. The observer checks the shot phase, frozen clock during pause, winner, history and alternate breaker after a rematch. No ball positions or results are set directly by the browser test.

## Automated test results

**59 passed, zero skipped.**

| Suite | Checks | Coverage |
| --- | ---: | --- |
| [Physics](tests/physics.test.js) | 20 | Dimensions, straight and 30° cuts, momentum, energy loss, throw, slide-to-roll, spin decay, cue impulse, draw, follow, stun, English, speed-dependent banks, hanging balls, jaw rattles, capture, combinations, frozen cushions, break spread, grazing at 130 m/s, calibration and replay determinism |
| [Rules](tests/rules.test.js) | 20 | Rack permutations, ordinary and illegal breaks, scratches and restricted hand, spotting, calls, safety, incidental pots, open and assigned first contact, split hits, no rail, group assignment, 8-ball outcomes, practice and computer planning |
| [Session](tests/session.test.js) | 12 | Shot interlocks, pause, 6× playback, placement and cancel, retry, fixed drills, bot turns and complete games at each skill, manual calls, cue clearance and audio sample integrity |
| [Camera](tests/camera.test.js) | 3 | Framing, cue clearance at heights and zoom limits, inverse mapping from screen to cloth, bounded panning and home reset |
| [Phone helper](tests/phone.test.js) | 2 | Private IPv4 selection, temporary game path and rejection of other paths or methods |
| [Sound](tests/sound.test.js) | 2 | Silent preparation, deferred playback, volume paths, mute and blocked audio access |

### Physics and shot checks

* Identical input produced identical final positions, orientation quaternions, spin and event logs with 24, 60, 144 Hz and irregular frame delivery in one runtime. Accelerated playback produced the same break and history as normal playback.
* The impact sweep used 500 seeded pairs with angular velocity. The separate rack test checked 36 full-power breaks for legal spread, rest, overlaps and orientation normalization. The rack-arrangement test covered 100 seeds.
* The 600-shot stress pass varied the line, power, side, top and elevation. Of those strokes, 570 reached an object ball. All 600 settled. The longest took 11.575 simulated seconds. The pass recorded 236 pocket events including scratches, zero stuck or escaped balls, zero iteration-guard trips and no measured final ball or cushion overlap. These results apply to the sampled strokes.
* In the Stop & draw layout, 45% power with 35% draw left the cue-ball center approximately 0.33 mm past the contact position. At 90% draw it ended about 24.6 cm behind the contact position. These figures describe this layout and cloth only.
* The [calibration table](PHYSICS.md#table-speed-check) records how far the model rolls against published reference calculations. No instrumented physical table was used.

### Play and presentation checks

* Two full local racks finished through visible controls in the final repeatable run. Chrome took 16 shots and mobile WebKit took 12. Both reached the correct result screen, showed one history entry per completed shot and opened a rematch with Player 2 breaking. These were different input sequences, including different touch rounding. The frame-independence check uses identical simulation inputs.
* Tested opening break, explicit call and safety, a weak illegal break, accepted layout, subsequent foul, restricted and unrestricted placement, cancellation, scratch logic, new rack, practice retry, switching game modes and changing settings.
* Checked Table, Cue and Overhead views, preserving aim during camera switches, right-drag orbit, wheel zoom, arrow nudges, drag backswing, spin and lift, number overlays, guide levels, reduced motion, alternate cloth, pause during an active shot, mute and restart. A separate Chrome multi-touch run verified pinch zoom, two-finger orbit, dragging the white and dragging the spin point without firing.
* Checked layouts in both engines with long player names across 320×568, 375×667, 393×705, 568×320, 640×360, 810×1100, 840×610, 980×450, 1024×768, 1366×768 and 1920×1080. Also checked 1440×900, mobile 390×844 and landscape 844×390. The portable file and source both loaded the embedded or self-hosted display face.
* A separate check used the phone handler on loopback only. WebKit loaded the single-file snapshot, made a break and received an error for unrelated paths. No LAN listener or external host was used for the test.
* An offline Web Audio render of a hard break, a soft pot and a cushion approach gave distinct levels with no clipped samples in that check. The standalone page stays silent before a stroke or unmute. Testing caught an audio-device startup delay, so hardware preparation and sample buffering now happen before the first shot. In a Chrome timing probe, first-click handler duration fell from about 131–165 ms to about 3 ms. This measures JavaScript handling only.
* On this Mac a real-time opening break at Balanced quality took about 7.15 seconds. Headless Chrome at 1440×900 averaged about 60 animation callbacks per second. WebKit at a 390×844 viewport with 2× pixel ratio averaged about 59. This is one short run on the host machine. A slower device can lower Graphics to Economy without reducing the physics rate.

## Limits worth retesting on hardware

The most useful next checks are on a real iPhone in Chrome with the address bar expanding and collapsing, a physical speaker or Bluetooth route, and a slow GPU under a sustained session. Compare soft rolls, high-speed pocket rejections and steep side-spin banks against measured footage before treating the model as a training instrument.

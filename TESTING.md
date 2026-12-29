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

**78 passed, zero skipped.**

| Suite | Checks | Coverage |
| --- | ---: | --- |
| [Physics](tests/physics.test.js) | 23 | Dimensions, straight and 30° cuts, momentum, energy loss, throw, slide-to-roll, spin decay, cue impulse, draw, follow, stun, English, speed-dependent banks, hanging balls, jaw rattles, capture, combinations, frozen cushions, break spread and pacing, natural stopping and spin in place, grazing at 130 m/s, calibration and replay determinism |
| [Rules](tests/rules.test.js) | 20 | Rack permutations, ordinary and illegal breaks, scratches and restricted hand, spotting, calls, safety, incidental pots, open and assigned first contact, split hits, no rail, group assignment, 8-ball outcomes, practice and computer planning |
| [Session](tests/session.test.js) | 14 | Cue view on new racks, camera choices across shots, shot interlocks, pause, 6× playback, placement and cancel, retry, fixed drills, bot turns and complete games at each skill, manual calls, cue clearance and audio sample integrity |
| [Camera](tests/camera.test.js) | 4 | Default view, orbit selection, framing, cue clearance at heights and zoom limits, inverse mapping from screen to cloth, bounded panning and home reset |
| [Phone helper](tests/phone.test.js) | 2 | Private IPv4 selection, temporary game path and rejection of other paths or methods |
| [Sound](tests/sound.test.js) | 7 | Silent preparation, deferred playback, blocked audio, roll levels by speed, silent rest and drop, seamless texture, stereo balance, impact energy and decay |
| [Shot preview](tests/preview.test.js) | 8 | Default guide, immutable live state, underhit and stop, straight shots, cuts with throw, one bank, English, combinations, clustered break and shot locks |

### Physics and shot checks

* Identical input produced identical final positions, orientation quaternions, spin and event logs with 24, 60, 144 Hz and irregular frame delivery in one runtime. Accelerated playback produced the same break and history as normal playback.
* The impact sweep used 500 seeded pairs with angular velocity. The separate rack test checked 36 full-power breaks for legal spread, rest, overlaps and orientation normalization. The rack-arrangement test covered 100 seeds.
* The 600-shot stress pass varied the line, power, side, top and elevation. Of those strokes, 558 reached an object ball. All 600 settled. The longest took 9.710 simulated seconds. The pass recorded 209 pocket events including scratches, zero stuck or escaped balls, zero iteration-guard trips and no measured final ball or cushion overlap. These results apply to the sampled strokes.
* In the Stop & draw layout, 45% power with 35% draw left the cue-ball center approximately 0.37 mm past the contact position. At 90% draw it ended about 20.1 cm behind the contact position. These figures describe this layout and cloth only.
* The [calibration table](PHYSICS.md#table-speed-check) records how far the model rolls against published reference calculations. No instrumented physical table was used.

### Play and presentation checks

* Chrome and phone-sized WebKit opened the break, practice drills and rematches in Cue view. The camera pulled back during the break, then returned to Cue. A switch to Overhead during the bank shot persisted through Retry. Both engines returned to Cue after canceling placement, restarting a drill or reloading. Also checked portrait and landscape layouts and the reduced-motion setting.
* Two full local racks finished through visible controls in the final repeatable run. Chrome took 11 shots and mobile WebKit took 9. Both reached the correct result screen, showed one history entry per completed shot and opened a rematch with Player 2 breaking. These were different input sequences, including different touch rounding. The frame-independence check uses identical simulation inputs.
* Tested opening break, explicit call and safety, a weak illegal break, accepted layout, subsequent foul, restricted and unrestricted placement, cancellation, scratch logic, new rack, practice retry, switching game modes and changing settings.
* Checked Table, Cue and Overhead views, preserving aim during camera switches, right-drag orbit, wheel zoom, arrow nudges, drag backswing, spin and lift, number overlays, guide levels, reduced motion, alternate cloth, pause during an active shot, mute and restart. A separate Chrome multi-touch run verified pinch zoom, two-finger orbit, dragging the white and dragging the spin point without firing.
* An earlier layout pass covered both engines with long player names across 320×568, 375×667, 393×705, 568×320, 640×360, 810×1100, 840×610, 980×450, 1024×768, 1366×768 and 1920×1080. The current guide and sound controls were checked at desktop 1440×900 and 1366×768, phone 390×844 and landscape 844×390. The portable file and source both loaded the embedded or self-hosted display face.
* A separate check used the phone handler on loopback only. WebKit loaded the single-file snapshot, made a break and received an error for unrelated paths. No LAN listener or external host was used for the test.
* The standalone page stays silent before a stroke or unmute. An earlier Chrome timing probe found that preparing audio and buffering samples ahead of playback cut first-click handler time from about 131–165 ms to about 3 ms. This measures JavaScript handling only.
* On this Mac a real-time opening break at Balanced quality took about 6.22 seconds including the cue stroke. Headless Chrome at 1440×900 averaged about 60 animation callbacks per second. WebKit at a 390×844 viewport with 2× pixel ratio averaged about 60. This is one short run on the host machine. A slower device can lower Graphics to Economy without reducing the physics rate.

## Additional local measurements for the sound, cloth and guide update

* The 600 seeded shots from the calibration script were run on both builds with identical starting racks and inputs. Median time from impact to full rest dropped from 5.50 to 4.69 seconds. Of those shots, 571 settled sooner and 29 took longer. The new cloth can change which balls reach a rail or a pocket. The opening break took 6.06 simulated seconds, down from 7.01, and pocketed the 2 in both builds.
* At default levels with room sound off, one ball rolling at 1 m/s measured −58.3 dBFS RMS in the offline mix, down from −47.4 dBFS. At 2 m/s it measured −53.8 dBFS, down from −41.9 dBFS. Setting Rolling on felt to zero silenced that layer while preserving impacts. These are digital levels before speaker or headphone processing.
* Tested cuts, banks, pots, breaks and isolated rolls in Chrome at 48 kHz and WebKit at 44.1 kHz. A stress pass of 64 hard breaks at full master and table levels produced zero clipped samples in either engine. Both browsers retained the sound and guide choices on reload.
* The first object ball was hit in 443 of 500 seeded preview trials. For sampled points along the displayed portion of the path, center positions agreed with the subsequent simulation to within 0.6 mm. This checks the guide against the game's solver only. Practice → Drills → One bank at 23% and 45% demonstrates how power changes the forecast and the shot.

## Limits worth retesting on hardware

The most useful next checks are on a real iPhone in Chrome with the address bar expanding and collapsing, a physical speaker or Bluetooth route, and a slow GPU under a sustained session. Compare soft rolls, high-speed pocket rejections and steep side-spin banks against measured footage before treating the model as a training instrument.

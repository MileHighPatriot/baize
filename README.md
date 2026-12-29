# Baize

A local 3D game of American eight-ball for two people sharing a screen, one player against a computer, or solo practice.

**[Play Baize in your browser](https://milehighpatriot.github.io/baize/)** · [Rules](RULES.md) · [Physics and calibration](PHYSICS.md) · [Test report](TESTING.md) · [Credits](CREDITS.md)

## Play on iPhone or desktop

Open [Baize](https://milehighpatriot.github.io/baize/) in Chrome. Each rack opens in **Cue** view. Drag sideways to aim or tap **Shoot** for the lined-up break. Slide the power control, choose **Spin** for tip placement and check the gold pocket marker before your next shot. Pinch to zoom. In **Table** view, move two fingers together to orbit. Turn your phone sideways for a wider view down the cue.

The game runs on your device. Two players take turns on the same screen. You can also choose a computer opponent or practice. You do not need an account.

For offline desktop play, open `docs/index.html` from a local copy of this repository in Chrome. This standalone file includes the renderer, sound, font and gameplay. It requires WebGL 2 and graphics acceleration.

The first rack opens in **Two players**. Use the menu in the upper left to enter names, play the computer or start practice. A new game replaces the current rack. Settings, names and whether you have seen the initial hints are kept in browser storage when available. The rack and shot history live in memory. Reloading starts a fresh session.

## Play your first rack

1. **Break.** The cue is already lined up. Press **Space** or choose **Shoot** for an 86% break. To change the starting position, select **Move cue ball** and tap behind the dashed line.
2. **Look around.** Press **1** for Table, **2** for Cue or **3** for Overhead. A camera change preserves your aim.
3. **Aim and call.** Drag sideways in Cue view, or click toward your target in Table or Overhead. Hold **Shift** while dragging or using the left and right arrows for fine control. Check the suggested ball and the pocket with the gold ring. Open the call to choose a different combination or declare safety. The displayed call is accepted when you shoot.
4. **Set the stroke.** Try 25–40% for many ordinary shots. Move the power slider or pull the stick along its axis. Releasing a drag cannot fire. Spin lets you hit high for follow, low for draw or sideways for English. Confirm with Shoot when ready.
5. **Read the result.** The player in gold is at the table. Select the last shot to see its ruling and history. When you have ball in hand, select the move control and tap clear cloth. The dashed head string marks restricted placement.
6. **Finish.** Clear your solids or stripes, then call and pocket the 8 legally. The results panel explains the win or loss. Play again swaps the breaker.

The [rules](RULES.md) follow a single-rack adaptation of the 2025 WPA rules. An object ball made on the break keeps the turn but leaves the table open. Groups are assigned on the first subsequent legal called pot. A scratch with the 8 still on the bed costs ball in hand. Sinking the 8 early, in the wrong pocket or on a foul loses, except for the special break decisions.

## Learn cue-ball control

Open **8-Ball → Practice → Start practice → Drills**. You can reposition the white between shots. **Retry** restores the entire previous layout, aim, power and tip offset. To return to the starting layout, select that drill again or choose **Pause → Restart rack**.

| Drill | Try this |
| --- | --- |
| Straight in | Leave the default 32% and shoot. The 3 should go into the foot corner. |
| Stop & draw | Keep 45% power. Press **S**, then Down seven times for 35% draw. Choose Done and shoot. The white should stop very close to contact. Retry, set 90% draw, and repeat to bring it back about 20 cm. |
| Side cut | At default sensitivity, tap the right arrow ten times for a 2.5° cut. Shoot at the starting 32% and watch the 10 drop into the side. |
| One bank | Shoot the preset 45% line to bank the 1 into the opposite side. Retry with a slightly different speed to see the angle change. |
| Position play | Work through the four balls while leaving a clear next shot. |
| Rack | Break a full set. Retry to compare a different starting position, power or tip offset on the same rack. |

The red dots on the white and the numbers and stripes on the object balls turn with their actual rotation. A hard sidespin shot can keep turning after the center stops moving. Wait for it to settle or use **Speed up**.

## Controls

| Action | Mouse or touch | Keyboard |
| --- | --- | --- |
| Aim | Drag sideways in Cue view. Click, tap or drag across the cloth in Table or Overhead. | Left / Right by 0.25° at default sensitivity. Hold for faster adjustment. |
| Fine aim | Shift-drag. On touch, use the side arrows for 0.1° or open the crosshair for 0.02°. | Shift + Left / Right by 0.025° at default sensitivity |
| Power | Drag the slider or drag along the cue shaft. | Up / Down by two percentage points. Shift changes one point at a time. |
| Shoot | Select Shoot. | Space with the table focused |
| Inspect | Right-drag or move two fingers to orbit in Table view. Scroll or pinch to zoom. Choose Table again to re-center. | A / D rotate, W / X tilt, − / + zoom |
| View | Table, Cue, Overhead | 1 / 2 / 3 |
| Tip offset | Spin, move the red dot, then Done | S, then arrows in 5% steps. Escape closes the pad. |
| Cue lift | Elevation slider | E, then arrows |
| Call | Select the displayed call. In Table or Overhead, tap a pocket to lock it for the current ball. | C, then Tab and Enter |
| Ball in hand | Select Move cue ball and tap a legal spot, or drag the white in Table or Overhead. | B, arrows, Enter. Shift makes 1 mm nudges. Escape cancels. |
| Practice retry | Retry | R |
| Aids | Settings → Aiming guide or Show ball numbers | G cycles guides. N toggles readable numbers. |
| Finish the current shot faster | Speed up | F |
| Help, mute, pause | Question mark, speaker, pause | H, M, Escape |

If a slider, popover or menu has focus, finish the edit before using play shortcuts. Space and Enter activate focused buttons. Escape closes the active tool before pausing. Hiding the tab pauses the match.

## Comfort and realism

* **Object path** is the default aiming guide. The white dashes show the cue ball's approach and the solid gold arrow shows the first ball it strikes. A small gold diamond marks a predicted stop on the cloth. The line changes with aim, power, tip position and cue elevation. It follows up to one cushion rebound for each ball and ends at another contact, a pocket or rest. A compressed rack gets a short departure arrow. For an example, open **Practice → Drills → One bank**, select **Overhead**, lower power to 23% and slowly bring it back to 45%.
* **Settings → Aiming guide** also offers Off, Short line and Contact point. Those last two are simpler geometric aids. The gold pocket ring confirms the call. Inspect that call separately, especially for a bank, combination or intentional safety.
* **Cue** is the default for new racks and drills. The camera pulls back after impact, stays wide for the computer’s turn and returns to Cue when you can aim again. Placing the cue ball temporarily switches to Overhead. Choose Table or Overhead to keep that view between shots until you switch back or start a new rack.
* **Settings** include aim sensitivity, cue-view height, reduced motion, control hints, high-contrast ball numbers in Table and Overhead, and three cloth colors. The elevation readout includes automatic rail clearance up to 24°.
* **Graphics** defaults to Balanced. Choose Economy if rendering stutters or High for a sharper image on a capable Mac. Resolution changes leave the simulation rate alone.
* **Sound** starts after the first deliberate stroke or unmute. Use **Settings → Sound → Rolling on felt** to adjust the rolling texture within Table sounds. The default is 55%. At 0% the roll is silent and cue, ball, cushion and pocket sounds are still available. Room ambience has its own level. The impacts use recorded samples. Cloth noise and ambience are synthesized. Speed up suppresses rapid impacts.
* **Computer** offers Casual, Club and Expert. It weighs candidate shots with the live physics and scoring code on copies of the layout. Higher settings test more candidates and introduce less aim and power error. The opponent can play a safety or try a one-rail escape. Its planning is short-range and strongest on direct pots.
* **Limits** include simplified pocket capture, shaft clearance, cushion compression and slight swerve. There are no jump or massé shots. The 3D scene uses real-time procedural materials and approximate reflections. [Physics notes](PHYSICS.md) explain where the model differs from a physical table.

## Optional local Wi-Fi play without GitHub Pages

For a local copy on your Mac, the included helper can briefly serve **only the standalone game file** over your private Wi-Fi. It requires an existing Node.js installation on the Mac. This runs a separate game in iPhone Chrome. There is no synchronization between devices.

1. Put both devices on the same trusted private Wi-Fi network. In Terminal, open the **Baize** source folder and run `node phone.js`.
2. If several private addresses are available, the helper prints a command for each. Use the one with your Mac's Wi-Fi address. If macOS asks for local network permission, allow it only if you want the phone to connect.
3. Copy the entire printed link into Chrome on the iPhone. The address and path are temporary. The link uses plain HTTP, and anyone on the local network with that link can load the game while the helper runs. Keep it private and avoid public Wi-Fi.
4. After the page loads, press **Control-C** in Terminal to stop serving. The loaded game keeps running. Start the helper again for a new link if you need to reload.

Portrait turns the table lengthwise and keeps fine aim below it. Landscape gives you a wider look down the cue. The game has been exercised in mobile WebKit emulation. Physical iPhone performance and network behavior still need a device test.

## Run, rebuild and test the source

For development, use an existing Node.js 22 installation or compatible newer version. All commands below run from this **Baize** folder. No dependency installation is needed for playing, rebuilding, the unit tests or calibration.

```sh
node server.js
```

Open [the local table](http://127.0.0.1:4173/) in Chrome. The development server listens only on this Mac. Press Control-C to stop it. Use `PORT=4180 node server.js` for another port. Opening the modular `index.html` directly can trigger browser module restrictions. Use the portable page for direct disk play.

```sh
node --test tests/*.test.js
node tests/calibrate.mjs
node bundle.js
```

The last command regenerates `docs/index.html`. GitHub Pages serves the `docs` folder on the main branch. Make changes in the source, then rebuild and include the output with the changes. For optional browser tests with an existing Playwright setup, see [the test report](TESTING.md).

### Why this stack

Three.js and WebGL 2 let the same physical scene work from the rail, behind the cue and overhead with no plug-in. Web Audio schedules the original mix from simulation events. A custom JavaScript solver handles the spin and contact behavior that generic rigid-body settings would otherwise leave to tuning. The solver runs independently of rendering and is directly testable under Node.

| Responsibility | Source |
| --- | --- |
| Dimensions, rack, drills, placement and clearance | [table.js](src/table.js) |
| Cue impulse, friction, collisions, integration and aiming geometry | [physics.js](src/physics.js) |
| Shot preview and 3D guide | [preview.js](src/preview.js), [guide.js](src/guide.js) |
| Calls, fouls, groups, decisions and wins | [rules.js](src/rules.js) |
| Turn state, stroke, pause and practice retry | [session.js](src/session.js) |
| Computer shot planning and difficulty | [opponent.js](src/opponent.js) |
| Pointer, touch and keyboard controls | [input.js](src/input.js) |
| HUD, dialogs, hints and settings | [interface.js](src/interface.js), [style.css](style.css) |
| Camera, screen picking and drawing | [camera.js](src/camera.js), [render.js](src/render.js) |
| Equipment, material shaders and room | [geometry.js](src/geometry.js), [materials.js](src/materials.js), [room.js](src/room.js) |
| Event sound and recording bank | [sound.js](src/sound.js), [samples.js](src/samples.js) |
| Browser entry and render loop | [main.js](src/main.js) |

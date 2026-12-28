# How Baize models a shot

Baize simulates horizontal translation and all three components of rotation. The visual scene is fully 3D. Keeping the ball centers constrained to the bed until the slate edge makes cloth motion, glancing hits, crowded breaks and rail contacts tractable at a fixed rate on a laptop or phone. Airborne strokes are outside this model.

The two starting points for tuning are [table.js](src/table.js) for equipment and [physics.js](src/physics.js) for the frozen parameter object `P`, the contact solver and the fixed clock. The game, automated tests and computer player import those same files.

## Table and equipment

The dimensional reference is the [WPA Recommended Equipment Specifications, sections 3–9 and 16](https://www.wpapool.com/wp-content/uploads/2024/01/RECOMMENDED-EQUIPMENT-SPECIFICATIONS.pdf#page=2). The model uses metres, kilograms, seconds and radians internally. X runs from the head of the table toward the rack, Y points left from the breaker's perspective and Z points up. The origin is the middle of the bed.

| Property | Model |
| --- | --- |
| Playing surface between cushion noses | 2.540 × 1.270 m, a 9-foot table |
| Head string and foot spot | x = −0.635 m and +0.635 m |
| Ball diameter and mass | 57.15 mm and 170.1 g, approximately 6 oz |
| Solid sphere inertia | 2mR²/5, approximately 0.00005556 kg·m² |
| Cushion nose | 63.5% of the diameter above the cloth |
| Sights | 317.5 mm spacing with 17 diamond inlays and a nameplate |
| Mouth between opposing lips | 116 mm at corners and 128 mm at sides |
| Horizontal facing angle | 142° at corners and 104° at sides |
| Shelf along mouth bisector | Approximately 35 mm at corners and 7 mm at sides |
| Cue | 1.482 m display length, 0.54 kg effective mass in the model |

Six finite cushion runs and twelve facings define the bed. Their locations feed both mesh construction and the collision model. Corner well centers are at (±1.299, ±0.664) m with a 64 mm cut radius. The side centers lie at (0, ±0.698) m with a 56 mm cut radius. The top-down collision envelope expands each face by the ball radius and rounds the ends. It approximates the horizontal reach of the raised rubber nose. The rebound torque uses the actual height of the nose.

## Stroke and spin

The aiming angle, signed lateral and vertical offsets and elevation determine a line through the rear surface of the sphere. The tip marker spans a safe 47% of the radius. A reading of 100% means the edge of that usable tip region. The code normalizes diagonal offsets to the same limit.

Let *u* be the fractional power setting, *a* the dimensionless radial offset after that limit, *M* the cue's effective mass, *I* the ball inertia and *d* the unit stroke direction. The calibrated stroke model uses

```text
tip speed = 0.036 + 6.8 u^1.54   m/s
J = (1 + 0.74) tip speed / (1/m + 1/M + (aR)²/I)
Δv = horizontal part of (J d / m)
Δω = (r × J d) / I
```

The strike vector and contact position *r* also place the animated tip. A small lateral correction, 0.046 times the signed offset measured in radii, models initial cue-ball deflection away from the side struck. The bed absorbs the vertical impulse. The speed curve, effective cue mass, 0.74 tip restitution and deflection factor are design choices. The nonlinear power curve gives more control over slow shots.

| Center hit at 4° | Initial ball speed |
| --- | --- |
| 15% | 0.53 m/s |
| 32% | 1.60 m/s |
| 45% | 2.67 m/s |
| 65% | 4.67 m/s |
| 86% | 7.16 m/s |
| 100% | 9.02 m/s |

The shaft lifts over rails, chalk and nearby balls where possible. The interface shows the effective elevation, up to 24°. This is a clearance estimate. At very close obstructions the shaft can still intersect geometry. It has no bridge hand, flex, second tip contact or miscue simulation.

## Cloth and angular motion

Values were selected using [David Alciatore's pool physics property ranges](https://drdavepoolinfo.com/faq/physics/physical-properties/). They represent one level, fairly quick cloth. Changing the cloth color changes only the finish.

| Input | Setting | Effect |
| --- | --- | --- |
| Gravity | 9.81 m/s² | Cloth normal load and pocket fall |
| Sliding friction | 0.20 | Relative motion at the cloth burns off under a tangential force and torque |
| Rolling resistance | 0.0113 | Deceleration of about 0.111 m/s² in pure roll |
| Vertical spin deceleration | 12.5 rad/s² | Reduces sidespin toward zero without changing its sign |
| Sleep speed | 0.0018 m/s | Stops a slow rolling ball cleanly, with axial spin allowed to run down separately |

The point touching the cloth slips at `(vx − Rωy, vy + Rωx)`. Friction opposes that slip. The torque of the cloth force changes the two horizontal spin components. A solid sphere reaches no-slip motion after `|slip| / (3.5 μs g)`. The solver spends only that part of a step in sliding friction, then applies rolling drag for the remainder. A level center strike on an unobstructed table reaches roll at five sevenths of its launch speed.

On contact the cue ball can give away most of its horizontal velocity and retain rotation. Bottom slip then produces follow or draw. A near-stun impact has very little of that effect. Raised side hits can bend slightly as the tilted spin axis couples back through cloth friction. This captures only a first-order swerve. Jump shots, curved massé strokes, nap direction, table tilt and local cloth defects are omitted. The illustrated wear does not steer a ball.

An incremental quaternion rotation applies actual angular velocity over each traveled interval. The cue ball's six dots, number disks and stripes move with their spheres. Orientation is excluded from computer prediction to save work because it does not alter friction or contact geometry.

## Impact handling

**Isolated balls.** For an approaching normal relative speed *v*, two equal masses exchange a normal impulse of magnitude `m(1 + e)v / 2` with *e* = 0.961. Equal and opposite tangential impulses and torques oppose contact slip. The two-sphere tangential effective inverse mass is 7/m along the bed and 5/m for the supported vertical rubbing component. The friction cap varies as `0.057 / (1 + 0.25 |contact slip|) + 0.004` to limit throw as sliding speed rises. This is a fitted decay law. Contact rubbing changes the spins of both balls. The supported model transfers no vertical center velocity.

**Break and clusters.** With a third ball within 0.45 mm of contact, the solver briefly integrates compressive spring and damping forces across the cluster. A nominal 185 microsecond contact is divided into 56 intervals of about 3.3 microseconds. Compressed contacts can continue into the next fixed step. The softened overlap is temporary. The rack uses a 14 micrometre nominal separation plus a few micrometres of deterministic packing variation. These are numerical and tuning choices to avoid resolving the entire rack as an arbitrary sequence of pairwise bounces. Exact break patterns remain sensitive to tiny changes in the packing or aim.

**Rails.** The nose contacts above the equator, at 0.27 radii above the center. The normal coefficient starts at 0.87 for a long cushion and 0.70 for the facings. Both lose up to 0.16 as the inward normal speed increases, using `0.16(1 − exp(−0.45 |vn|))`. Two tangential components share a Coulomb limit with coefficient 0.14. Incidence, running or reverse English and residual roll all affect the exit velocity and spin. The cloth can change both again immediately afterward. The elevated contact and friction value draw on [Mathavan, Jackson and Parkin, A theoretical analysis of billiard ball dynamics under cushion impacts](https://drdavepoolinfo.com/physics_articles/Mathavan_IMechE_2010.pdf). Baize uses a reduced impulse approximation and its own effective restitution curve. It does not integrate that paper's complete model or simulate rubber deformation.

**Pockets.** The swept center must reach the slate cut around or between the jaws. A facing can redirect a ball into the well, rattle it across the mouth or reject it. A slow ball can stop just short and remain playable. After crossing the edge the center drops under gravity with inward guidance, damping and a wall bounce for about 0.22 s. Capture is then irreversible. The model cannot produce a high-speed jump back out, a ball resting on another in the bag or delayed collapse of a hanger.

## Timing and calibration

The simulation clock runs at **480 Hz**. Within a fixed step it sweeps the relative motion of each candidate pair, the finite faces and their ends, and the pocket cuts. The earliest collision splits the step so the remaining time is still simulated. Cloth impulses use the fixed step, which introduces a small integration error. The solver has a 90-event numerical guard per step for degenerate trapped contacts. The stress pass reports any use of it as a failure.

The browser feeds elapsed time into an accumulator. A stall longer than 0.4 s slows playback instead of requesting a huge update. Pausing freezes progression. Speed up increases time passed to the accumulator sixfold and suppresses rapid impact sounds. It uses all the same fixed ticks and does not choose an outcome. Tests compare every ball state, orientation and event for the same shot across frame schedules. Different JavaScript engines can accumulate tiny floating-point differences in tightly packed breaks.

### Table-speed check

Run `node tests/calibrate.mjs` from the Baize folder. The comparison rolls a ball straight from one end rail and sums its traveled distance through rebounds. The reference is [Alciatore, TP B.6, page 3](https://drdavepoolinfo.com/technical_proofs/new/TP_B-6.pdf#page=3). It assumes constant rail losses and a simpler post-impact spin state. All distances are multiples of the 2.54 m bed length, rounded to three decimals.

| Initial rolling speed | Reference calculation | Baize |
| --- | ---: | ---: |
| 1.5 mph | 0.903 | 0.799 |
| 3 mph | 1.684 | 1.658 |
| 7 mph | 3.005 | 2.918 |
| 12 mph | 3.690 | 3.803 |
| 20 mph | 4.715 | 4.837 |

The 7 mph result is about 3% shorter. At 1.5 mph it is about 12% shorter because of the selected rolling resistance. A separate 20 mph, initially non-rotating center hit from the head string travels about 4.18 lengths in this model. These are comparisons to documented calculations. The next useful calibration would be tracked ball positions, spin and bank angles from a specific physical table, especially for soft rolls, fast jaws and extreme English.

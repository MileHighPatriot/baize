# Baize · assets and source material

## Software and artwork

The browser copy embeds [Three.js r186](https://github.com/mrdoob/three.js/tree/r186), distributed under the [MIT license](vendor/THREE-LICENSE.txt). A local copy of three 0.186.0 was bundled into `vendor/three.min.js` with an existing esbuild installation. The standalone page includes the full license. Rebuilding the game from this source uses the included bundle and Node's standard library.

The table, pocket liners, stitching, balls, cue, chalk, room, furniture, wall artwork, lights, icons, wordmark and ball-number atlas were created for Baize. The game constructs them with meshes, procedural shaders, inline SVG and the browser's canvas APIs. The wordmark and display headings use [Source Serif 4](https://github.com/adobe-fonts/source-serif) from an existing Fontsource variable package. The unmodified Latin WOFF2 font and its [SIL Open Font License 1.1](vendor/SOURCE-SERIF-LICENSE.txt) are included in the source and embedded into the portable page. Body text and small markings use system fonts. The standalone file makes no additional network requests during play.

## Sound recordings

The six source pages identify these recordings as [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The table links to the source for each clip family. Credits remain here for provenance.

| Contributor and recording | Use in Baize |
| --- | --- |
| [csaszi · BILLIARD pool shots- CsG.wav](https://freesound.org/people/csaszi/sounds/350918/) | Three tip contacts, five ball contacts and three cushion contacts |
| [Za-Games · billiard ball clack](https://freesound.org/people/Za-Games/sounds/539854/) | Ball contact |
| [bsumusictech · Pool balls.wav](https://freesound.org/people/bsumusictech/sounds/62331/) | Ball contact |
| [mccarthy@bedmas.com · pool-ball-bounce-off-rail.wav](https://freesound.org/people/mccarthy%40bedmas.com/sounds/42364/) | Cushion impact |
| [ChloePieterse · Pool Ball Sinking](https://freesound.org/people/ChloePieterse/sounds/763601/) | Two drops |
| [AmberdeMeillon · Pool_Table_Ball_Hit_Sink.WAV](https://freesound.org/people/AmberdeMeillon/sounds/443066/) | Pocket impact and drop |

Short excerpts from the available preview recordings were trimmed, high-pass filtered, faded and level-matched. [samples.js](src/samples.js) contains 17 mono clips at 24 kHz in signed 16-bit PCM. The newer takes come from the same CC0 recording by csaszi. [sound.js](src/sound.js) matches the initial energy of each impact family, shortens room tails and adds a quiet, filtered component from a ball tap to help cushion contacts carry on small speakers. Speed and the type of contact affect sample choice, brightness and intensity. Stereo position follows the view. The rolling texture is generated from band-limited noise, with the contribution of each moving ball weighted by speed. Room tone and short reverberation are synthesized. There is no music.

## Equipment, rules and physical data

The [rules summary](RULES.md) and [physics notes](PHYSICS.md) describe the model and link to the underlying WPA specifications, rules, measurements and reference calculations. Baize is an independent simulation. No governing body or equipment maker has endorsed or certified it.

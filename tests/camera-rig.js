import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Load the same local projection implementation as the game. No WebGL is needed.
const globals={};
runInNewContext(readFileSync(new URL('../vendor/three.min.js',import.meta.url),'utf8'),globals);
globalThis.THREE=globals.THREE;
export const {CameraRig}=await import('../src/camera.js');

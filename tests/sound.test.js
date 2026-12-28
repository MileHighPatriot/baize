import test from 'node:test';
import assert from 'node:assert/strict';
import {Sound} from '../src/sound.js';
import {defaults} from '../src/session.js';

test('preparing audio opens no playback sources and a user unlock starts only the two quiet loops',t=>{
  t.after(()=>{delete globalThis.window;});
  let devices=0,resumed=0,started=0;
  const param=()=>({value:0,setTargetAtTime(v){this.value=v;}});
  function node(){return {connect(next){return next;}};}
  globalThis.window={AudioContext:class {
    constructor(){this.state='running';this.currentTime=0;this.sampleRate=44100;devices++;}
    async suspend(){this.state='suspended';}
    async resume(){resumed++;this.state='running';}
    createBuffer(channels,size,rate){return {size,rate,copyToChannel(data){assert.equal(data.length,size);}};}
    createGain(){return {...node(),gain:param()};}
    createConvolver(){return node();}
    createDynamicsCompressor(){return {...node(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()};}
    createBufferSource(){return {...node(),playbackRate:param(),start(){started++;}};}
  }};
  const sound=new Sound();
  sound.prepare();sound.prepare();
  assert.equal(devices,1);assert.equal(started,0);assert.equal(resumed,0);
  assert.equal(sound.device.state,'suspended');assert.equal(sound.ctx,undefined);
  assert.equal(sound.pools.ball.length,4);assert.equal(sound.pools.cue[0].rate,24000);
  sound.unlock(defaults);sound.unlock(defaults);
  assert.equal(devices,1);assert.equal(started,2);assert.equal(sound.ctx.state,'running');
  assert.equal(sound.wheel.gain.value,0);
  assert.equal(sound.master.gain.value,defaults.master/100);
  sound.adjust({...defaults,effects:25,room:0});assert.equal(sound.ambience.gain.value,0);
  assert.equal(sound.effects.gain.value,.25);
  sound.adjust(defaults,true);assert.equal(sound.master.gain.value,0);
  sound.adjust({...defaults,muted:true},false);assert.equal(sound.master.gain.value,0);
});

test('denied Web Audio access leaves the game free to continue silently',t=>{
  t.after(()=>{delete globalThis.window;});
  let attempts=0;
  globalThis.window={AudioContext:class {constructor(){attempts++;throw Error('Unavailable');}}};
  const sound=new Sound();
  sound.prepare();sound.unlock(defaults);
  sound.play({type:'cue',speed:4},.5);sound.motion([]);sound.adjust(defaults);
  assert.equal(attempts,2);assert.ok(!sound.ctx);
});

import {bank} from '../src/samples.js';
import {ball} from '../src/table.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Sound,rollMix,feltNoise,shapeContact,decodePCM,impactMix} from '../src/sound.js';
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
  assert.equal(sound.pools.ball.length,7);assert.equal(sound.pools.cue[0].rate,24000);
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

test('felt gain rises smoothly with motion and vanishes at rest or below the slate',()=>{
  const b=ball(3,.2,.25);
  let prev=rollMix(null);
  assert.equal(prev.gain,0);
  b.wz=18;
  assert.equal(rollMix([b]).gain,0);
  for(const speed of [.01,.04]){b.vx=speed;assert.equal(rollMix([b]).gain,0);}
  for(const speed of [.075,.12,.25,.5,1,2,3,5,9]){
    b.vx=speed;
    const mix=rollMix([b]);
    assert.ok(mix.gain>prev.gain&&mix.gain<.085);
    assert.ok(mix.rate>prev.rate&&mix.rate<1.44);
    prev=mix;
  }
  b.state='fall';assert.equal(rollMix([b]).gain,0);
  b.state='down';assert.equal(rollMix([b]).gain,0);
});

test('the felt texture is quiet, free of a large loop seam and lower in level than the old mix',()=>{
  const wave=feltNoise();
  const rms=Math.sqrt(wave.reduce((s,x)=>s+x*x,0)/wave.length);
  assert.ok(wave.length>=24000*4&&Math.abs(rms-.10)<1e-5);
  assert.ok(Math.abs(wave[0]-wave.at(-1))<.06);
  const b=ball(3,0,0);b.vx=1;
  const dry=rms*rollMix([b]).gain*defaults.rolling/100;
  assert.ok(dry<.0023&&dry>.0015);
  assert.ok(wave.every(x=>Math.abs(x)<.9));
});

test('several moving balls share one bounded mix and pan toward the more active side',()=>{
  const a=ball(4,.8,0),b=ball(2,-.8,0),pan=o=>o.x;
  a.vy=1;b.vy=-1;
  const one=rollMix([a],pan),two=rollMix([a,b],pan);
  assert.ok(two.gain>one.gain&&two.gain<2*one.gain);
  assert.equal(two.pan,0);
  assert.ok(one.pan>0);
  b.vy=-2;
  assert.ok(rollMix([a,b],pan).pan<0);
  assert.ok(rollMix(Array(16).fill(b),pan).gain<.085);
});

test('harder impacts have more level and high-frequency detail, and facings stay distinct',()=>{
  for(const type of ['ball','rail']){
    const tap=impactMix(type,.2),hit=impactMix(type,1.4),hard=impactMix(type,4);
    for(const key of ['gain','rate','hz'])assert.ok(tap[key]<hit[key]&&hit[key]<hard[key]);
  }
  const nose=impactMix('rail',2),jaw=impactMix('rail',2,true);
  assert.ok(jaw.gain<nose.gain&&jaw.hz>nose.hz);
  assert.ok(impactMix('ball',2).hz>nose.hz);
});

test('recorded takes have consistent attack energy and short, clean decays',()=>{
  const tick=decodePCM(bank.ball[0]);
  const level=v=>Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length);
  for(const type of ['ball','rail']){
    const scores=bank[type].map(sample=>{
      const clip=shapeContact(decodePCM(sample),type,tick);
      assert.ok(clip.every(v=>Number.isFinite(v)&&Math.abs(v)<1.33));
      const attack=level(clip.subarray(0,2400));
      assert.ok(level(clip.subarray(2160))<.06*attack);
      return attack;
    });
    assert.ok(Math.max(...scores)<1.16*Math.min(...scores));
  }
});

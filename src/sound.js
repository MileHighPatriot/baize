import {random,clamp} from './table.js';
import {speed} from './physics.js';

import {bank} from './samples.js';

// Compact, synchronous decode keeps the first stroke available offline,
// including file:// browsers which restrict fetch and module requests.
export function decodePCM(pcm){
  const raw=atob(pcm);
  const result=new Float32Array(raw.length/2);
  for(let i=0;i<result.length;i++){
    const word=raw.charCodeAt(2*i)+(raw.charCodeAt(2*i+1)<<8);
    result[i]=(word>=32768?word-65536:word)/32768;
  }
  return result;
}
function filtered(hz,duration,kind){
  const dice=random(kind==='room'?346:701),data=new Float32Array(Math.round(duration*hz));
  let a=0,b=0,c=0;
  for(let i=0;i<data.length;i++){
    const n=dice()*2-1;
    a+=(n-a)*.018;b+=(n-b)*.089;c+=(n-c)*.0025;
    if(kind==='room')data[i]=(a*.64+c*1.5+b*.042)*(.76+.14*Math.sin(i*2*Math.PI/data.length));
    else data[i]=(b+n*.23)*Math.exp(-i/hz*11)*(i/hz<.012?0:1);
  }
  return data;
}
// Use a fixed-rate source so 44.1 and 48 kHz devices hear the same felt.
// The narrow band of cloth noise has slow, random variations and a blended
// seam. No periodic modulation, pitched oscillators or mechanical pulses.
export function feltNoise(rate=24000){
  const dice=random(701),count=Math.round(rate*4.2),blend=Math.round(rate*.09);
  const data=new Float32Array(count+blend);
  const pole=hz=>1-Math.exp(-2*Math.PI*hz/rate);
  const high=pole(125),low=pole(490),soft=pole(920),grain=pole(6);
  let a=0,b=0,c=0,nap=0;
  for(let i=0;i<data.length;i++){
    a+=low*(dice()*2-1-a);
    b+=soft*(a-b);
    c+=high*(b-c);
    nap+=grain*(dice()*2-1-nap);
    data[i]=(b-c)*clamp(1+nap*5,.72,1.28);
  }
  let energy=0;
  for(let i=0;i<count;i++){
    if(i<blend){
      const p=i/blend*Math.PI*.5;
      data[i]=data[count+i]*Math.cos(p)+data[i]*Math.sin(p);
    }
    energy+=data[i]*data[i];
  }
  const norm=.10/Math.sqrt(energy/count);
  for(let i=0;i<count;i++)data[i]*=norm;
  return data.subarray(0,count);
}

// Combine the kinetic contributions of every moving ball. One saturated
// texture avoids a pile of phase-aligned loops at the break. Spin in place
// and motion below the lip do not generate a rolling sound.
export function rollMix(balls,project){
  let energy=0,weighted=0,pan=0;
  if(balls)for(const b of balls){
    if(b.state!=='bed')continue;
    const v=speed(b);
    if(v<=.045)continue;
    const power=(v-.045)**2;
    energy+=power;
    weighted+=v*power;
    if(project)pan+=clamp(project(b),-1,1)*power;
  }
  const mean=energy?weighted/energy:0;
  return {gain:.085*Math.sqrt(energy/(4+energy)),rate:.66+.78*mean/(mean+1.5),
    pan:energy ? .48*pan/energy : 0};
}

// The recordings come from different tables and microphones. Keep their
// transients but trim room tails and match energy over the first 100 ms.
// A faint, down-pitched slice of contact adds definition above the rubber
// on rails, which would otherwise lose most of their attack on a phone.
export function shapeContact(data,type,tick){
  if(type!=='ball'&&type!=='rail')return data;
  const rail=type==='rail',rate=24000;
  const out=new Float32Array(data.length);
  const hp=1-Math.exp(-2*Math.PI*(rail?160:360)/rate);
  const edge=1-Math.exp(-2*Math.PI*(rail?620:2800)/rate);
  let rumble=0,body=0,sum=0;
  for(let i=0;i<data.length;i++){
    const v=data[i],t=i/rate;
    rumble+=hp*(v-rumble);body+=edge*(v-body);
    const shape=(v-rumble)+(v-body)*(rail?1.05:.26);
    const tail=Math.exp(-Math.max(0,t-(rail ? .010:.005))/(rail ? .040:.028));
    out[i]=shape*tail;
    if(i<2400)sum+=out[i]*out[i];
  }
  const level=(rail ? .116:.061)/Math.sqrt(Math.max(1e-10,sum/2400));
  for(let i=0;i<out.length;i++){
    let value=out[i]*level;
    if(rail&&i<620){
      const p=i*.64,j=Math.floor(p);
      value+=.38*(tick[j]+(p-j)*(tick[j+1]-tick[j]))*Math.exp(-i/260);
    }
    out[i]=1.32*Math.tanh(value/1.32);
  }
  return out;
}

export function impactMix(type,v,jaw=false){
  const hardness=v/(v+1.8);
  const amount=clamp(v/3,.012,1.8)**.67;
  if(type==='ball')return {gain:.88*amount,rate:.945+.093*hardness,hz:1900+10800*hardness};
  if(type==='rail')return {gain:(jaw ? .37:.435)*amount,rate:(jaw?1.03:.95)+.098*hardness,
    hz:(jaw?1750:1050)+5100*hardness};
  const strength=clamp(Math.pow(v/3,.52),.035,1.35);
  return {gain:type==='pocket'?.45*(.76+strength*.25):.58*strength,
    rate:.975+.04*strength,hz:2100+strength*9850};
}

// Each layer has multiple takes. Hard strikes can choose the two
// full-bodied cracks and the rail impact with the most distinct attack.
const ballLayers=[[0,3,4],[0,1,3,4],[1,2,4,5,6]];
const railLayers=[[0,2],[0,1,2,3],[1,2,3]];
function chooseSample(type,v,previous,count){
  const layers=type==='ball'?ballLayers:type==='rail'?railLayers:null;
  const layer=layers?.[v<.55?0:v<1.65?1:2];
  const n=layer?.length??count;
  const last=layer?layer.indexOf(previous):previous;
  const next=(last+1+Math.floor(Math.random()*(last<0?n:n-1)))%n;
  return layer?layer[next]:next;
}

export class Sound {
  constructor(){this.index={};this.paused=false;this.pools={};}
  // Opening the system audio device can take longer than a whole forward
  // stroke. Do this once during table setup, with no sources connected.
  // Only the player's first shot or an explicit unmute starts playback.
  prepare(){
    if(this.device||this.ctx||typeof window==='undefined')return;
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    try{
      this.device=new Audio({latencyHint:'interactive'});
      if(this.device.state==='running')this.device.suspend().catch(()=>{});
      const c=this.device,hz=c.sampleRate;
      const asBuffer=(data,rate=hz)=>{
        const b=c.createBuffer(1,data.length,rate);
        b.copyToChannel(data,0);return b;
      };
      this.ambient={
        room:asBuffer(filtered(hz,4,'room')),
        roll:asBuffer(feltNoise(),24000),
        verb:asBuffer(filtered(hz,.59,'verb'))
      };
      const tick=decodePCM(bank.ball[0]);
      for(const [type,samples] of Object.entries(bank)){
        this.pools[type]=samples.map(pcm=>asBuffer(shapeContact(decodePCM(pcm),type,tick),24000));
        this.index[type]=-1;
      }
    }catch{
      // Some browsers only allow constructing the device in a user gesture.
      // Try again on unlock. A blocked audio device must not block a shot.
      this.device=null;
    }
  }
  unlock(settings){
    if(!this.ctx){
      if(!this.device)this.prepare();
      if(!this.device)return;
      const c=this.ctx=this.device;
      this.device=null;
      this.master=c.createGain();this.effects=c.createGain();this.ambience=c.createGain();
      this.wheel=c.createGain();this.wheel.gain.value=0;
      this.rollTrim=c.createGain();
      this.rollPan=c.createStereoPanner?.();
      if(this.rollPan)this.wheel.connect(this.rollPan).connect(this.rollTrim);
      else this.wheel.connect(this.rollTrim);
      this.rollTrim.connect(this.effects);
      const comp=c.createDynamicsCompressor();
      comp.threshold.value=-10;comp.knee.value=9;comp.ratio.value=5;comp.attack.value=.001;comp.release.value=.11;
      this.master.connect(comp).connect(c.destination);
      this.master.gain.value=0;
      this.effects.connect(this.master);this.ambience.connect(this.master);
      // Start at the requested levels. A ramp from the Web Audio default
      // of unity produces a burst of room noise even with ambience off.
      this.ambience.gain.value=.125*settings.room/100;
      this.effects.gain.value=settings.effects/100;
      this.rollTrim.gain.value=(settings.rolling??55)/100;
      const convolver=c.createConvolver();convolver.buffer=this.ambient.verb;
      const wet=c.createGain();wet.gain.value=.075;
      this.effects.connect(convolver).connect(wet).connect(this.master);
      for(const key of ['room','roll']){
        const src=c.createBufferSource();src.buffer=this.ambient[key];src.loop=true;
        src.connect(key==='roll'?this.wheel:this.ambience);src.start();
        if(key==='roll')this.rolling=src;
      }
      this.lastClick=-Infinity;this.clickCount=0;
      this.ambient=null;
    }
    this.ctx.resume().catch(()=>{});
    this.adjust(settings);
  }
  adjust(s,paused=this.paused){
    this.paused=paused;
    if(!this.ctx)return;
    const t=this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.muted||paused?0:s.master/100,t,.025);
    this.effects.gain.setTargetAtTime(s.effects/100,t,.026);
    this.rollTrim.gain.setTargetAtTime((s.rolling??55)/100,t,.024);
    this.ambience.gain.setTargetAtTime(.125*s.room/100,t,.09);
  }
  play(e,pan,delay=0){
    const c=this.ctx;
    if(!c||this.paused||e.speed<.035&&e.type!=='pocket')return;
    const {type,speed:v}=e;

    const time=c.currentTime+delay;
    const mix=impactMix(type,v,e.jaw);
    if(type==='ball'){
      // Sub-millisecond contacts in a tight rack share one audible crack.
      // Keep the leading impact and progressively reduce its neighbors.
      if(time-this.lastClick>.003||time<this.lastClick)this.clickCount=0;
      this.lastClick=time;
      if(this.clickCount>=5)return;
      mix.gain/=1+this.clickCount++*.78;
    }
    const set=this.pools[type];
    const source=c.createBufferSource(),gain=c.createGain(),filter=c.createBiquadFilter();
    const i=chooseSample(type,v,this.index[type],set.length);
    this.index[type]=i;
    source.buffer=set[i];
    source.playbackRate.value=mix.rate+(Math.random()-.5)*(type==='ball'?.044:.075);
    gain.gain.value=mix.gain;
    filter.type='lowpass';filter.frequency.value=Math.min(.45*c.sampleRate,mix.hz);
    if(type==='ball'||type==='rail')filter.Q.value=-3;
    source.connect(filter).connect(gain);
    if(c.createStereoPanner){
      const panner=c.createStereoPanner();panner.pan.value=clamp(pan*.7,-.85,.85);
      gain.connect(panner).connect(this.effects);
    }else gain.connect(this.effects);
    source.start(time+(type==='pocket'?.058:0));
  }
  motion(balls,project){
    if(!this.ctx)return;
    const {gain,rate,pan}=rollMix(balls,project),t=this.ctx.currentTime;
    this.wheel.gain.setTargetAtTime(gain,t,gain ? .04 : .025);
    this.rolling.playbackRate.setTargetAtTime(rate,t,.09);
    this.rollPan?.pan.setTargetAtTime(pan,t,.075);
  }
}

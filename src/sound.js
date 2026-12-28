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
    else if(kind==='roll')data[i]=(a*3.1+b*.25)*(.6+.1*Math.sin(i/hz*91)+.26*Math.sin(i/hz*71));
    else data[i]=(b+n*.23)*Math.exp(-i/hz*11)*(i/hz<.012?0:1);
  }
  return data;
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
        roll:asBuffer(filtered(hz,1.7,'roll')),
        verb:asBuffer(filtered(hz,.59,'verb'))
      };
      for(const [type,samples] of Object.entries(bank)){
        this.pools[type]=samples.map(pcm=>asBuffer(decodePCM(pcm),24000));
        this.index[type]=0;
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
      const comp=c.createDynamicsCompressor();
      comp.threshold.value=-10;comp.knee.value=9;comp.ratio.value=5;comp.attack.value=.001;comp.release.value=.11;
      this.master.connect(comp).connect(c.destination);
      this.master.gain.value=0;
      this.effects.connect(this.master);this.ambience.connect(this.master);this.wheel.connect(this.effects);
      const convolver=c.createConvolver();convolver.buffer=this.ambient.verb;
      const wet=c.createGain();wet.gain.value=.11;
      this.effects.connect(convolver).connect(wet).connect(this.master);
      for(const key of ['room','roll']){
        const src=c.createBufferSource();src.buffer=this.ambient[key];src.loop=true;
        src.connect(key==='roll'?this.wheel:this.ambience);src.start();
        if(key==='roll')this.rolling=src;
      }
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
    this.ambience.gain.setTargetAtTime(.125*s.room/100,t,.09);
  }
  play(e,pan,delay=0){
    const c=this.ctx;
    if(!c||this.paused||e.speed<.035&&e.type!=='pocket')return;
    const {type,speed:v}=e;
    const source=c.createBufferSource(),gain=c.createGain(),filter=c.createBiquadFilter();
    const set=this.pools[type];
    this.index[type]=(this.index[type]+1+Math.floor(Math.random()*(set.length-1)))%set.length;
    source.buffer=set[this.index[type]];
    const strength=clamp(Math.pow(v/3,.52),.035,1.35);
    source.playbackRate.value=.93+Math.random()*.09+.04*strength;
    const scale=type==='ball'?.62:type==='cue'?.58:type==='rail'?.32:.45;
    gain.gain.value=scale*(type==='pocket'?.76+strength*.25:strength);
    filter.type='lowpass';filter.frequency.value=Math.min(19000,2100+strength*9850);
    source.connect(filter).connect(gain);
    if(c.createStereoPanner){
      const panner=c.createStereoPanner();panner.pan.value=clamp(pan*.7,-.85,.85);
      gain.connect(panner).connect(this.effects);
    }else gain.connect(this.effects);
    source.start(c.currentTime+delay+(type==='pocket'?.058:0));
  }
  motion(balls){
    if(!this.ctx)return;
    const fastest=balls?Math.max(0,...balls.map(b=>b.state==='bed'?speed(b):0)):0;
    const t=this.ctx.currentTime;
    this.wheel.gain.setTargetAtTime(Math.min(.085,fastest*.041),t,.043);
    this.rolling.playbackRate.setTargetAtTime(.53+Math.min(fastest,3)*.44,t,.08);
  }
}

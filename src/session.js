import {X,clamp,clearance} from './table.js';
import {startShot,step,settled,Clock,H} from './physics.js';
import {match,validCall,targets,suggest,resolve,decide,decisions,place} from './rules.js';
import {plan} from './opponent.js';


export const defaults={muted:false,master:72,effects:85,rolling:55,room:12,guide:3,quality:1,cloth:0,height:19,
  sensitivity:100,reduced:false,skill:1,hints:true,numbers:false,names:['Player 1','Player 2']};
export class Session{
  constructor(view,sound,settings){
    this.view=view;this.sound=sound;this.settings=settings;
    this.screenPan=b=>this.pan(b);
    this.clock=new Clock();this.paused=false;this.history=[];this.nextSeed=34;
    this.changed=()=>{};this.notice=()=>{};
    this.reset();
  }
  get rig(){return this.view.rig;}
  get cpu(){return this.m.mode==='computer'&&this.m.turn===1;}
  get ready(){return this.phase==='ready'&&!this.paused&&!this.cpu;}
  get canShoot(){return this.ready&&!this.placing&&settled(this.m.balls)&&validCall(this.m,this.call);}
  get back(){
    const draw=.009+this.shot.power*.00125;
    if(this.phase==='stroke'){
      const f=Math.min(1,this.stroke/this.duration);
      return draw*(1-f**(1.3+this.shot.power*.04));
    }
    if(this.phase==='rolling'){
      const b=this.m.balls[0];
      const run=Math.hypot(b.x-this.locked.x,b.y-this.locked.y);
      const follow=Math.min(run*.81,draw*.7*(1-Math.exp(-this.stroke*49)));
      return -follow+.32*(this.stroke/.26)**3;
    }
    return draw;
  }
  get names(){
    const n=this.settings.names;
    return [n[0],this.m.mode==='computer'?'Computer':n[1]];
  }
  redraw(immediate=false){this.dirty=true;if(immediate)this.immediate=true;}
  notify(){this.redraw();this.changed();}
  reset(mode='local',layout='Rack',turn=0){
    this.m=match(mode,this.nextSeed++,layout,turn);
    this.retry=null;this.history=[];this.sound.motion(null);this.clock.reset();
    this.rig.home();this.prepare(true);
  }
  restoreView(){
    const rig=this.rig;
    const aiming=this.phase==='ready'&&!this.cpu;
    const mode=!aiming&&rig.aimMode==='cue'?'table':rig.aimMode;
    if(rig.mode!==mode)rig.switch(mode,{temporary:true});
  }
  prepare(fresh=false){
    const m=this.m;
    this.locked=null;this.phase=m.winner!==null?'over':m.decision?'decision':'ready';
    this.placing=false;this.invalid=false;this.manual=null;this.skip=false;this.stroke=0;
    this.log=null;this.cpuTime=0;this.botReady=false;
    if(this.phase==='ready'){
      const b=m.balls[0];
      const options=targets(m);
      let target=options.reduce((obj,t)=>{
        const d=Math.hypot(b.x-t.x,b.y-t.y);
        return d<obj.d?{d,t}:obj;
      },{d:Infinity}).t;
      if(m.breaking||fresh&&m.layout==='Rack')target={x:X/2,y:0};
      if(fresh&&m.layout==='Side cut')target=m.balls[10];
      if(fresh&&m.layout==='One bank')target=m.balls[1];
      this.shot={angle:target?Math.atan2(target.y-b.y,target.x-b.x):0,side:0,top:0,lift:4,
        power:m.breaking||fresh&&m.layout==='Rack'?86:fresh&&['Stop & draw','One bank'].includes(m.layout)?45:32};
      this.call=suggest(m,this.shot.angle);
    }
    this.restoreView();
    this.rig.dirty=true;this.notify();
  }
  aim(angle){
    if(!this.ready||this.placing||!Number.isFinite(angle))return;
    this.shot.angle=Math.atan2(Math.sin(angle),Math.cos(angle));
    this.call=this.manual||suggest(this.m,this.shot.angle);
    if(this.rig.mode==='cue'){this.rig.dirty=true;this.immediate=true;}
    this.notify();
  }
  nudge(step){this.aim(this.shot.angle+step*Math.PI/180);}
  assign(call){
    if(this.phase!=='ready')return;
    this.manual=call;this.call=call||suggest(this.m,this.shot.angle);this.notify();
  }
  contact(x,y){
    if(!this.ready)return;
    const k=Math.max(1,Math.hypot(x,y));
    this.shot.side=x/k;this.shot.top=y/k;
    this.rig.dirty=true;this.notify();
  }
  power(n){
    if(!this.ready)return;
    this.shot.power=clamp(Math.round(n),1,100);this.notify();
  }
  lift(n){
    if(!this.ready)return;
    this.shot.lift=clamp(Math.round(n),0,24);this.rig.dirty=true;this.notify();
  }
  beginPlace(direct=false){
    if(!this.ready||!this.m.hand)return;
    if(this.placing){this.finishPlace();return;}
    this.placing=true;this.previous={...this.m.balls[0]};this.invalid=false;
    if(this.rig.mode==='cue'||(!direct&&this.rig.zoom>1.05))this.rig.switch('top',{temporary:true});
    this.notify();
  }
  move(x,y){
    if(!this.placing||!this.ready)return;
    const ok=place(this.m,x,y);
    this.invalid=!ok;this.notify();return ok;
  }
  finishPlace(cancel=false){
    if(!this.placing)return;
    if(cancel)this.m.balls[0]=this.previous;
    else if(this.invalid){this.notice('Choose clear cloth inside the permitted area.');return;}
    this.placing=false;this.invalid=false;
    if(this.m.breaking)this.aim(Math.atan2(-this.m.balls[0].y,X/2-this.m.balls[0].x));
    else this.aim(this.shot.angle);
    this.restoreView();this.notify();
  }
  takeBack(){
    if(!this.ready||!this.retry||this.m.mode!=='practice')return;
    this.m=structuredClone(this.retry.m);this.history.shift();this.prepare();
    this.shot={...this.retry.shot};this.retry=null;this.m.last='Shot restored';this.notify();
  }
  shoot(byBot=false){
    if((this.gesture&&!byBot)||byBot!==this.cpu||this.phase!=='ready'||this.paused||this.placing||
       !settled(this.m.balls)||!validCall(this.m,this.call))return false;
    if(!byBot){
      if(!this.settings.muted)this.sound.unlock(this.settings);
      this.settings.introduced=true;this.persist?.();
    }
    if(this.m.mode==='practice')this.retry={m:structuredClone(this.m),shot:{...this.shot}};
    this.locked={...this.m.balls[0],lift:clearance(this.m.balls,this.shot)};
    this.phase='stroke';this.duration=.102+(100-this.shot.power)*.0008;this.stroke=0;
    this.notify();return true;
  }
  impact(){
    this.log=startShot(this.m.balls,{...this.shot,lift:this.locked.lift});
    if(!this.log){this.prepare();return;}
    this.log.fromHead=this.m.hand==='head';
    this.sound.play(this.log.events[0],this.pan(this.log.events[0]));
    this.eventCursor=1;this.phase='rolling';this.stroke=0;
    this.clock.reset();this.notify();
  }
  pan(e){return 2*this.rig.project(e.x,e.y).x/this.rig.w-1;}
  finish(){
    const m=this.m, player=this.names[m.turn],call=this.call;
    resolve(m,this.log,call);
    const detail=this.log.potted.map(p=>p.id||'Cue').join(', ');
    this.history.unshift({player,call,detail,result:m.last,first:this.log.first});
    this.sound.motion(null);
    this.prepare();
  }
  decision(value){
    if(this.phase==='decision'&&decide(this.m,value))this.prepare(true);
  }
  botTick(dt){
    this.cpuTime+=dt;
    if(this.phase==='decision'&&this.cpuTime>.95){
      const opts=decisions(this.m);
      this.decision(opts.some(o=>o[0]==='spot')?'spot':'rerack');return;
    }
    if(this.phase!=='ready')return;
    if(!this.botReady&&this.cpuTime>.4){
      const s=plan(this.m,this.settings.skill);
      this.botReady=true;
      if(this.m.hand)place(this.m,s.start.x,s.start.y);
      this.shot={angle:s.angle,power:Math.round(s.power),top:s.top,side:s.side,lift:s.lift};
      this.call=s.call;this.rig.dirty=true;this.notify();
    }else if(this.botReady&&this.cpuTime>1.62)this.shoot(true);
  }
  advance(dt){
    if(this.paused)return;
    if(this.cpu)this.botTick(dt);
    let sim=dt;
    if(this.phase==='stroke'){
      this.stroke+=dt;this.redraw();
      if(this.stroke<this.duration)return;
      sim=this.stroke-this.duration;this.impact();
    }
    if(this.phase!=='rolling')return;
    const prev=this.stroke;
    this.stroke+=sim;
    if(this.rig.mode==='cue'&&prev<.41&&this.stroke>=.41){this.rig.switch('table',{temporary:true});this.notify();}
    const start=this.log.ticks*H;
    let done=false;
    this.clock.advance(sim*(this.skip?6:1),()=>{
      step(this.m.balls,this.log);
      if(settled(this.m.balls)){done=true;return false;}
    });
    let voices=0;
    while(this.eventCursor<this.log.events.length){
      const e=this.log.events[this.eventCursor++];
      if(!this.skip&&(e.speed>.09&&voices<9||e.type==='pocket')){
        this.sound.play(e,this.pan(e),clamp(e.time-start,0,.035));voices++;
      }
    }
    this.sound.motion(this.skip?null:this.m.balls,this.screenPan);
    if(done)this.finish();
    this.redraw();
  }
}

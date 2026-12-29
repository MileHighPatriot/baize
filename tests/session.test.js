import test from 'node:test';
import assert from 'node:assert/strict';
import {Session,defaults} from '../src/session.js';
import {CameraRig} from './camera-rig.js';
import {live,D,HEAD,clearance} from '../src/table.js';
import {settled} from '../src/physics.js';
import {bank} from '../src/samples.js';
import {decodePCM} from '../src/sound.js';

function setup(){
  const replay=[];
  const rig=new CameraRig();rig.resize(1200,800);
  const sound={unlock(){},motion(){},play(e){replay.push(e.type);}};
  const game=new Session({rig},sound,structuredClone(defaults));
  return {game,replay};
}
function complete(g,frame=1/60,skip=false){
  assert.ok(g.shoot());
  for(let i=0;i<4500&&['stroke','rolling'].includes(g.phase);i++){
    if(skip&&g.phase==='rolling')g.skip=true;
    g.advance(frame);
  }
  assert.ok(settled(g.m.balls));
}
test('a fresh rack starts down the cue, widens for the break and returns to aim',()=>{
  const {game:g}=setup();
  assert.equal(g.rig.mode,'cue');
  assert.ok(g.shoot());g.advance(.2);
  assert.equal(g.phase,'rolling');assert.equal(g.rig.mode,'cue');
  g.advance(.35);assert.equal(g.rig.mode,'table');
  for(let i=0;g.phase==='rolling'&&i<150;i++)g.advance(.1);
  assert.ok(g.ready);assert.equal(g.rig.mode,'cue');
  g.rig.switch('top');g.reset('practice','One bank');
  assert.equal(g.rig.mode,'cue');
  complete(g,1/60,true);assert.equal(g.rig.mode,'cue');
  g.takeBack();assert.equal(g.rig.mode,'cue');
});
test('manual camera choices survive shots, including changes during playback',()=>{
  for(const view of ['table','top']){
    const {game:g}=setup();
    g.rig.switch(view);complete(g);
    assert.equal(g.rig.mode,view);
    g.reset();assert.ok(g.shoot());g.advance(.3);g.advance(.3);
    assert.equal(g.rig.mode,'table');
    g.rig.switch(view);
    for(let i=0;g.phase==='rolling'&&i<150;i++)g.advance(.1);
    assert.ok(g.ready);assert.equal(g.rig.mode,view);
  }
});
test('manual stroke starts once, freezes during pause, and stays locked while balls move',()=>{
  const {game:g,replay}=setup();assert.equal(g.canShoot,true);assert.ok(g.shoot());
  assert.ok(!g.shoot());g.advance(.15);assert.equal(g.phase,'rolling');
  const before=structuredClone(g.m.balls);g.paused=true;
  g.advance(.6);assert.deepEqual(g.m.balls,before);
  g.paused=false;g.advance(.5);assert.ok(!g.shoot());
  assert.equal(replay[0],'cue');assert.ok(replay.includes('ball'));
  assert.notDeepEqual(g.m.balls,before);
});
test('fast forward changes wall-clock duration but leaves the entire break unchanged',()=>{
  const g=setup().game,h=setup().game;
  complete(g,1/144);complete(h,1/30,true);
  assert.deepEqual(g.m,h.m);assert.deepEqual(g.history,h.history);
  assert.notEqual(g.m.breaking,true);assert.ok(g.call);assert.equal(g.canShoot,true);
});
test('placement rejects illegal locations and cannot fire while dragging or placing',()=>{
  const {game:g}=setup();
  const original=structuredClone(g.m.balls[0]);
  g.beginPlace();assert.equal(g.rig.mode,'top');assert.equal(g.shoot(),false);
  assert.equal(g.move(HEAD,0),false);assert.equal(g.move(-.87,-.21),true);
  g.finishPlace(true);assert.equal(g.rig.mode,'cue');assert.deepEqual(g.m.balls[0],original);
  g.gesture=true;assert.equal(g.shoot(),false);g.gesture=false;
  g.beginPlace();g.move(-.8,.14);g.finishPlace();assert.equal(g.m.balls[0].x,-.8);
  assert.ok(g.shot.angle<0);assert.equal(g.rig.mode,'cue');
});
test('retry restores both position and shot settings without resetting older history',()=>{
  const {game:g}=setup();g.reset('practice','Position play');
  complete(g);
  const prior=structuredClone(g.history);g.contact(-.36,.44);g.lift(8);g.power(38);
  const shot={...g.shot},b=structuredClone(g.m.balls);
  complete(g);assert.equal(g.history.length,2);
  g.takeBack();assert.deepEqual(g.history,prior);
  assert.deepEqual(g.shot,shot);assert.deepEqual(g.m.balls,b);assert.equal(g.m.count,1);
});
test('verified practice recipes produce a side cut, a one-rail bank, stun and draw',()=>{
  const {game:g}=setup();g.reset('practice','Side cut');g.nudge(-2.5);
  complete(g);assert.equal(g.m.balls[10].pocket,1);
  g.reset('practice','One bank');complete(g);assert.equal(g.m.balls[1].pocket,1);
  g.reset('practice','Stop & draw');g.contact(0,-.35);complete(g);
  assert.ok(Math.abs(g.m.balls[0].y-(.15-D))<.002);assert.equal(g.m.balls[6].pocket,1);
  g.takeBack();g.contact(0,-.90);complete(g);
  assert.ok(g.m.balls[0].y<-.05);assert.equal(g.m.balls[6].pocket,1);
});
test('very weak break leads to an explicit decision, then a fresh legal rack',()=>{
  const {game:g}=setup();g.power(4);complete(g);
  assert.equal(g.phase,'decision');assert.ok(!g.canShoot);assert.equal(g.rig.mode,'table');
  g.decision('rerack');assert.equal(g.phase,'ready');assert.equal(g.m.turn,1);
  assert.ok(g.m.breaking&&g.m.balls.every(live));assert.equal(g.rig.mode,'cue');
});
test('manual call sticks to a pocket while aim changes, auto resumes after clearing it',()=>{
  const {game:g}=setup();complete(g);
  const call={id:g.call.id,pocket:(g.call.pocket+1)%6};
  g.assign(call);g.nudge(16);assert.deepEqual(g.call,call);
  g.assign({safe:true});g.aim(.75);assert.ok(g.call.safe);
  g.assign(null);assert.ok(g.call.id);
});
test('computer respects human input lock, legal hand and the normal stroke pipeline',()=>{
  const {game:g}=setup();g.reset('computer','Rack',1);
  assert.equal(g.ready,false);assert.ok(!g.shoot());
  g.advance(.51);assert.equal(g.botReady,true);assert.ok(g.m.balls[0].x<HEAD);
  for(let i=0;i<110;i++)g.advance(.016);
  assert.equal(g.phase,'rolling');assert.ok(g.log.ticks>0);
});
test('rail clearance raises the butt near the rail without changing the chosen tip offset',()=>{
  const {game:g}=setup();g.beginPlace();g.move(-1.2,0);g.finishPlace();
  g.contact(.15,-.55);const s={...g.shot};
  assert.ok(clearance(g.m.balls,g.shot)>s.lift);assert.deepEqual(g.shot,s);
});
test('sound bank includes varied, finite, trimmed impact recordings',()=>{
  for(const type of ['cue','ball','rail','pocket']){
    assert.ok(new Set(bank[type]).size>=3);
    for(const data of bank[type]){
      const wave=decodePCM(data);
      assert.ok(wave.length>2400&&wave.length<24000);
      assert.ok(wave.every(v=>Number.isFinite(v)&&Math.abs(v)<1));
      assert.ok(wave.some(v=>Math.abs(v)>.3));assert.ok(Math.abs(wave.at(-1))<.001);
    }
  }
});

test('each skill can finish a live session against a player using the human shot controls',async()=>{
  const {plan}=await import('../src/opponent.js');
  const {decisions}=await import('../src/rules.js');
  for(let skill=0;skill<3;skill++){
    const {game:g}=setup();
    g.settings.skill=skill;
    g.reset('computer','Rack',1);
    let frames=0,computerStrokes=0;
    while(g.phase!=='over'&&frames++<18000){
      if(g.phase==='decision'&&!g.cpu){
        g.decision(decisions(g.m)[0][0]);
      }else if(g.ready){
        assert.equal(g.rig.mode,'cue');
        const s=plan(g.m,1);
        if(g.m.hand){
          g.beginPlace();assert.ok(g.move(s.start.x,s.start.y));g.finishPlace();
        }
        g.assign(s.call);g.aim(s.angle);g.lift(s.lift);g.contact(s.side,s.top);g.power(s.power);
        assert.ok(g.shoot());
      }else if(g.cpu&&g.phase==='ready'){
        assert.equal(g.rig.mode,'table');assert.equal(g.shoot(),false);
      }
      if(g.phase==='rolling')g.skip=true;
      const pending=g.phase==='ready'&&g.cpu;
      g.advance(1/20);
      if(pending&&g.phase==='stroke')computerStrokes++;
    }
    assert.equal(g.phase,'over');assert.equal(g.rig.mode,'table');assert.ok(g.m.winner===0||g.m.winner===1);
    assert.ok(computerStrokes>0);assert.ok(g.history.length>0);
    assert.match(g.history[0].result,/8/);assert.ok(!g.shoot());
    g.reset('computer','Rack',1-g.m.breaker);
    assert.equal(g.m.turn,0);assert.equal(g.m.winner,null);assert.equal(g.history.length,0);
    assert.equal(g.canShoot,true);
  }
});

test('direct placement preserves a zoomed table and ignores a canceled move',()=>{
  const {game:g}=setup();
  g.rig.switch('table');g.rig.zoom=1.7;
  const p={...g.m.balls[0]};
  g.beginPlace(true);
  assert.equal(g.rig.mode,'table');assert.ok(g.move(-.79,.21));
  g.finishPlace(true);assert.deepEqual(g.m.balls[0],p);assert.equal(g.rig.zoom,1.7);
});

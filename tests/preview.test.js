import test from 'node:test';
import assert from 'node:assert/strict';
import {ball,drill,rack,R,D,X,Y,clearance} from '../src/table.js';
import {simulate,startShot,step,settled,trace} from '../src/physics.js';
import {predictShot} from '../src/preview.js';
import {defaults} from '../src/session.js';

const shot=(angle,power,side=0,top=0,lift=4)=>({angle,power,side,top,lift});
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const last=path=>path.points.at(-1);
const play=(balls,s)=>simulate(balls,{...s,lift:clearance(balls,s)});
const straight=power=>shot(Math.atan2(.47,.95),power);

test('full prediction is the default and leaves the live layout and stroke untouched',()=>{
  assert.equal(defaults.guide,3);
  const balls=drill('Straight in'),s=straight(32);
  const original=structuredClone({balls,s});
  const expected=play(balls,s),preview=predictShot(balls,s);
  assert.deepEqual(preview,predictShot(balls,s));
  assert.deepEqual({balls,s},original);
  assert.deepEqual(play(balls,s),expected);
  assert.equal(preview.object.id,3);assert.equal(preview.object.end,'pocket');
  assert.ok(Math.abs(distance(preview.contact,balls[3])-D)<1e-9);
  const drop=expected.log.events.find(e=>e.type==='pocket'&&e.id===3);
  assert.ok(distance(last(preview.object),drop)<1e-9);
});
test('power changes a miss into a partial roll and then a pot on the same line',()=>{
  const balls=drill('Straight in');
  const miss=predictShot(balls,straight(14)),slow=predictShot(balls,straight(21));
  assert.equal(miss.object,null);assert.equal(miss.contact,null);assert.equal(miss.cue.end,'stop');
  assert.ok(distance(last(miss.cue),play(balls,straight(14)).balls[0])<1e-6);
  assert.equal(slow.object.end,'stop');
  assert.ok(distance(last(slow.object),play(balls,straight(21)).balls[3])<1e-6);
  assert.ok(predictShot(balls,straight(32)).object.length>.9);
});
test('the side cut includes physical throw and tracks the struck ball to the side pocket',()=>{
  const balls=drill('Side cut'),s=shot(Math.atan2(.64,.59)-2.5*Math.PI/180,32);
  const preview=predictShot(balls,s),result=play(balls,s);
  assert.equal(preview.object.id,10);assert.equal(preview.object.end,'pocket');
  assert.equal(result.balls[10].pocket,1);
  const from=balls[10],p=preview.contact;
  const ideal=trace(balls,from,Math.atan2(from.y-p.y,from.x-p.x));
  assert.ok(distance(last(preview.object),ideal)>.001);
  assert.ok(distance(last(preview.object),result.log.events.find(e=>e.type==='pocket'))<1e-8);
});
test('a one-bank forecast follows the actual cushion point, post-bank bend and pocket',()=>{
  const balls=drill('One bank'),s=shot(Math.atan2(-.525,.10),45);
  assert.ok(clearance(balls,s)>s.lift);
  const preview=predictShot(balls,s),result=play(balls,s);
  const p=preview.object;
  assert.equal(p.id,1);assert.equal(p.rails,1);assert.equal(p.end,'pocket');
  assert.ok(p.points.length>3);
  const rail=p.points.find(t=>t.corner);
  assert.ok(distance(rail,result.log.events.find(e=>e.type==='rail'&&e.id===1))<1e-9);
  assert.ok(Math.abs(rail.y+Y-R)<1e-8);
  assert.ok(distance(last(p),result.log.events.find(e=>e.type==='pocket'&&e.id===1))<1e-9);
});
test('opposite English moves both the contact point and the predicted rebound',()=>{
  const balls=[ball(0,-.4,0),ball(2,0,0)];
  const run=side=>{
    const s=shot(0,38,side,0,13);
    const result=play(balls,s),p=predictShot(balls,s);
    assert.equal(p.object.end,'stop');
    assert.ok(distance(last(p.object),result.balls[1])<1e-6);
    return p;
  };
  const right=run(1),left=run(-1);
  assert.ok(right.contact.y<-.01&&left.contact.y>.01);
  assert.ok(last(right.object).y>.3&&last(left.object).y<-.3);
  assert.ok(Math.abs(right.object.length-left.object.length)<1e-7);
});
test('a combination stops at the next collision for either order of object IDs',()=>{
  for(const pair of [[3,7],[7,3]]){
    const [first,second]=pair;
    const balls=[ball(0,-.22,0),ball(first,0,0),ball(second,.41,0)].sort((a,b)=>a.id-b.id);
    const g=predictShot(balls,shot(0,40));
    assert.equal(g.object.id,first);assert.equal(g.object.end,'ball');
    assert.ok(Math.abs(last(g.object).x-(.41-D))<1e-8);
  }
});
test('the opening forecast shows the short departure of the apex ball from compression',()=>{
  const balls=rack(34),s=shot(0,86);
  const g=predictShot(balls,s);
  assert.equal(g.object.end,'pack');
  assert.ok(g.object.length>=.24&&g.object.length<.28);
  const log=startShot(balls,s);
  while(!log.first&&log.ticks<480)step(balls,log);
  assert.equal(log.first,g.object.id);
  assert.equal(Math.sign(last(g.object).x-X/2),Math.sign(balls[log.first].vx));
});
test('no prediction starts during motion or without a playable cue ball',()=>{
  const balls=rack();balls[1].wz=.15;
  assert.equal(predictShot(balls,shot(0,55)),null);
  balls[1].wz=0;balls[0].state='down';
  assert.equal(predictShot(balls,shot(0,55)),null);
  assert.equal(settled(balls),true);
});

// A repeatable table-speed comparison and random rack stress pass.
// Run from the source folder with "node tests/calibrate.mjs".
import assert from 'node:assert/strict';
import {ball,rack,live,X,Y,D,R,random,faces,nearFace} from '../src/table.js';
import {P,settled,energy,step,startShot} from '../src/physics.js';

// Independent distance estimate following TP B.6 (see PHYSICS.md).
// Launch in pure roll. Each rail returns 70% of normal speed at stun.
// A fast ball can cross the whole bed before it rolls again.
function referenceLengths(mph){
  const length=2*X, slide=P.slide*P.gravity, roll=P.roll*P.gravity;
  let v=mph*.44704, total=0;
  for(let pass=0;pass<40;pass++){
    const skid=pass===0?0:Math.min(length,12*v*v/(49*slide));
    const afterSkid=Math.max(0,v*v-2*slide*skid);
    const coast=Math.min(length-skid,afterSkid/(2*roll));
    total+=skid+coast;
    if(coast<length-skid)return total/length;
    v=.7*Math.sqrt(Math.max(0,afterSkid-2*roll*coast));
  }
  throw new Error('Reference calculation failed to terminate');
}

function travel(mph,rolling){
  const v=mph*.44704;
  const b=ball(0,rolling?-X+R:-X/2,0);
  b.vx=v;if(rolling)b.wy=v/R;
  let dist=0;
  const log={ticks:0,events:[],first:null};
  while(!settled([b])&&log.ticks<35*P.hz){
    const x=b.x;step([b],log,false);dist+=Math.abs(b.x-x);
  }
  assert.ok(settled([b]));
  const reference=rolling?referenceLengths(mph):null;
  if(rolling)assert.ok(Math.abs(dist/(2*X)-reference)<.07*reference,
    'Roll distance outside 7% of the simplified calculation at '+mph+' mph');
  return {mph,launch:rolling?'rolling from end rail':'center strike at head string',
    reference:rolling?+reference.toFixed(3):null,lengths:+(dist/(2*X)).toFixed(3),seconds:+(log.ticks/P.hz).toFixed(2)};
}
console.table([true,false].flatMap(rolling=>[1.5,3,7,12,17,20].map(v=>travel(v,rolling))));

const rng=random(13141);
const durations=[];
let longest=0,pots=0,hitRack=0,maxOverlap=0;
for(let i=0;i<600;i++){
  const shot={angle:(rng()-.5)*.17,power:20+80*rng(),side:1.8*(rng()-.5),top:2*rng()-1,lift:18*rng()};
  const balls=rack(i+1),log=startShot(balls,shot);
  const E=()=>balls.filter(live).reduce((s,b)=>s+energy(b),0);
  const initial=E();
  while(!settled(balls)&&log.ticks<P.hz*35){
    step(balls,log,false);
    if(log.ticks%32===0)assert.ok(E()<=initial+1e-8,'Energy gain in trial '+i);
  }
  if(log.first)hitRack++;
  assert.ok(settled(balls),'Did not settle in trial '+i);
  assert.ok(!log.guard,'Contact guard reached in trial '+i);
  durations.push(log.ticks/P.hz);
  longest=Math.max(longest,log.ticks/P.hz);pots+=log.potted.length;
  for(const a of balls.filter(live)){
    assert.ok(Number.isFinite(a.x+a.y)&&Math.abs(a.x)<X+.06&&Math.abs(a.y)<Y+.06);
    for(const b of balls.filter(live)){
      if(a!==b)maxOverlap=Math.max(maxOverlap,D-Math.hypot(b.x-a.x,b.y-a.y));
    }
    for(const f of faces)maxOverlap=Math.max(maxOverlap,R-nearFace(f,a.x,a.y).dist);
    assert.ok(maxOverlap<.000001,'A settled ball overlaps another or a face in trial '+i);
  }
}
durations.sort((a,b)=>a-b);
const mid=durations.length/2;
const medianSeconds=(durations[mid-1]+durations[mid])/2;
console.log({trials:durations.length,hitRack,potsIncludingCue:pots,medianSeconds,longestSeconds:longest,maxOverlapMetres:maxOverlap});

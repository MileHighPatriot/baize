// A repeatable table-speed comparison and random rack stress pass.
// Run from the source folder with "node tests/calibrate.mjs".
import assert from 'node:assert/strict';
import {ball,rack,live,X,Y,D,R,random,faces,nearFace} from '../src/table.js';
import {P,settled,energy,step,startShot} from '../src/physics.js';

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
  return {mph,launch:rolling?'rolling from end rail':'center strike at head string',
    lengths:+(dist/(2*X)).toFixed(3),seconds:+(log.ticks/P.hz).toFixed(2)};
}
console.table([true,false].flatMap(rolling=>[1.5,3,7,12,17,20].map(v=>travel(v,rolling))));

const rng=random(13141);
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
console.log({trials:600,hitRack,potsIncludingCue:pots,longestSeconds:longest,maxOverlapMetres:maxOverlap});

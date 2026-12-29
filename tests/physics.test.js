import test from 'node:test';
import assert from 'node:assert/strict';
import {ball,rack,drill,R,D,X,Y,live,faces,nearFace,random} from '../src/table.js';
import {P,H,Clock,simulate,startShot,step,settled,cloth,impact,rebound,energy,strike,speed,tipGeometry,trace} from '../src/physics.js';

const approx=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol,`${a} differs from ${b} by more than ${tol}`);
const cue=(top=0,side=0,lift=0)=>({angle:0,power:43,top,side,lift});
function afterCollision(top){
  const b=[ball(0,-.2,0),ball(1,0,0)],log=startShot(b,cue(top));
  while(!log.first&&log.ticks<300)step(b,log);
  assert.equal(log.first,1);
  for(let i=0;i<150;i++)step(b,log);
  return b;
}
test('equipment uses a 100 x 50 inch bed, solid 2.25 inch spheres and six rail runs',()=>{
  approx(2*X,.0254*100);approx(2*Y,.0254*50);approx(D,2.25*.0254);
  approx(P.inertia,.4*P.mass*R**2);assert.equal(faces.length,18);
});
test('straight impact conserves momentum and loses exactly the COR normal energy',()=>{
  const a=ball(0,0,0),b=ball(1,D,0);a.vx=2;
  const before=energy(a);
  impact(a,b,1,0);
  approx(a.vx+b.vx,2);approx(b.vx-a.vx,2*P.ballCOR);
  approx(energy(a)+energy(b),before*(1+P.ballCOR**2)/2);
  assert.equal(b.vy,0);
});
test('30 degree cut transfers normal velocity and exhibits throw without creating momentum',()=>{
  const a=ball(0,0,0),b=ball(1,D,0);a.vx=2;
  const nx=Math.sqrt(.75),ny=.5;
  impact(a,b,nx,ny);
  approx(a.vx+b.vx,2);approx(a.vy+b.vy,0);
  approx(b.vx*nx+b.vy*ny,(1+P.ballCOR)*nx);
  const cut=Math.atan2(b.vy,b.vx);
  assert.ok(cut>Math.PI/8&&cut<Math.PI/6);
  assert.ok(a.vy<0&&a.wz>0);approx(a.wz,b.wz);
});
test('spinning ball pairs and rail contacts dissipate energy for 500 seeded velocities',()=>{
  const rng=random(2908);
  for(let i=0;i<500;i++){
    const a=ball(0,0,0),b=ball(1,D,0);
    for(const o of [a,b]){
      o.vx=rng()*4;o.vy=7*rng()-3.5;
      o.wx=rng()*200-100;o.wy=rng()*200-100;o.wz=rng()*200-100;
    }
    b.vx=-b.vx;
    const before=energy(a)+energy(b),x=a.vx+b.vx,y=a.vy+b.vy;
    impact(a,b,1,0);approx(x,a.vx+b.vx);approx(y,a.vy+b.vy);
    assert.ok(energy(a)+energy(b)<before);
    const e=energy(b);rebound(b,-1,0,i%2===0);assert.ok(energy(b)<=e+1e-12);
  }
});
test('sliding becomes pure roll at five sevenths of center-ball speed',()=>{
  const a=ball(0,0,0);a.vx=2;
  cloth(a,2/(3.5*P.slide*P.gravity));
  approx(a.vx,10/7);approx(a.wy*R,a.vx);
  const prev=a.vx;cloth(a,.2);approx(prev-a.vx,.2*P.roll*P.gravity);
});
test('rolling distance approaches v²/2a and a stopped ball stays stopped',()=>{
  const a=ball(0,0,0);a.vx=.41;a.wy=a.vx/R;
  const expected=a.vx**2/(2*P.roll*P.gravity);
  let ticks=0;
  while(!settled([a])&&ticks++<3000){a.x+=a.vx*H;cloth(a,H);}
  approx(a.x,expected,.0006);assert.ok(settled([a]));
  const x=a.x;cloth(a,2);assert.equal(a.x,x);
});
test('cue impulse uses tip speed, offset, and elevation, with a bounded tip contact',()=>{
  const a=ball(0,0,0),b=ball(0,0,0);
  strike(a,cue());strike(b,cue(0,.8,16));
  assert.ok(a.vx>b.vx&&b.wz>0&&b.wx>0);approx(a.wy,0);
  const t=tipGeometry(cue(1,-1,18));
  approx(Math.hypot(t.rx,t.ry,t.rz),R);approx(Math.hypot(t.s,t.t),P.maxOffset);
  assert.ok(strike(ball(0,0,0),{...cue(),power:70})>a.vx);
});
test('draw, near-stop and follow separate after a full hit',()=>{
  const [draw]=afterCollision(-1),[stop]=afterCollision(-.2),[follow]=afterCollision(1);
  assert.ok(draw.vx<-.35&&draw.x<-D-.06);assert.ok(follow.vx>.4&&follow.x>0);
  approx(stop.x,-D,.001);assert.equal(speed(stop),0);
});
test('opposite English reverses throw, cushion deflection and decays',()=>{
  const results=[];
  for(const sign of [1,-1]){
    const a=ball(0,0,0),b=ball(1,D,0);a.vx=1;a.wz=42*sign;
    impact(a,b,1,0);assert.equal(Math.sign(b.vy),sign);
    const c=ball(0,0,0);c.vx=1;c.wz=42*sign;
    rebound(c,-1,0);results.push(c.vy);assert.ok(c.vx<0);
    cloth(c,10);assert.equal(Math.abs(c.wz),0);
  }
  approx(results[0],-results[1]);assert.ok(Math.abs(results[0])>.1);
});
test('impact speed and incidence change the bank beyond a fixed mirror reflection',()=>{
  const ratios=[];
  for(const v of [.5,4]){
    const b=ball(0,0,0);b.vx=v;b.vy=.7;
    rebound(b,-1,0);
    assert.ok(b.vx<0&&b.vy>0&&b.vy<.7);
    ratios.push(-b.vx/v);
  }
  assert.ok(ratios[0]>ratios[1]);
});
test('pockets admit a true hit, rattle in, rattle out, and support a hanger',()=>{
  const side=x=>simulate([ball(0,x,.365)],{angle:Math.PI/2,power:27});
  const clean=side(0),rattle=side(.042),reject=side(.044);
  assert.deepEqual(clean.log.potted,[{id:0,pocket:1}]);assert.equal(clean.balls[0].state,'down');
  assert.ok(rattle.log.events.filter(e=>e.jaw).length>=2);assert.equal(rattle.log.potted.length,1);
  assert.ok(reject.log.events.filter(e=>e.jaw).length>=2);assert.equal(reject.log.potted.length,0);
  const hanging=simulate([ball(0,0,.2)],{angle:Math.PI/2,power:13.7});
  assert.ok(hanging.balls[0].y>Y-.004&&live(hanging.balls[0])&&settled(hanging.balls));
});
test('a falling ball moves below the slate before leaving play',()=>{
  const b=[ball(0,0,.6)];const log=startShot(b,{angle:Math.PI/2,power:23});
  while(!log.potted.length&&log.ticks<400)step(b,log);
  for(let i=0;i<52;i++)step(b,log);
  assert.equal(b[0].state,'fall');assert.ok(b[0].z<0);
  assert.equal(settled(b),false);
});
test('a combination passes energy through the first object, and the guide stops there',()=>{
  const balls=[ball(0,-.5,0),ball(3,0,0),ball(4,.25,0)];
  const aim=trace(balls,balls[0],0);assert.equal(aim.target.id,3);approx(aim.x,-D);
  const {log}=simulate(balls,cue());assert.equal(log.first,3);
  assert.ok(log.events.some(e=>e.id===3&&e.other===4));assert.ok(log.rails.includes(4));
});
test('a moving or still-spinning ball prevents another strike',()=>{
  const bs=rack();bs[4].wz=.01;assert.equal(startShot(bs,cue()),null);
  bs[4].wz=0;assert.ok(startShot(bs,cue()));assert.equal(startShot(bs,cue()),null);
});
test('tight break stays on the table, spreads across both sides and settles without overlap',()=>{
  for(let i=1;i<=36;i++){
    const set=rack(70+i),log=startShot(set,{angle:i%2?.001:0,power:84+i%16,lift:4});
    const initial=energy(set[0]);
    while(!settled(set)&&log.ticks<12000)step(set,log);
    assert.equal(log.guard,undefined);assert.ok(settled(set));assert.ok(log.rails.filter(Boolean).length>=4||log.potted.length);
    assert.ok(log.events.some(e=>e.type==='rail'&&e.y>0)&&log.events.some(e=>e.type==='rail'&&e.y<0));
    for(const a of set.filter(live)){
      assert.ok(Math.abs(a.x)<X+.05&&Math.abs(a.y)<Y+.05);approx(Math.hypot(...a.q),1);
      assert.ok(energy(a)<initial);
      for(const b of set.filter(live))if(b!==a)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=D-1e-7);
      for(const face of faces)assert.ok(nearFace(face,a.x,a.y).dist>=R-1e-7);
    }
  }
});
test('24, 60, 144 Hz and irregular frames give identical positions, rotations and events',()=>{
  function run(frame){
    const clock=new Clock(),set=rack(34),log=startShot(set,{...cue(),power:86,lift:4});
    let i=0;
    while(!settled(set)&&i<5000){
      clock.advance(frame[i++%frame.length],()=>{step(set,log);return !settled(set);});
    }
    assert.ok(settled(set));return {set,log};
  }
  const baseline=run([1/60]);
  for(const frame of [[1/24],[1/144],[.001,.027,.16,1/55,.008]])assert.deepEqual(run(frame),baseline);
});
test('a superspeed grazing approach still finds the swept contact',()=>{
  const b=[ball(0,-.19,D-.00001),ball(7,0,0)];
  const log=startShot(b,cue());b[0].vx=130;
  step(b,log);assert.equal(log.first,7);
});
test('a straight practice shot pots the 3 with the default stroke',()=>{
  const b=drill('Straight in');
  const {log}=simulate(b,{angle:Math.atan2(.47,.95),power:32,lift:4});
  assert.deepEqual(log.potted,[{id:3,pocket:2}]);
});
test('driving a frozen ball directly into its starting cushion does not earn the rail',()=>{
  const set=[ball(0,.32,Y-R-D-.025),ball(1,.32,Y-R)];
  const {log}=simulate(set,{power:14,angle:Math.PI/2});
  assert.equal(log.first,1);assert.ok(log.events.some(e=>e.frozen));
  assert.deepEqual(log.rails,[]);
});
test('7 mph travel agrees with a separate end-rail estimate for this cloth',()=>{
  const b=ball(0,-X+R,0);b.vx=7*.44704;b.wy=b.vx/R;
  let distance=0;const log={ticks:0,events:[],first:null};
  while(!settled([b])&&log.ticks<7500){
    const start=b.x;step([b],log,false);distance+=Math.abs(b.x-start);
  }
  // Alciatore TP B.6 evaluated at mu_r = .014, rather than the faster
  // .010 example. Keep a tighter tolerance than one tenth of a table.
  approx(distance/(2*X),2.661,.08);
});

test('a soft roll loses speed smoothly all the way to rest without an early cutoff',()=>{
  const b=ball(0,0,0),v=.3;
  b.vx=v;b.wy=v/R;
  let ticks=0;
  while(b.vx&&ticks<2400){
    const old=b.vx;
    b.x+=H*b.vx;cloth(b,H);ticks++;
    assert.ok(b.vx>=0&&b.vx<old);
    if(b.vx)approx(old-b.vx,.014*9.81*H);
    else assert.ok(old<.0022);
    approx(b.wy*R,b.vx);
  }
  assert.ok(settled([b]));
  approx(ticks*H,2.18,.02);
  approx(b.x,.3277,.0006);
});

test('the opening break and side cut finish sooner with ordinary fixed ticks',()=>{
  for(const [layout,shot,lo,hi] of [
    ['Rack',{angle:0,power:86,lift:4},5.5,6.45],
    ['Side cut',{angle:Math.atan2(.64,.59)-2.5*Math.PI/180,power:32,lift:4},4.4,5.05]
  ]){
    const result=simulate(drill(layout),shot);
    assert.ok(settled(result.balls));
    assert.ok(result.log.ticks*H>lo&&result.log.ticks*H<hi);
    assert.ok(result.log.potted.some(p=>p.id));
    assert.equal(result.log.guard,undefined);
  }
});

test('axial spin still prevents a new shot until the final turn has wound down',()=>{
  const b=ball(0,.1,0);b.wz=-30;
  for(let i=0;i<959;i++)cloth(b,H);
  assert.ok(b.wz<0&&!settled([b]));
  cloth(b,H);
  assert.equal(Math.abs(b.wz),0);
  assert.ok(settled([b]));
  approx(b.x,.1);approx(b.y,0);
});

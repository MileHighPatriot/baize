import test from 'node:test';
import assert from 'node:assert/strict';
import {ball,rack,live,X,Y,HEAD,D,canPlace} from '../src/table.js';
import {match,group,suggest,targets,validCall,place,resolve,decide,decisions,onEight,remaining} from '../src/rules.js';
import {plan} from '../src/opponent.js';
import {settled,simulate} from '../src/physics.js';

const call=(id,pocket=2)=>({id,pocket});
const post=(m,{first=3,rails=[],potted=[],firstX=.21,crossed=false,fromHead=false}={},declared=call(3))=>{
  const entries=potted.map(e=>typeof e==='number'?call(e):e);
  for(const {id} of entries)m.balls[id].state='down';
  resolve(m,{first,rails,potted:entries,firstX,crossed,fromHead},declared);
  return m;
};
function open(){const m=match();m.breaking=false;m.hand=null;return m;}
function assigned(){const m=open();m.groups=['Solids','Stripes'];return m;}
function cleared(){
  const m=assigned();
  for(const b of remaining(m,'Solids'))b.state='down';
  return m;
}
test('rack has 8 in the center, apex at foot spot, opposite groups on rear corners',()=>{
  for(let i=0;i<100;i++){
    const b=rack(i);
    assert.equal(new Set(b.map(t=>t.id)).size,16);
    assert.ok(b[0].x<HEAD);assert.equal(b[8].y**2<1e-10,true);
    assert.ok(Math.abs(b[8].x-X/2-D*Math.sqrt(3))<.00005);
    assert.ok(b.some(o=>o.x===X/2&&o.y===0));
    const corners=b.filter(o=>Math.abs(o.y)>D*1.9);
    assert.equal(corners.length,2);assert.notEqual(group(corners[0].id),group(corners[1].id));
  }
});
test('legal break pot continues with table open, dry break passes, eight can be contacted first',()=>{
  const m=post(match(),{first:8,potted:[12]},null);
  assert.deepEqual(m.groups,[null,null]);assert.equal(m.turn,0);assert.equal(m.hand,null);assert.ok(!m.breaking);
  const dry=post(match(),{rails:[3,4,5,6]},null);assert.equal(dry.turn,1);assert.ok(!dry.foul);
});
test('illegal break ignores cue-ball rails and offers both re-breaks or acceptance',()=>{
  for(const [choice,breaker] of [['rerack',1],['return',0],['accept',null]]){
    const m=post(match(),{rails:[0,1,2,3]},null);
    assert.equal(m.decision,'short');assert.equal(decisions(m).length,3);
    assert.ok(!decide(m,'spot'));assert.ok(decide(m,choice));
    assert.equal(m.breaking,breaker!==null);assert.equal(m.turn,breaker??1);
  }
});
test('break scratch limits placement and requires crossing the head string for a kitchen target',()=>{
  const m=post(match(),{potted:[0,5]},null);
  assert.equal(m.turn,1);assert.equal(m.hand,'head');assert.ok(live(m.balls[0]));
  assert.ok(!place(m,HEAD,0));assert.ok(place(m,HEAD-.03,.15));
  post(m,{first:7,fromHead:true,firstX:HEAD-.1,rails:[7]},call(7));
  assert.ok(m.foul);assert.match(m.last,/behind head/);
  const legal=post(open(),{firstX:HEAD-.1,fromHead:true,crossed:true,rails:[2]});
  assert.ok(!legal.foul);
});
test('short break plus scratch cannot accept a missing cue ball',()=>{
  const m=post(match(),{potted:[0]},null);
  assert.equal(m.decision,'shortScratch');assert.ok(!decide(m,'accept'));
  decide(m,'hand');assert.equal(m.hand,'head');assert.ok(live(m.balls[0]));
});
test('8 on break offers spotting or rerack, scratch transfers decision and head hand',()=>{
  for(const scratched of [false,true])for(const action of ['spot','rerack']){
    const m=post(match(),{potted:scratched?[0,8]:[8]},null);
    assert.equal(m.winner,null);assert.equal(m.turn,Number(scratched));
    assert.equal(decisions(m).length,2);assert.ok(decide(m,action));
    assert.ok(m.balls.every(live));assert.equal(m.breaking,action==='rerack');
    if(action==='spot'){
      assert.equal(m.hand,scratched?'head':null);
      assert.ok(m.balls.slice(1).every(b=>b.id===8||Math.hypot(b.x-m.balls[8].x,b.y-m.balls[8].y)>=D));
    }
  }
});
test('open table combination can choose stripes by hitting a solid first',()=>{
  const m=post(open(),{first:4,potted:[1,13]},call(13));
  assert.deepEqual(m.groups,['Stripes','Solids']);assert.equal(m.turn,0);
  assert.ok(!validCall(m,call(5)));assert.ok(validCall(m,call(10)));
});
test('slop stays down and never assigns a group',()=>{
  const m=post(open(),{potted:[call(3,5),9]},call(3,4));
  assert.equal(m.turn,1);assert.equal(m.groups[0],null);
  assert.ok(!live(m.balls[3]));assert.equal(m.foul,false);
});
test('an announced safety passes play even on a pot, including on an open table',()=>{
  const m=post(open(),{potted:[3]},{safe:true});
  assert.equal(m.turn,1);assert.equal(m.groups[1],null);assert.ok(!m.foul);
  const s=post(assigned(),{rails:[0]},{safe:true});assert.equal(s.turn,1);assert.ok(!s.foul);
});
test('open 8 first, opponent first, no rail and no contact all concede ball in hand',()=>{
  for(const [m,hit] of [[open(),{first:8,rails:[8]}],[assigned(),{first:10,rails:[10]}],
    [assigned(),{first:3}],[assigned(),{first:null,rails:[0]}]]){
    post(m,hit);assert.ok(m.foul);assert.equal(m.hand,'any');assert.equal(m.turn,1);
    assert.ok(place(m,.06,-.21));
  }
});
test('scratching on an otherwise successful called shot is a foul, never a group claim',()=>{
  const m=post(open(),{potted:[0,3]});
  assert.ok(m.foul);assert.equal(m.groups[1],null);assert.equal(m.turn,1);
  assert.ok(live(m.balls[0]));assert.ok(!live(m.balls[3]));assert.equal(m.hand,'any');
});
test('placing on a ball, on a rail or beyond a pocket is rejected without changing position',()=>{
  const m=match();m.hand='any';
  const b=m.balls[0];
  for(const [x,y] of [[m.balls[3].x,m.balls[3].y],[0,Y],[X,Y],[NaN,.1]]){
    assert.equal(place(m,x,y),false);assert.equal(m.balls[0],b);
  }
});
test('8 must be called after clearing the group, and a clean called 8 wins',()=>{
  const m=cleared();assert.ok(onEight(m));assert.deepEqual(targets(m).map(t=>t.id),[8]);
  post(m,{first:8,potted:[8]},call(8));assert.equal(m.winner,0);
});
test('early 8 including simultaneous clearance, wrong pocket, safety and scratch lose',()=>{
  const simultaneous=assigned();
  for(const b of remaining(simultaneous,'Solids'))if(b.id!==3)b.state='down';
  for(const [m,first,potted,c] of [[assigned(),3,[8],call(3)],[simultaneous,3,[3,8],call(3)],
    [cleared(),8,[8],call(8,0)],[cleared(),8,[8],{safe:true}],[cleared(),8,[0,8],call(8)],
    [cleared(),12,[8],call(8)]]){
    post(m,{first,potted},c);assert.equal(m.winner,1);assert.ok(m.last);
  }
});
test('scratching while aiming at the 8 leaves a live game when the 8 stays up',()=>{
  const m=post(cleared(),{first:8,potted:[0]},call(8));
  assert.equal(m.winner,null);assert.equal(m.turn,1);assert.equal(m.hand,'any');
});
test('an empty group on an open table permits a deliberate call on the 8',()=>{
  const m=cleared();m.groups=[null,null];
  assert.ok(validCall(m,call(8)));post(m,{first:8,potted:[8]},call(8));assert.equal(m.winner,0);
});
test('practice returns scratches, never changes turns and ignores competitive rulings',()=>{
  const m=match('practice');
  post(m,{first:8,potted:[0,8]},null);
  assert.equal(m.winner,null);assert.equal(m.turn,0);assert.ok(live(m.balls[0]));
  assert.equal(m.hand,'any');assert.ok(place(m,.18,.09));assert.equal(suggest(m,0),null);
});
test('all three opponent levels play complete racks without mutating the table while planning',()=>{
  for(let level=0;level<3;level++){
    const m=match('computer',34+level);
    let n=0;
    while(m.winner===null&&n++<95){
      const before=structuredClone(m);
      const s=plan(m,level);assert.deepEqual(m,before);
      if(m.hand)assert.ok(place(m,s.start.x,s.start.y));
      assert.ok(validCall(m,s.call));assert.ok(s.power<=100&&s.power>0);
      const {balls,log}=simulate(m.balls,s);assert.ok(settled(balls));assert.equal(log.guard,undefined);
      log.fromHead=m.hand==='head';m.balls=balls;
      resolve(m,log,s.call);
      if(m.decision)assert.ok(decide(m,decisions(m)[0][0]));
    }
    assert.ok(m.winner===0||m.winner===1);assert.match(m.last,/8/);
  }
});
test('equal-time contacts favor a legal first ball and concurrent rail',()=>{
  const m=assigned(),events=[{type:'rail',id:0,time:.3},{type:'ball',id:0,other:13,time:.3},{type:'ball',id:0,other:3,time:.3}];
  resolve(m,{events,first:13,firstX:0,crossed:true,rails:[],potted:[]},call(3));
  assert.equal(m.foul,false);assert.equal(m.turn,1);
  const n=assigned();events[2].time=.30002;
  resolve(n,{events,first:13,firstX:0,crossed:true,rails:[],potted:[]},call(3));
  assert.ok(n.foul);
});
test('four visits by the same object ball are not a legal break',()=>{
  const m=post(match(),{rails:[2,2,2,2]},null);
  assert.equal(m.decision,'short');
});

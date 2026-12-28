import {D,HEAD,Y,X,clamp,live,pockets,random,canPlace,ball,clearance} from './table.js';
import {targets,suggest,resolve} from './rules.js';
import {trace,simulate} from './physics.js';

export const skills = [
  {name:'Casual',trials:5,noise:.011,power:.09},
  {name:'Club',trials:14,noise:.004,power:.046},
  {name:'Expert',trials:36,noise:.0011,power:.018}
];
function clear(balls,from,to,ignore){
  const dx=to.x-from.x,dy=to.y-from.y;
  return balls.every(b=>{
    if(!live(b)||!b.id||b===ignore)return true;
    const t=clamp(((b.x-from.x)*dx+(b.y-from.y)*dy)/(dx*dx+dy*dy),0,1);
    return Math.hypot(b.x-from.x-dx*t,b.y-from.y-dy*t)>D+.001;
  });
}
function proposals(m){
  const choices=[],set=m.balls,cue=set[0];
  for(const b of targets(m))for(const p of pockets){
    const px=p.tx-b.x,py=p.ty-b.y,length=Math.hypot(px,py),nx=px/length,ny=py/length;
    const dest={x:p.tx,y:p.ty};
    if(!clear(set,b,dest,b))continue;
    const ghost={x:b.x-nx*D,y:b.y-ny*D};
    const starts=[cue];
    if(m.hand)for(const d of [.24,.42,.68,1.05,1.55]){
      const x=ghost.x-nx*d,y=ghost.y-ny*d;
      if(canPlace(set,x,y,m.hand)){starts.push(ball(0,x,y));break;}
    }
    for(const start of starts){
      if(!clear(set,start,ghost,b))continue;
      const dx=ghost.x-start.x,dy=ghost.y-start.y,d=Math.hypot(dx,dy);
      const cut=(dx*nx+dy*ny)/d;
      if(d<.001||cut<.24||Math.abs(ghost.x)>X||Math.abs(ghost.y)>Y)continue;
      if(m.hand==='head'&&b.x<HEAD)continue;
      const score=d*.75+length*.6+2*(1-cut)+d*length*.5;
      const turn=(dy*nx-dx*ny)/d;
      const offset=Math.sign(turn)*Math.min(.044,Math.abs(turn)*.17);
      const power=clamp(18+8*d+9*length+17*(1-cut),19,55);
      for(const adj of [1,0,1.65,-.4]){
        const a=Math.atan2(ny,nx)-offset*adj;
        choices.push({start,angle:Math.atan2(b.y-Math.sin(a)*D-start.y,b.x-Math.cos(a)*D-start.x),
          power,top:0,side:0,lift:4,call:{id:b.id,pocket:p.id},score:score+(adj===1?0:adj===0?.07:.27)});
      }
    }
  }
  return choices.sort((a,b)=>a.score-b.score);
}
function consider(m,c){
  const set=m.balls.slice();set[0]=c.start;
  const {balls,log}=simulate(set,{...c,power:Math.round(c.power),lift:clearance(set,c)});
  log.fromHead=m.hand==='head';
  const probe={...m,balls,groups:m.groups.slice()};
  resolve(probe,log,c.call);
  if(probe.winner!==null)return probe.winner===m.turn?200:-200;
  if(probe.foul)return -100;
  if(probe.turn===m.turn)return 100+log.potted.length-.3*c.score-.1*Math.hypot(balls[0].x,balls[0].y);
  return -c.score;
}
// Plan against a copy. Execution uses the normal input queue, with imperfect
// aim applied only after selecting a candidate. Never alter a ball in flight.
export function plan(m,level=1){
  const tier=skills[level],rng=random(m.seed*347+m.count*1033+level*79);
  const error=()=>rng()+rng()+rng()-1.5;
  if(m.breaking)return {angle:error()*.009,power:86+rng()*10,top:0,side:0,lift:4,call:null,start:m.balls[0]};
  const set=m.balls,cue=set[0],allowed=targets(m);
  const pool=proposals(m);
  let best=null,value=-Infinity;
  for(const c of pool.slice(0,tier.trials)){
    const score=consider(m,c);
    if(score>value){best=c;value=score;}
    if(score>99&&level!==2)break;
    if(score>=200)break;
  }
  if(value<0){
    // Fallback to a legal safety, trying one-rail kicks when snookered.
    let tested=0;
    for(const mirror of [b=>b,b=>({x:b.x,y:2*Y-b.y-D}),b=>({x:b.x,y:-2*Y-b.y+D}),
      b=>({x:2*X-b.x-D,y:b.y}),b=>({x:-2*X-b.x+D,y:b.y})]){
      for(const b of allowed){
        const o=mirror(b),angle=Math.atan2(o.y-cue.y,o.x-cue.x);
        const hit=trace(set,cue,angle);
        if(hit.target&&!allowed.includes(hit.target))continue;
        const c={start:cue,angle,power:o===b?38:49,side:0,top:0,lift:4,
          call:b.id===8?{id:8,pocket:pockets.reduce((a,p)=>Math.hypot(p.x-b.x,p.y-b.y)<Math.hypot(a.x-b.x,a.y-b.y)?p:a).id}:{safe:true},score:.4};
        const score=consider(m,c);tested++;
        if(score>value){best=c;value=score;}
        if(score>=-.4||tested>tier.trials)break;
      }
      if(value>=-.4||tested>tier.trials)break;
    }
  }
  if(!best){
    const b=allowed[0],angle=Math.atan2(b.y-cue.y,b.x-cue.x);
    best={start:cue,angle,power:41,side:0,top:0,lift:4,call:suggest(m,angle)};
  }
  best.angle+=error()*tier.noise;
  best.power=clamp(best.power*(1+tier.power*error()),1,100);
  return best;
}

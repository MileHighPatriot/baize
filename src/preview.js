// Preview only the moving paths needed to aim. The same fixed ticks, tip
// clearance and contact solver drive the shot. Nothing here advances the
// live table, adjudicates a call, consumes randomness or starts audio.
import {live,clearance} from './table.js';
import {P,startShot,step,settled} from './physics.js';

const MAX_TICKS=P.hz*12;
const point=b=>({x:b.x,y:b.y});
const coasting=b=>b.vx||b.vy||b.wx||b.wy;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function path(b){
  return {id:b.id,points:[point(b)],length:0,rails:0,end:null};
}
// Drop redundant points on straight sections. Keep the exact impact
// positions at rail direction changes, including fast pocket facings.
function append(track,p,corner=false){
  const points=track.points,last=points.at(-1);
  const dx=p.x-last.x,dy=p.y-last.y;
  const d=Math.hypot(dx,dy);
  if(d<1e-7){if(corner)last.corner=true;return;}
  const prev=points.at(-2);
  if(prev&&!last.corner){
    const ux=last.x-prev.x,uy=last.y-prev.y;
    if(ux*dx+uy*dy>0&&Math.abs(ux*dy-uy*dx)<.000003*(d+Math.hypot(ux,uy))){
      track.length-=Math.hypot(ux,uy);points.pop();
    }
  }
  track.length+=distance(points.at(-1),p);
  points.push(corner?{...point(p),corner:true}:point(p));
}
function finish(track,p,reason){
  append(track,p);
  track.end=reason;
}
function impactPoint(event,id){
  return event.id===id?event:{x:event.otherX,y:event.otherY};
}

export function predictShot(balls,shot){
  if(!settled(balls))return null;
  const copy=balls.filter(live).map(b=>({...b,q:b.q.slice()}));
  const white=copy.find(b=>!b.id);
  if(!white)return null;
  const stroke={side:0,top:0,lift:0,...shot};
  stroke.lift=clearance(balls,stroke);
  const log=startShot(copy,stroke);
  if(!log)return null;
  const cue=path(white);
  let current=white,track=cue,object=null,contact=null,firstTime=0,index=1;
  while(log.ticks<MAX_TICKS&&!track.end){
    step(copy,log,false);
    for(;index<log.events.length;index++){
      const e=log.events[index];
      if(e.id!==current.id&&e.other!==current.id)continue;
      if(e.type==='ball'){
        if(!object){
          contact=point(impactPoint(e,0));
          finish(cue,contact,'ball');
          const id=e.id||e.other;
          current=copy.find(b=>b.id===id);
          object=path(balls.find(b=>b.id===id));
          track=object;firstTime=e.time;
        }else{
          // A packed rack compresses nearly simultaneously. Follow the
          // struck ball out of that compression, never through its neighbor.
          if(e.time-firstTime<P.contactTime*2){object.packed=true;continue;}
          finish(object,impactPoint(e,current.id),'ball');break;
        }
      }else if(e.type==='rail'){
        if(track.rails===1){finish(track,e,'rail');break;}
        append(track,e,true);track.rails++;
      }else if(e.type==='pocket'){
        finish(track,e,'pocket');break;
      }
    }
    if(track.end)break;
    if(!live(current)||(!coasting(current)&&!log.compression)){
      finish(track,current,live(current)?'stop':'pocket');break;
    }
    // On the break the apex ball can rebound almost exactly over the
    // incoming line. Show just the initial departure from a tight cluster.
    if(track.packed&&track.length>=.24){track.end='pack';break;}
    if(log.ticks%6===0)append(track,current);
  }
  if(!track.end)finish(track,current,'limit');
  return {cue,contact,object};
}

import {HEAD,ball,drill,freePlace,live,pockets,canPlace} from './table.js';
import {trace} from './physics.js';

export const group=id=>!id||id===8?null:id<8?'Solids':'Stripes';
export const opposite=g=>g==='Solids'?'Stripes':'Solids';
export function match(mode='local',seed=34,layout='Rack',turn=0){
  const practice=mode==='practice';
  return {mode,seed,layout,turn,breaker:turn,groups:[null,null],breaking:!practice,
    balls:drill(layout,seed),hand:practice?'any':'head',count:0,
    last:'',foul:false,winner:null,decision:null};
}
export function remaining(m,g){
  return m.balls.filter(b=>b.id&&live(b)&&group(b.id)===g);
}
export function onEight(m){
  const g=m.groups[m.turn];
  return g?!remaining(m,g).length:!remaining(m,'Solids').length||!remaining(m,'Stripes').length;
}
export function targets(m){
  const g=m.groups[m.turn];
  return m.balls.filter(b=>b.id&&live(b)&&
    (m.mode==='practice'||m.breaking||(b.id===8?onEight(m):!g||group(b.id)===g)));
}
export function place(m,x,y){
  if(!m.hand||!canPlace(m.balls,x,y,m.hand))return false;
  m.balls[0]=ball(0,x,y);return true;
}
function restore(m,id,area='any'){
  const pos=freePlace(m.balls,area,id);
  m.balls[id]=ball(id,pos.x,pos.y);
}
export function suggest(m,angle){
  if(m.breaking||m.mode==='practice')return null;
  const allowed=targets(m),cue=m.balls[0],hit=trace(m.balls,cue,angle);
  let target=hit.target;
  if(!allowed.includes(target)){
    target=allowed.reduce((best,b)=>{
      const x=b.x-cue.x,y=b.y-cue.y;
      const score=(Math.cos(angle)*x+Math.sin(angle)*y)/Math.hypot(x,y);
      return score>best.score?{b,score}:best;
    },{score:-2}).b;
  }
  if(!target)return {safe:true};
  const from=target===hit.target?hit:cue;
  const dx=target.x-from.x,dy=target.y-from.y;
  let pocket=0,best=-Infinity;
  for(const p of pockets){
    const x=p.tx-target.x,y=p.ty-target.y;
    const score=(x*dx+y*dy)/Math.hypot(x,y);
    if(score>best){best=score;pocket=p.id;}
  }
  return {id:target.id,pocket};
}
export function validCall(m,call){
  return m.breaking||m.mode==='practice'||!!(call&&(call.safe||
    (targets(m).some(b=>b.id===call.id)&&pockets[call.pocket])));
}
function foulTurn(m,reason,area='any'){
  m.turn=1-m.turn;m.hand=area;m.foul=true;
  restore(m,0,area);m.last=reason+' · Ball in hand';
}
function breakResult(m,log,scratch,objects){
  const eight=objects.includes(8);
  const short=!objects.length&&new Set(log.rails.filter(Boolean)).size<4;
  m.breaking=false;
  if(eight){
    m.decision=scratch?'foulEight':'cleanEight';
    m.last=scratch?'8 on the break with a scratch':'8 on the break';
    if(scratch)m.turn=1-m.turn;
    m.foul=scratch;return;
  }
  if(short){
    m.turn=1-m.turn;m.foul=true;
    m.last=(scratch?'Scratch · ':'')+'Illegal break · Fewer than four balls reached a rail';
    m.decision=scratch?'shortScratch':'short';return;
  }
  if(scratch){foulTurn(m,'Scratch on the break','head');m.last+=' behind head string';return;}
  if(!objects.length)m.turn=1-m.turn;
  m.last=objects.length?'Break · Sank '+objects.join(', ')+' · Table open':'Dry break · Table open';
}
export function decisions(m){
  const options={
    cleanEight:[['spot','Spot 8 and continue'],['rerack','Break again']],
    foulEight:[['spot','Spot 8 and take ball in hand'],['rerack','Break yourself']],
    short:[['accept','Play as it lies'],['rerack','Break yourself'],['return','Let opponent break again']],
    shortScratch:[['hand','Take ball in hand'],['rerack','Break yourself'],['return','Let opponent break again']]
  };
  return options[m.decision]||[];
}
export function decide(m,value){
  if(!decisions(m).some(([v])=>v===value))return false;
  const choice=m.decision;m.decision=null;
  if(value==='rerack'||value==='return'){
    const turn=value==='rerack'?m.turn:1-m.turn;
    Object.assign(m,match(m.mode,m.seed+1,'Rack',turn));
    m.last='Re-rack · New break';
  }else{
    if(value==='spot')restore(m,8);
    if(choice==='foulEight'||value==='hand'){m.hand='head';restore(m,0,'head');}
    m.last=value==='spot'?'8 re-spotted':value==='hand'?'Play behind the head string':'Table accepted';
    m.foul=false;
  }
  return true;
}
// Called once after the final spin and pocket animation. Derive the pre-shot
// situation from the pot log so clearing a group and sinking 8 together loses.
export function resolve(m,log,call){
  m.count++;m.hand=null;m.foul=false;
  const pots=log.potted,ids=pots.map(p=>p.id),scratch=ids.includes(0);
  const objects=ids.filter(Boolean),g=m.groups[m.turn];
  if(m.mode==='practice'){
    m.hand='any';
    if(scratch)restore(m,0);
    m.last=(scratch?'Scratch · Cue ball returned':objects.length?'Sank '+objects.join(', '):
      log.first?'First contact · '+log.first:'No contact');
    if(!m.balls.some(b=>b.id&&live(b)))m.last='Table cleared · Choose a new drill or re-rack';
    return;
  }
  if(m.breaking){breakResult(m,log,scratch,objects);return;}
  const before=gg=>remaining(m,gg).length+objects.filter(n=>group(n)===gg).length;
  const on8=g?before(g)===0:(!before('Solids')||!before('Stripes'))&&call?.id===8;
  const legal=n=>on8?n===8:g?group(n)===g:n!==8;
  // Exactly simultaneous split hits favor the legal ball. A cushion hit
  // resolved earlier in the same instant still counts after first contact.
  const cueHit=log.events?.find(e=>e.type==='ball'&&(!e.id||!e.other));
  const ties=cueHit?log.events.filter(e=>Math.abs(e.time-cueHit.time)<1e-6):[];
  const first=ties.filter(e=>e.type==='ball'&&(!e.id||!e.other))
    .map(e=>e.id||e.other).find(legal)??log.first;
  const badFirst=!legal(first);
  const railAfter=log.rails.length||ties.some(e=>e.type==='rail'&&!e.frozen);
  const above=log.firstX<HEAD&&!log.crossed;
  const issue=scratch?'Scratch':!first?'No object ball hit':
    log.fromHead&&above?'First contact behind head string':
    badFirst?'Wrong ball first · Hit '+first:
    !pots.length&&!railAfter?'No rail after contact':'';
  const eight=pots.find(p=>p.id===8);
  if(eight){
    const loss=!on8?'8 pocketed early':issue?issue+' on the 8':
      call?.safe||call?.id!==8?'8 pocketed without a call':
      call.pocket!==eight.pocket?'8 in the wrong pocket':'';
    m.winner=loss?1-m.turn:m.turn;m.foul=!!loss;
    m.last=loss||'8 made in the called pocket';return;
  }
  if(issue){foulTurn(m,issue);return;}
  const made=!call.safe&&pots.some(p=>p.id===call.id&&p.pocket===call.pocket);
  if(made){
    if(!g){
      m.groups[m.turn]=group(call.id);m.groups[1-m.turn]=opposite(group(call.id));
    }
    m.last='Made '+call.id+' · '+(g?'Continue':m.groups[m.turn]+' claimed');
  }else{
    m.turn=1-m.turn;
    m.last=call.safe?'Safety · Turn passes':objects.length?'Call missed · Sank '+objects.join(', '):'Miss · Turn passes';
  }
}

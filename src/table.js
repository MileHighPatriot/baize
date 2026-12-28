// Right-handed, metres. +x from head to foot, +y towards the far long rail, +z up.
export const R = 0.028575, D = 2*R, X = 1.27, Y = 0.635, HEAD = -X/2;
export const C = 0.116/Math.SQRT2, S = 0.064, RUBBER = 0.051, CAP = 0.145;
export const NOSE = D*0.635, TIP_LIMIT = .47;
export const CHALK = Object.freeze({x:-.81,y:-.721});
export const pockets = [
  [-1,1,'Head left'],[0,1,'Left side'],[1,1,'Foot left'],
  [1,-1,'Foot right'],[0,-1,'Right side'],[-1,-1,'Head right']
].map(([sx,sy,name],id) => ({
  id,sx,sy,name, x:sx*(X+.029), y:sy*(Y+(sx?.029:.063)), radius:sx?.064:.056,
  // Target on the mouth, slightly inside the slate cut.
  tx:sx*(X-.010), ty:sy*(Y+(sx?-.010:.011))
}));
export const rails=[], faces=[];
function rail(x,y,tx,ty,length,ox,oy,sideA,sideB) {
  const a=sideA?S:C, b=length-(sideB?S:C);
  const slopeA=-1/Math.tan((sideA?76:38)*Math.PI/180);
  const slopeB=1/Math.tan((sideB?76:38)*Math.PI/180);
  const at=(u,v)=>({x:x+u*tx+v*ox,y:y+u*ty+v*oy});
  const start=at(a,0),end=at(b,0);
  const backA=at(a+RUBBER*slopeA,RUBBER),backB=at(b+RUBBER*slopeB,RUBBER);
  rails.push({a,b,at,tx,ty,ox,oy,sideA,sideB,slopeA,slopeB,length});
  for(const [p,q,jaw] of [[start,end,false],[start,backA,true],[end,backB,true]]){
    const dx=q.x-p.x, dy=q.y-p.y, len=Math.hypot(dx,dy);
    faces.push({x:p.x,y:p.y,tx:dx/len,ty:dy/len,len,jaw,
      x0:Math.min(p.x,q.x)-R,x1:Math.max(p.x,q.x)+R,
      y0:Math.min(p.y,q.y)-R,y1:Math.max(p.y,q.y)+R});
  }
}
for(const sign of [-1,1]){
  rail(-X,sign*Y,1,0,X,0,sign,false,true);
  rail(0,sign*Y,1,0,X,0,sign,true,false);
  rail(sign*X,-Y,0,1,2*Y,sign,0,false,false);
}
export const clamp=(a,lo,hi)=>Math.max(lo,Math.min(hi,a));
export const live=b=>b.state==='bed';
export function nearFace(f,x,y){
  const u=clamp((x-f.x)*f.tx+(y-f.y)*f.ty,0,f.len);
  const dx=x-f.x-u*f.tx,dy=y-f.y-u*f.ty;
  return {dx,dy,dist:Math.hypot(dx,dy)};
}
export function pocketAt(x,y){
  if(Math.abs(y)<Y-.04) return null;
  for (const p of pockets){
    if ((x-p.x)**2+(y-p.y)**2 < p.radius**2) return p;
  }
  return null;
}
export function canPlace(balls,x,y,area='any',id=0){
  if(!Number.isFinite(x+y)||Math.abs(x)>X-R||Math.abs(y)>Y-R||
      (area==='head'&&x>=HEAD-1e-6)) return false;
  return !balls.some(b=>b.id!==id&&live(b)&&(x-b.x)**2+(y-b.y)**2<(D+1e-6)**2);
}
export function freePlace(balls,area='any',id=0){
  if(id!==0){
    // Closest point on the long string, first towards the foot rail.
    for (const sign of [1,-1]){
      let x=X/2;
      for(let i=0;i<=balls.length;i++){
        const hit=balls.find(b=>b.id!==id&&live(b)&&Math.hypot(b.x-x,b.y)<D+.000001);
        if (!hit) break;
        x=hit.x+sign*Math.sqrt((D+.000002)**2-hit.y**2);
      }
      if (canPlace(balls,x,0,area,id)) return {x,y:0};
    }
  }
  for(let j=0;j<=18;j++) for(let i=0;i<9;i++){
    const x=HEAD-.03-i*.063,y=(j%2?1:-1)*Math.ceil(j/2)*.062;
    if(canPlace(balls,x,y,area,id))return {x,y};
  }
  throw Error('No space on the table');
}
export function random(seed){
  let s=seed|0;
  return ()=>{s=(Math.imul(1664525,s)+1013904223)|0; return (s>>>0)/4294967296;};
}
export function ball(id,x,y){
  return {id,x,y,z:R,vx:0,vy:0,wx:0,wy:0,wz:0,state:'bed',q:[0,0,0,1],pocket:-1,fall:0};
}
export function rack(seed=34){
  const dice=random(seed);
  const solids=[1,2,3,4,5,6,7],stripes=[9,10,11,12,13,14,15];
  const take=list=>list.splice(Math.floor(dice()*list.length),1)[0];
  const corners=[take(solids),take(stripes)];
  if(dice()<.5)corners.reverse();
  const rest=[...solids,...stripes];
  const set=[ball(0,HEAD-.045,0)];
  let k=0;
  // Several microns of packing tolerance prevent perfectly symmetric coincidences.
  const pitch=D+.000014;
  for(let i=0;i<5;i++)for(let j=0;j<=i;j++){
    const id=k===4?8:k===10?corners[0]:k===14?corners[1]:take(rest);
    const b=ball(id,X/2+i*pitch*Math.sqrt(.75)+(i?(dice()-.5)*.000008:0),
      (j-i*.5)*pitch+(i?(dice()-.5)*.000008:0));
    const spin=dice(),rot=dice();
    // Orient the apex and a few labels toward the player before the break.
    const a=k===0?-.36:k===4?-.38:-.44+(spin-.5)*.93;
    const c=k===0?-.33:k===4?-.14:(rot-.5)*2.1;
    b.q=[Math.sin(a)*Math.cos(c),Math.sin(a)*Math.sin(c),Math.cos(a)*Math.sin(c),Math.cos(a)*Math.cos(c)];
    set[id]=b; k++;
  }
  return set;
}
export function drill(name,seed=34){
  if(name==='Rack')return rack(seed);
  const set=rack(seed);
  for(const b of set)b.state='down';
  const layouts={
    'Straight in':[[0,-.55,-.27],[3,.4,.2]],
    'Side cut':[[0,-.62,-.42],[10,-.03,.22],[2,.78,-.36],[8,1,.32]],
    'Stop & draw':[[0,0,-.29],[6,0,.15]],
    'One bank':[[0,-.45,.445],[1,-.35,-.08],[8,.38,.23]],
    'Position play':[[0,-.66,0],[5,-.8,.32],[12,.05,-.28],[4,.62,.4],[8,.76,-.36]]
  };
  for(const [id,x,y] of layouts[name])set[id]=ball(id,x,y);
  return set;
}

export function clearance(balls,shot){
  const b=balls[0],dx=-Math.cos(shot.angle),dy=-Math.sin(shot.angle);
  const side=shot.side*TIP_LIMIT*R,top=shot.top*TIP_LIMIT*R;
  const px=b.x-dy*side,py=b.y+dx*side;
  const a=((dx>0?X:-X)-px)/dx,c=((dy>0?Y:-Y)-py)/dy;
  const d=Math.min(Math.abs(a),Math.abs(c));
  let angle=Math.max(shot.lift,Math.atan2(.059-R-top,d+.048)*180/Math.PI);
  const chalkX=CHALK.x-px,chalkY=CHALK.y-py;
  const behind=chalkX*dx+chalkY*dy;
  if(behind>0&&behind<1.51&&Math.abs(chalkX*dy-chalkY*dx)<.024)
    angle=Math.max(angle,Math.atan2(.085-R-top,behind-.014)*180/Math.PI);
  for(const o of balls){
    if(!live(o)||!o.id)continue;
    const x=o.x-px,y=o.y-py,dot=x*dx+y*dy,side=x*dy-y*dx;
    if(dot<.025||dot>1.5||Math.abs(side)>R+.01)continue;
    const h=Math.sqrt(Math.max(0,(R+.007+dot*.004)**2-side*side));
    angle=Math.max(angle,Math.asin(clamp((h-top)/dot,-1,1))*180/Math.PI);
  }
  return clamp(Math.ceil(angle*10)/10,0,24);
}

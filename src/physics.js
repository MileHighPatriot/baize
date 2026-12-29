import {R,D,X,Y,HEAD,NOSE,TIP_LIMIT,faces,pockets,pocketAt,nearFace,clamp,live} from './table.js';

// Parameters are in SI units. See PHYSICS.md for sources and calibration.
const mass=.1701;
export const P=Object.freeze({
  mass, inertia:.4*mass*R*R, gravity:9.81, slide:.2,
  // Medium-slow cloth. Use the full no-slip coast and axial spin decay.
  roll:.014, spin:15,
  ballCOR:.961, ballFriction:.057, railCOR:.87, railFriction:.14, noseHeight:(NOSE-R)/R,
  cueMass:.54, tipCOR:.74, maxOffset:TIP_LIMIT, deflection:.046,
  minTipSpeed:.036, tipRange:6.8, powerExponent:1.54,
  contactTime:.000185, contactSteps:56, clusterGap:.00045,
  jawCOR:.70, railSpeedLoss:.16, railSpeedFactor:.45,
  hz:480, sleep:.0018
});
export const H=1/P.hz;
const INV=2.5/R;
const EPS=1e-9;
export const speed=b=>Math.hypot(b.vx,b.vy);
export function energy(b){
  return .5*(P.mass*(b.vx*b.vx+b.vy*b.vy)+P.inertia*(b.wx*b.wx+b.wy*b.wy+b.wz*b.wz));
}
export function moving(b){
  return b.state==='fall'||(live(b)&&!!(b.vx||b.vy||b.wx||b.wy||b.wz));
}
export const settled=balls=>!balls.some(moving);
export function tipGeometry(shot){
  const a=shot.angle,e=(shot.lift||0)*Math.PI/180;
  const dx=Math.cos(a),dy=Math.sin(a),ce=Math.cos(e),se=Math.sin(e);
  let s=shot.side||0,t=shot.top||0;
  const scale=P.maxOffset/Math.max(1,Math.hypot(s,t));
  s*=scale; t*=scale;
  const back=Math.sqrt(1-s*s-t*t), along=-ce*back+se*t;
  return {dx:dx*ce,dy:dy*ce,dz:-se,
    rx:(along*dx+s*dy)*R,ry:(along*dy-s*dx)*R,rz:(back*se+ce*t)*R,s,t};
}
export function strike(b,shot){
  const {dx,dy,dz,rx,ry,rz,s,t}=tipGeometry(shot);
  const u=clamp(shot.power/100,.01,1);
  const tipSpeed=P.minTipSpeed+P.tipRange*u**P.powerExponent;
  const J=(1+P.tipCOR)*tipSpeed/(1/P.mass+1/P.cueMass+R*R*(s*s+t*t)/P.inertia);
  // Planar table support cancels the downward component. A small squirt term
  // represents shaft deflection, opposite the horizontal tip offset.
  const f=J/P.mass, q=s*P.deflection;
  b.vx=(dx-q*dy)*f; b.vy=(dy+q*dx)*f;
  b.wx=(ry*dz-rz*dy)*J/P.inertia;
  b.wy=(rz*dx-rx*dz)*J/P.inertia;
  b.wz=(rx*dy-ry*dx)*J/P.inertia;
  return speed(b);
}
export function cloth(b,dt){
  const ux=b.vx-R*b.wy,uy=b.vy+R*b.wx;
  const slip=Math.sqrt(ux*ux+uy*uy);
  let time=dt;
  if(slip>1e-10){
    const end=slip/(3.5*P.slide*P.gravity);
    const interval=Math.min(end,time), k=interval*P.slide*P.gravity/slip;
    b.vx-=k*ux; b.vy-=k*uy;
    b.wx-=k*uy*INV; b.wy+=k*ux*INV;
    time-=interval;
  }
  if(time>0){
    const v=Math.sqrt(b.vx*b.vx+b.vy*b.vy);
    const after=v-P.roll*P.gravity*time;
    if(after<P.sleep){b.vx=0;b.vy=0;}
    else {b.vx*=after/v;b.vy*=after/v;}
    b.wx=-b.vy/R;b.wy=b.vx/R;
  }
  if(b.wz)b.wz=Math.sign(b.wz)*Math.max(0,Math.abs(b.wz)-P.spin*dt);
}
// Impulses below are divided by mass. Equal and opposite linear impulses and
// the two contact torques include both sideways throw and vertical rubbing.
export function impact(a,b,nx,ny,forceStep){
  const vx=a.vx-b.vx,vy=a.vy-b.vy, vn=vx*nx+vy*ny;
  if(!forceStep&&vn<=1e-10)return 0;
  const j=forceStep??(1+P.ballCOR)*vn*.5;
  const ut=-vx*ny+vy*nx+R*(a.wz+b.wz),uz=R*((a.wx+b.wx)*ny-(a.wy+b.wy)*nx);
  let jt=-ut/7,jz=-uz/5;
  const mag=Math.sqrt(jt*jt+jz*jz),mu=P.ballFriction/(1+.25*Math.hypot(ut,uz))+.004;
  if(mag>mu*j){const k=mu*j/mag;jt*=k;jz*=k;}
  const ix=-nx*j-ny*jt,iy=-ny*j+nx*jt;
  a.vx+=ix;a.vy+=iy;b.vx-=ix;b.vy-=iy;
  a.wz+=INV*jt;b.wz+=INV*jt;
  a.wx+=INV*ny*jz;b.wx+=INV*ny*jz;
  a.wy-=INV*nx*jz;b.wy-=INV*nx*jz;
  return vn;
}
export function rebound(b,nx,ny,jaw=false){
  const vn=b.vx*nx+b.vy*ny;
  if(vn>=-1e-10)return 0;
  const vt=-b.vx*ny+b.vy*nx, wn=b.wx*nx+b.wy*ny, wt=-b.wx*ny+b.wy*nx;
  const h=P.noseHeight, c=Math.sqrt(1-h*h);
  const e=(jaw?P.jawCOR:P.railCOR)-P.railSpeedLoss*(1-Math.exp(vn*P.railSpeedFactor));
  const j=-(1+e)*vn;
  // Elevated contact at (-c*n + h*z) R. Resolve the tangent along the
  // rail and the sloping tangent up its face, with a shared friction cone.
  const ut=vt-R*(c*b.wz+h*wn);
  const uq=h*(vn+j)+R*wt;
  let jt=-ut/3.5,jq=-uq/(2.5+h*h);
  const m=Math.sqrt(jt*jt+jq*jq),limit=P.railFriction*j/c;
  if(m>limit){jt*=limit/m;jq*=limit/m;}
  b.vx+=nx*(j+h*jq)-ny*jt;b.vy+=ny*(j+h*jq)+nx*jt;
  b.wz-=INV*c*jt;
  b.wx-=INV*(h*nx*jt+ny*jq);b.wy+=INV*(nx*jq-h*ny*jt);
  return -vn;
}
function rotate(b,dt){
  const w=Math.sqrt(b.wx*b.wx+b.wy*b.wy+b.wz*b.wz);
  if(!w)return;
  const k=Math.sin(w*dt*.5)/w,c=Math.cos(w*dt*.5),x=b.wx*k,y=b.wy*k,z=b.wz*k;
  const q=b.q,[a,d,e,f]=q;
  q[0]=c*a+x*f+y*e-z*d;q[1]=c*d-x*e+y*f+z*a;
  q[2]=c*e+x*d-y*a+z*f;q[3]=c*f-x*a-y*d-z*e;
}
// Continuous time of entry into a disk (Minkowski sum of the two bodies).
export function hitTime(x,y,u,v,r,limit){
  const dot=x*u+y*v;
  if(dot>=-1e-12)return Infinity;
  const outside=x*x+y*y-r*r;
  if(outside<=1e-13)return 0;
  const vv=u*u+v*v, disc=dot*dot-vv*outside;
  if(disc<=0)return Infinity;
  const t=outside/(-dot+Math.sqrt(disc));
  return t<=limit?t:Infinity;
}
export function faceTime(f,x,y,u,v,limit){
  const ax=x-f.x,ay=y-f.y,l=ax*f.tx+ay*f.ty,w=ay*f.tx-ax*f.ty;
  const du=u*f.tx+v*f.ty,dw=v*f.tx-u*f.ty;
  let best=Infinity;
  if(w*dw<0){
    const t=Math.max(0,(Math.abs(w)-R)/Math.abs(dw));
    if(t<=limit && l+du*t>=0 && l+du*t<=f.len)best=t;
  }
  if(l<=0||l+du*limit<=0)best=Math.min(best,hitTime(ax,ay,u,v,R,limit));
  if(l>=f.len||l+du*limit>=f.len)best=Math.min(best,hitTime(ax-f.len*f.tx,ay-f.len*f.ty,u,v,R,limit));
  return best;
}
function nextHit(balls,limit){
  let time=limit, found=null;
  for(let i=0;i<balls.length;i++){
    const b=balls[i];
    if(!live(b))continue;
    const {x,y,vx,vy}=b;
    for(let j=i+1;j<balls.length;j++){
      const o=balls[j];
      if(!live(o))continue;
      const dx=x-o.x,dy=y-o.y,du=vx-o.vx,dv=vy-o.vy;
      if(Math.abs(dx)>D+Math.abs(du)*time+EPS || Math.abs(dy)>D+Math.abs(dv)*time+EPS)continue;
      const t=hitTime(dx,dy,du,dv,D,time);
      if(t<=time){time=t;found={b,o,t};}
    }
    if(!vx&&!vy)continue;
    const mx=Math.abs(vx)*time+EPS,my=Math.abs(vy)*time+EPS;
    if(Math.abs(y)<Y-R-my && Math.abs(x)<X-R-mx)continue;
    for(const f of faces){
      if(x<f.x0-mx||x>f.x1+mx||y<f.y0-my||y>f.y1+my)continue;
      const t=faceTime(f,x,y,vx,vy,time);
      if(t<=time){time=t;found={b,f,t};}
    }
    if(Math.abs(y)>Y-.042-my){
      for(const p of pockets){
        const dx=x-p.x,dy=y-p.y;
        if(Math.abs(dx)>p.radius+mx||Math.abs(dy)>p.radius+my)continue;
        const t=hitTime(dx,dy,vx,vy,p.radius,time);
        if(t<=time){time=t;found={b,p,t};}
      }
    }
  }
  return found;
}
function falling(b,dt){
  const p=pockets[b.pocket];
  b.fall+=dt;
  const t=b.fall;
  b.z=R-.5*P.gravity*t*t;
  b.x+=b.vx*dt;b.y+=b.vy*dt;
  const dx=b.x-p.x,dy=b.y-p.y,d=Math.hypot(dx,dy);
  const k=Math.max(0,1-dt*9);
  b.vx=(b.vx-100*dx*dt)*k;b.vy=(b.vy-100*dy*dt)*k;
  if(d>p.radius-R&&dx*b.vx+dy*b.vy>0){
    const vn=(b.vx*dx+b.vy*dy)/d;
    b.vx-=1.14*vn*dx/d;b.vy-=1.14*vn*dy/d;
  }
  if(t>.22){b.state='down';b.vx=b.vy=b.wx=b.wy=b.wz=0;}
}
export function startShot(balls,shot){
  const cue=balls.find(b=>b.id===0);
  if(!cue||!live(cue)||!settled(balls))return null;
  const strength=strike(cue,shot);
  const frozen=[];
  balls.forEach((b,i)=>{
    if(!live(b))return;
    faces.forEach((f,j)=>{
      if(nearFace(f,b.x,b.y).dist<=R+1e-6)frozen.push({i,j});
    });
  });
  return {frozen,first:null,firstX:null,crossed:false,rails:[],potted:[],ticks:0,
    events:[{type:'cue',speed:strength,id:0,x:cue.x,y:cue.y,time:0}]};
}
// A ball frozen to a rail at the start must leave it before a return
// to the same rail counts. Independent facings share the same rail index.
function unfreeze(balls,log){
  if(!log.frozen?.length)return;
  log.frozen=log.frozen.filter(({i,j})=>{
    const b=balls[i];
    return live(b)&&nearFace(faces[j],b.x,b.y).dist<R+.00015;
  });
}
function railEvent(balls,log,b,f,v,time){
  const frozen=log.frozen?.some(({i,j})=>balls[i]===b&&Math.floor(j/3)===Math.floor(faces.indexOf(f)/3));
  if(!frozen&&log.first!==null&&!log.rails.includes(b.id))log.rails.push(b.id);
  log.events.push({type:'rail',jaw:f.jaw,frozen:!!frozen,speed:v,x:b.x,y:b.y,id:b.id,time});
}
// Near a cluster several contacts overlap in *time*. Resolve their compression
// together with a short compliant substep instead of giving all the energy to
// whichever pair happens to be first. The spring and damper act only in compression.
const CONTACT=P.contactTime, MICRO=CONTACT/P.contactSteps;
const stiffness=.5*(Math.PI/CONTACT)**2;
const damping=-Math.log(P.ballCOR)/CONTACT;
function cluster(balls,a,b){
  for(const o of balls)if(live(o)&&o!==a&&o!==b&&
    ((a.x-o.x)**2+(a.y-o.y)**2<(D+P.clusterGap)**2||(b.x-o.x)**2+(b.y-o.y)**2<(D+P.clusterGap)**2))
    return true;
  return false;
}
function compress(balls,log,orientation,left){
  let elapsed=0;
  const active=balls.filter(live),contacts=log.compression||new Set(),pairs=[];
  log.compression=null;
  for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
    const a=active[i],b=active[j];
    if((a.x-b.x)**2+(a.y-b.y)**2<(D+.025)**2)pairs.push([a,b]);
  }
  while(elapsed<left-1e-11){
    const dt=Math.min(MICRO,left-elapsed);
    let count=0;
    for(const pair of pairs){
      const a=pair[0],b=pair[1];
      const dx=b.x-a.x,dy=b.y-a.y,dd=dx*dx+dy*dy;
      if(dd>D*D+1e-12||!live(a)||!live(b))continue;
      const d=Math.sqrt(dd),nx=dx/d,ny=dy/d;
      const v=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
      if(d>=D-1e-12&&v<1e-8)continue;
      count++;
      const impulse=(stiffness*(D-d)+damping*v)*dt;
      if(impulse<=0)continue;
      const key=a.id*16+b.id;
      if(!contacts.has(key)){
        contacts.add(key);
        if(log.first===null&&(!a.id||!b.id)){
          const target=a.id?a:b;log.first=target.id;log.firstX=target.x;
        }
        log.events.push({type:'ball',id:a.id,other:b.id,speed:v,x:a.x,y:a.y,otherX:b.x,otherY:b.y,time:(log.ticks+1)*H-left+elapsed});
      }
      impact(a,b,nx,ny,impulse);
    }
    if(!count&&(elapsed>0||contacts.size))break;
    for(const b of balls){
      if(b.state==='down')continue;
      if(orientation)rotate(b,dt);
      if(b.state==='fall'){falling(b,dt);continue;}
      b.x+=dt*b.vx;b.y+=dt*b.vy;
      if(!b.id&&log.first===null&&b.x>=HEAD)log.crossed=true;
      if(Math.abs(b.x)<X-R&&Math.abs(b.y)<Y-R)continue;
      const time=(log.ticks+1)*H-left+elapsed+dt;
      const p=pocketAt(b.x,b.y);
      if(p){
        b.state='fall';b.fall=0;b.pocket=p.id;
        log.potted.push({id:b.id,pocket:p.id});
        log.events.push({type:'pocket',speed:speed(b),x:b.x,y:b.y,id:b.id,time});
        continue;
      }
      for(const f of faces){
        if(b.x<f.x0||b.x>f.x1||b.y<f.y0||b.y>f.y1)continue;
        const {dx,dy,dist}=nearFace(f,b.x,b.y);
        if(dist>=R)continue;
        const nx=dx/dist,ny=dy/dist;
        b.x+=nx*(R-dist);b.y+=ny*(R-dist);
        const v=rebound(b,nx,ny,f.jaw);
        if(v>0)railEvent(balls,log,b,f,v,time);
      }
    }
    unfreeze(balls,log);
    elapsed+=dt;
  }
  if(elapsed>=left-1e-11&&contacts.size)log.compression=contacts;
  return elapsed;
}

export function step(balls,log,orientation=true){
  let left=H,iterations=0;
  if(log.compression)left-=compress(balls,log,orientation,left);
  while(left>1e-11){
    const hit=nextHit(balls,left),dt=hit?hit.t:left;
    if(dt>0)for(const b of balls){
      if(b.state==='down')continue;
      if(orientation)rotate(b,dt);
      if(b.state==='fall'){falling(b,dt);continue;}
      b.x+=dt*b.vx;b.y+=dt*b.vy;
      if(!b.id&&log.first===null&&b.x>=HEAD)log.crossed=true;
    }
    unfreeze(balls,log);
    left-=dt;
    if(!hit)break;
    const {b,o,f,p}=hit;
    const time=(log.ticks+1)*H-left;
    if(p){
      b.state='fall';b.fall=0;b.pocket=p.id;
      log.potted.push({id:b.id,pocket:p.id});
      log.events.push({type:'pocket',speed:speed(b),x:b.x,y:b.y,id:b.id,time});
    }else if(o&&left>1e-11&&cluster(balls,b,o)){
      left-=compress(balls,log,orientation,left);
    }else if(o){
      const dx=o.x-b.x,dy=o.y-b.y,d=Math.hypot(dx,dy),nx=dx/d,ny=dy/d;
      const v=impact(b,o,nx,ny);
      if(d<D){
        const push=(D-d)*.5+1e-12;
        b.x-=nx*push;b.y-=ny*push;o.x+=nx*push;o.y+=ny*push;
      }
      if(v>0){
        if(log.first===null&&(!b.id||!o.id)){
          const target=b.id?b:o;log.first=target.id;log.firstX=target.x;
        }
        log.events.push({type:'ball',id:b.id,other:o.id,speed:v,x:b.x,y:b.y,otherX:o.x,otherY:o.y,time});
      }
    }else{
      const {dx,dy,dist}=nearFace(f,b.x,b.y),nx=dx/dist,ny=dy/dist;
      const v=rebound(b,nx,ny,f.jaw);
      b.x+=nx*Math.max(0,R-dist+1e-12);b.y+=ny*Math.max(0,R-dist+1e-12);
      if(v>0)railEvent(balls,log,b,f,v,time);
    }
    // A roundoff-scale trapped contact should consume time without crossing
    // a cushion. Normal gameplay breaks out long before this guard.
    if(++iterations>90){log.guard=(log.guard||0)+1;break;}
  }
  for(const b of balls)if(live(b)&&(b.vx||b.vy||b.wx||b.wy||b.wz))cloth(b,H);
  log.ticks++;
}
export class Clock {
  constructor(){this.reset();}
  reset(){this.acc=0;}
  advance(seconds,tick){
    this.acc+=seconds*P.hz;
    while(this.acc>=1-1e-9){
      this.acc-=1;
      if(tick()===false){this.reset();break;}
    }
  }
}
export function simulate(balls,shot,seconds=35){
  const copy=balls.map(b=>({...b,q:b.q.slice()})), log=startShot(copy,shot);
  if(!log)throw Error('Shot needs a stationary cue ball');
  while(log.ticks<seconds*P.hz&&!settled(copy))step(copy,log,false);
  return {balls:copy,log};
}
// Projection stops at the first actual face, jaw, throat or ball.
export function trace(balls,b,angle,limit=3){
  const u=Math.cos(angle),v=Math.sin(angle);
  let len=limit,target=null,face=null;
  for(const o of balls){
    if(!live(o)||o===b)continue;
    const t=hitTime(b.x-o.x,b.y-o.y,u,v,D,len);
    if(t<len){len=t;target=o;}
  }
  for(const f of faces){
    const t=faceTime(f,b.x,b.y,u,v,len);
    if(t<len){len=t;target=null;face=f;}
  }
  for(const p of pockets){
    const t=hitTime(b.x-p.x,b.y-p.y,u,v,p.radius,len);
    if(t<len){len=t;target=null;face=null;}
  }
  return {x:b.x+len*u,y:b.y+len*v,len,target,face};
}

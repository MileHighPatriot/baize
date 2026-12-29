import {X,Y,CAP,R,clamp} from './table.js';
const T=globalThis.THREE;
const PI=Math.PI;
export class CameraRig{
  constructor(){
    this.camera=new T.PerspectiveCamera(27,1,.006,85);
    this.camera.up.set(0,0,1);
    this.pose=null;this.cueHeight=.19;this.offset=new T.Vector2();
    this.snap=true;this.home();
  }
  resize(width,height,insetTop=0,insetBottom=0){
    this.w=width;this.h=height;
    this.portrait=height>width*1.06;
    this.narrow=width<760||width/height<=.8;this.compact=height<=570&&width>height;
    this.safeTop=this.compact?54:this.narrow?134:125;
    this.safeBottom=this.compact?74:this.narrow?185:151;
    if(this.portrait){this.safeTop=139;this.safeBottom=202;}
    this.safeTop+=Math.max(0,insetTop-(this.compact?5:this.narrow?6:18));
    this.safeBottom+=Math.max(0,insetBottom-(this.compact?5:this.narrow?9:17));
    if(!this.orbited)this.yaw=this.portrait?Math.PI/2-.055:.213;
    this.snap=true;this.dirty=true;
  }
  home(){
    this.resetOrbit();this.switch('cue');
  }
  resetOrbit(){
    this.orbited=false;this.yaw=this.portrait?PI/2-.055:.213;this.pitch=.804;
  }
  // Player choices persist for the rack. Playback and placement can show
  // another view temporarily without changing how the next shot is aimed.
  switch(mode,{temporary=false}={}){
    if(!temporary)this.aimMode=mode;
    if(mode==='table'&&this.mode===mode)this.resetOrbit();
    this.mode=mode;this.zoom=1;this.offset.set(0,0);this.dirty=true;
  }
  orbit(x,y){
    if(this.mode!=='table')this.switch('table');
    this.aimMode='table';
    this.yaw+=x;this.pitch=clamp(this.pitch+y,.23,PI/2-.007);
    this.orbited=true;this.dirty=true;
  }
  pan(dx,dy){
    const limit=Math.max(0,this.zoom-1);
    this.offset.x=clamp(this.offset.x+dx,-limit,limit);
    this.offset.y=clamp(this.offset.y+dy,-limit,limit);
    this.dirty=true;
  }
  magnify(factor,u=0,v=0){
    const old=this.zoom;
    this.zoom=clamp(old*factor,.80,this.mode==='cue'?1.55:2.75);
    const k=this.zoom/old;
    this.pan((u-this.offset.x)*(1-k),(v-this.offset.y)*(1-k));
  }
  frame(){
    const top=this.mode==='top';
    const yaw=top?(this.portrait?PI/2:0):this.yaw;
    const pitch=top?PI/2-.00001:this.pitch;
    const az=Math.sin(yaw),ay=Math.cos(yaw),co=Math.cos(pitch),si=Math.sin(pitch);
    const fov=top?4:this.portrait?35:27;
    const tangent=Math.tan(fov*PI/360);
    const width=this.w,height=this.h;
    const allowedWidth=this.compact?.81:width<700?.954:.922;
    const allowedHeight=clamp(1-(this.safeBottom+this.safeTop)/height,this.portrait?.34:.47,.795);
    let near=1.57,far=168,dx=0,dy=0;
    for(let iter=0;iter<20;iter++){
      const d=(near+far)*.5;
      let x0=10,x1=-10,y0=10,y1=-10;
      for(const a of [-1,1])for(const b of [-1,1])for(const z of [.055,-.065]){
        const x=a*(X+CAP),y=b*(Y+CAP);
        const rel=x*az+y*ay;
        const h=(d+rel*co-z*si)*tangent;
        const u=(x*ay-y*az)/h*height/width,v=(rel*si+z*co)/h;
        x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);
      }
      dx=-(x1+x0)/2;dy=-(y1+y0)/2;
      if(x1-x0>allowedWidth*2||y1-y0>allowedHeight*2)near=d;else far=d;
    }
    const center=(this.safeBottom-this.safeTop)/height;
    return {at:new T.Vector3(),distance:far,yaw,pitch,tan:tangent/this.zoom,
      sx:dx*this.zoom+this.offset.x,sy:dy*this.zoom+center+this.offset.y};
  }
  cue(b,angle,lift){
    const rise=Math.max(this.cueHeight,.11+Math.tan(lift*PI/180)*.70);
    const back=this.portrait?.84:.67;
    const reach=.63;
    const pitch=Math.atan2(rise-R,reach+back);
    // Fit the line of play above the controls even with an elevated bridge.
    // Compute projected bounds before lens shift using the eye-to-ball depth.
    const s=Math.sin(pitch),c=Math.cos(pitch),h=rise-R;
    const bound=(d,pad)=>(d*s-h*c+pad)/(d*c+h*s);
    const lo=bound(back,-R-.014),hi=bound(back+2.81,R+.020);
    const bottom=Math.max(-.584,2*this.safeBottom/this.h-1);
    const top=1-2*this.safeTop/this.h;
    const visible=Math.max(.55,top-bottom);
    const tan=Math.max(Math.tan((this.portrait?24:17)*PI/180),(hi-lo)/visible)/this.zoom;
    const sy=Math.max(bottom-lo/tan,Math.min(.056,top-hi/tan));

    return {at:new T.Vector3(b.x+Math.cos(angle)*reach,b.y+Math.sin(angle)*reach,R),
      distance:Math.hypot(back+reach,rise-R),yaw:PI/2-angle,pitch,
      tan,sx:0,sy};
  }
  update(dt,b,shot,noMotion=false,immediate=false){
    if(this.dirty||!this.goal){
      this.goal=this.mode==='cue'?this.cue(b,shot.angle,shot.lift):this.frame();
      this.dirty=false;
    }
    const t=this.goal;
    let changed=false;
    if(!this.pose||this.snap||noMotion||immediate){
      this.pose={...t,at:t.at.clone()};this.snap=false;
    }else{
      const c=this.pose,f=1-Math.exp(-Math.min(.08,dt)*16);
      const angle=t.yaw-c.yaw;
      c.yaw=t.yaw-Math.atan2(Math.sin(angle),Math.cos(angle));
      // Interpolate the visible span, keeping framing steady across the
      // long overhead lens and the short near-eye lens.
      let span=c.tan*c.distance;
      const goalSpan=t.tan*t.distance;
      if(Math.abs(goalSpan-span)>.00002){span+=(goalSpan-span)*f;changed=true;}
      else span=goalSpan;
      for(const k of ['pitch','yaw','sx','sy','distance']){
        const diff=t[k]-c[k];c[k]+=diff*f;
        if(Math.abs(diff)>.00004)changed=true;else c[k]=t[k];
      }
      c.tan=span/c.distance;
      c.at.lerp(t.at,f);
      if(c.at.distanceTo(t.at)>.00003)changed=true;else c.at.copy(t.at);
    }
    const {yaw,pitch,at,tan,distance,sx,sy}=this.pose;
    const camera=this.camera,co=Math.cos(pitch);
    camera.position.set(-Math.sin(yaw)*co,-Math.cos(yaw)*co,Math.sin(pitch)).multiplyScalar(distance).add(at);
    camera.lookAt(at);camera.fov=Math.atan(tan)*360/PI;
    // Move the near plane with the camera. A fixed 6 mm near plane makes
    // pearl inlays and shadows z-fight on the long overhead lens.
    camera.near=Math.max(.024,distance-3.2);
    camera.far=distance+13;
    camera.aspect=this.w/this.h;
    camera.setViewOffset(this.w,this.h,-sx*this.w/2,sy*this.h/2,this.w,this.h);
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    return changed;
  }
  project(x,y,z=R){
    const v=new T.Vector3(x,y,z).project(this.camera);
    return {x:(v.x+1)*this.w/2,y:(1-v.y)*this.h/2};
  }
  pick(x,y,z=R){
    const c=this.camera,dir=new T.Vector3(x/this.w*2-1,1-y/this.h*2,.55).unproject(c).sub(c.position).normalize();
    if(dir.z>=-.002)return null;
    return dir.multiplyScalar((z-c.position.z)/dir.z).add(c.position);
  }
}

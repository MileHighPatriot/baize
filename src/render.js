import {R,Y,HEAD,pockets,clearance} from './table.js';
import {tipGeometry} from './physics.js';
import {makeGuide} from './guide.js';
import {table,ballSet,cueStick,mesh} from './geometry.js';
import {pigment} from './materials.js';
import {room} from './room.js';
import {CameraRig} from './camera.js';
const T=globalThis.THREE;
export const fabrics=[['Juniper',0x087a70],['Tournament blue',0x1979a9],['Bottle green',0x1b7547]];
function line(parent,color,opacity=1,dashed=false){
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0],3));
  const mat=new (dashed?T.LineDashedMaterial:T.LineBasicMaterial)({color,transparent:true,opacity,depthWrite:false,
    ...(dashed?{dashSize:.015,gapSize:.010}:{})});
  const l=new T.Line(geom,mat);parent.add(l);l.renderOrder=4;l.frustumCulled=false;
  l.to=(x,y,u,v,z)=>{
    geom.attributes.position.setXYZ(0,x,y,z);geom.attributes.position.setXYZ(1,u,v,z);
    geom.attributes.position.needsUpdate=true;
    if(dashed)l.computeLineDistances();
  };
  return l;
}
function ring(parent,r,width,color,opacity){
  const m=new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide});
  const ring=mesh(parent,new T.RingGeometry(r-width,r,72),m);ring.renderOrder=4;return ring;
}
export class View{
  constructor(canvas){
    this.canvas=canvas;this.rig=new CameraRig();
    this.gl=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
    this.scene=new T.Scene();this.scene.background=new T.Color(0x130f0c);
    const s=this.scene;
    this.cull=room(s);
    this.slate=table(s);
    this.updateBalls=ballSet(s,this.slate.cloth.uniforms.baize);
    this.stick=cueStick(s);
    this.boundary=line(s,0xffffff,.63,true);
    this.guide=makeGuide(s,ring(s,R,.0032,0xfff9db,.88));
    this.mark=ring(s,.079,.0042,0xffd68a,.92);
    this.place=ring(s,R+.014,.0032,0xffda89,.97);
    this.quality=1;this.resize();
  }
  resize(){
    const {width,height}=this.canvas.getBoundingClientRect();
    if(!width||!height)return;
    const dpr=window.devicePixelRatio||1;
    const factor=[Math.min(1,dpr),Math.min(dpr,1.65),Math.min(2.5,Math.max(1.6,dpr))][this.quality];
    const limit=Math.sqrt([1050000,3500000,7000000][this.quality]/(width*height));
    this.gl.setPixelRatio(Math.min(limit,factor));this.gl.setSize(width,height,false);
    const css=getComputedStyle(document.documentElement);
    this.rig.resize(width,height,parseFloat(css.getPropertyValue('--safe-top'))||0,
      parseFloat(css.getPropertyValue('--safe-bottom'))||0);
  }
  settings(settings){
    const color=pigment(fabrics[settings.cloth][1]);
    this.slate.cloth.uniforms.baize.value.copy(color);
    this.slate.cushion.uniforms.base.value.copy(color).multiplyScalar(.935);
    if(this.quality!==settings.quality){this.quality=settings.quality;this.resize();}
    this.rig.cueHeight=settings.height/100;this.rig.dirty=true;
  }
  render(game,dt,immediate=false){
    const {m,phase,shot,settings,placing,call,stroke,locked}=game;
    const b=m.balls[0],aim=phase==='ready'&&!placing;
    const show=aim||phase==='stroke'||(phase==='rolling'&&stroke<.26);
    const origin=locked||b;
    const draw={...shot,lift:locked?locked.lift:clearance(m.balls,shot)};
    const anim=this.rig.update(dt,origin,draw,settings.reduced,immediate);
    this.cull(this.rig.camera);
    this.updateBalls(m.balls);
    this.stick.visible=!!show;
    const uniform=this.slate.cloth.uniforms;
    uniform.stick.value.w=0;
    if(show){
      const {dx,dy,dz,rx,ry,rz}=tipGeometry(draw),dist=game.back;
      this.stick.position.set(origin.x+rx-dx*dist,origin.y+ry-dy*dist,R+rz-dz*dist);
      this.stick.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(-dx,-dy,-dz));
      const tip=this.stick.position;
      uniform.stick.value.set(tip.x,tip.y,tip.z,1);
      uniform.axis.value.set(-Math.cos(draw.angle),-Math.sin(draw.angle),-dz);
    }
    this.guide(m.balls,draw,aim?settings.guide:0,this.rig);
    this.mark.visible=!!(aim&&call&&!call.safe);
    if(this.mark.visible){
      const p=pockets[call.pocket];this.mark.position.set(p.x,p.y,.055);
    }
    this.place.visible=!!placing;
    if(placing){
      this.place.position.set(b.x,b.y,.001);
      this.place.material.color.set(game.invalid?0xff7258:0xffda89);
    }
    this.boundary.visible=!!placing&&m.hand==='head';
    if(this.boundary.visible)this.boundary.to(HEAD,-Y,HEAD,Y,.001);
    this.gl.render(this.scene,this.rig.camera);
    return anim;
  }
}

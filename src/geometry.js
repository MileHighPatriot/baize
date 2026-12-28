import {X,Y,R,rails,pockets,CAP,RUBBER,NOSE,CHALK} from './table.js';
import {surface,shader,clothMaterial,contactMaterial,ballMaterial} from './materials.js';
const T=globalThis.THREE;
export function mesh(parent,g,mat,x=0,y=0,z=0){
  const o=new T.Mesh(g,mat);o.position.set(x,y,z);parent.add(o);return o;
}
export function box(parent,mat,x,y,z,w,d,h){
  return mesh(parent,new T.BoxGeometry(w,d,h),mat,x,y,z);
}
export function cyl(parent,mat,x,y,z,top,bottom,h,segments=32){
  const g=new T.CylinderGeometry(top,bottom,h,segments);
  g.rotateX(Math.PI/2);
  return mesh(parent,g,mat,x,y,z);
}
export function rod(parent,mat,a,b,r){
  const start=new T.Vector3(...a),end=new T.Vector3(...b);
  const obj=cyl(parent,mat,0,0,0,r,r,start.distanceTo(end),10);
  obj.position.copy(start).lerp(end,.5);
  obj.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),end.sub(start).normalize());
  return obj;
}
export function lathe(parent,mat,x,y,points,steps=40){
  const g=new T.LatheGeometry(points.map(([r,z])=>new T.Vector2(r,z)),steps);
  g.rotateX(Math.PI/2);
  return mesh(parent,g,mat,x,y,0);
}
function extrude(parent,mat,shape,z,depth,bevel=.0008){
  const g=new T.ExtrudeGeometry(shape,{depth,curveSegments:28,bevelEnabled:!!bevel,
    bevelSegments:3,bevelSize:bevel,bevelThickness:bevel});
  return mesh(parent,g,mat,0,0,z);
}
// Static geometry is batched once per material to keep the room cheap on phones.
export function batch(group){
  group.updateMatrixWorld(true);
  const buckets=new Map();
  for(const o of [...group.children]){
    if(!o.isMesh||o.material.transparent)continue;
    if(!buckets.has(o.material))buckets.set(o.material,[]);
    buckets.get(o.material).push(o);
  }
  for(const [m,items] of buckets){
    if(items.length<2)continue;
    const pos=[],norm=[],uv=[];
    for(const o of items){
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      g.applyMatrix4(o.matrix);
      for(const [list,k] of [[pos,'position'],[norm,'normal'],[uv,'uv']]){
        const a=g.getAttribute(k);
        if(a)for(const x of a.array)list.push(x);
        else for(let i=0;i<g.getAttribute('position').count*2;i++)list.push(0);
      }
      g.dispose();group.remove(o);o.geometry.dispose();
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    mesh(group,g,m);
  }
}
function profile(parent,mat,rail,points,limits,cap=true){
  const {at,a,b,slopeA,slopeB,tx,ty,ox,oy}=rail;
  const pos=[],norm=[],uv=[];
  const coords=([v,z],end)=>{
    const u=limits?limits[end]:end?b+v*slopeB:a+v*slopeA;
    const p=at(u,v);return [p.x,p.y,z];
  };
  function add(p,n){pos.push(...p);norm.push(...n);uv.push(p[0],p[1]);}
  for(let i=1;i<points.length;i++){
    const p=points[i-1],q=points[i],dz=q[1]-p[1],dv=q[0]-p[0],d=Math.hypot(dz,dv);
    const n=[-ox*dz/d,-oy*dz/d,dv/d];
    const quad=[coords(p,0),coords(p,1),coords(q,1),coords(q,0)];
    for(const j of [0,1,2,0,2,3])add(quad[j],n);
  }
  if(cap)for(const end of [0,1]){
    const s=end?1:-1,t=limits?0:end?slopeB:slopeA,d=Math.hypot(1,t);
    const n=[(tx-ox*t)*s/d,(ty-oy*t)*s/d,0];
    for(let i=1;i<points.length-1;i++)for(const j of [0,i,i+1])add(coords(points[j],end),n);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  mesh(parent,g,mat);
}
function pocket(parent,p,hide,brass,black){
  const {sx,sy,x,y,radius}=p;
  // Open-backed pocket well with a floor well below the speed cloth.
  mesh(parent,new T.CylinderGeometry(radius+.0003,radius,.174,64,1,true).rotateX(Math.PI/2),black,x,y,-.087);
  cyl(parent,black,x,y,-.175,radius,radius,.008,64);
  const shape=new T.Shape();
  if(sx){
    shape.moveTo(-.073,.051);shape.lineTo(-.0311,.051);
    shape.absarc(.029,.029,.064,Math.PI-.351,-Math.PI/2+.351,true);
    shape.lineTo(.051,-.073);shape.lineTo(.141,-.073);shape.lineTo(.141,.041);
    shape.absarc(.041,.041,.10,0,Math.PI/2,false);
    shape.lineTo(-.073,.141);shape.closePath();
  }else{
    shape.moveTo(-.09,.051);shape.lineTo(-.0547,.051);
    shape.absarc(0,.063,.056,Math.PI+.216,-.216,true);
    shape.lineTo(.09,.051);shape.lineTo(.09,.141);shape.lineTo(-.09,.141);shape.closePath();
  }
  const pad=extrude(parent,hide,shape,-.087,.138,.0026);
  pad.scale.set(sx||1,sy,1);pad.position.set(sx*X,sy*Y,-.087);
  // A piped, stitched leather cap above a thin metal belt.
  const band=extrude(parent,brass,shape,-.068,.003,.0007);
  band.scale.set(sx||1,sy,1);band.position.set(sx*X,sy*Y,-.068);
  const low=extrude(parent,black,shape,-.175,.084,.001);
  low.scale.set(sx||1,sy,1);low.position.set(sx*X,sy*Y,-.175);
  const hardware=sx?[[-.044,.095],[.095,-.044]]:[[-.073,.095],[.073,.095]];
  for(const [u,v] of hardware){
    const px=sx*X+(sx||1)*u,py=sy*(Y+v);
    cyl(parent,black,px,py,.0537,.0056,.006,.0005,20);
    cyl(parent,brass,px,py,.054,.004,.005,.0006,20);
  }
  const start=sx?-1.18:-.15,end=sx?2.75:Math.PI+.15;
  const arc=new T.TorusGeometry(radius+.005,.0023,8,60,end-start);
  arc.rotateZ(start);const lip=mesh(parent,arc,black,x,y,.0518);
  lip.scale.set(sx||1,sy,1);
  // Small running stitches follow the piping around the pocket liner.
  const thread=surface(0x9e7954,'flat',.045);
  const n=sx?28:19,rad=radius+.012;
  for(let i=0;i<n;i++){
    const angle=start+(end-start)*(i+.5)/n;
    const at=a=>[x+(sx||1)*Math.cos(a)*rad,y+sy*Math.sin(a)*rad,.05394];
    rod(parent,thread,at(angle-.034),at(angle+.034),.00056);
  }
}
function plate(parent,rail,brass){
  const pos=rail.at(rail.length/2,.094);
  const c=document.createElement('canvas');c.width=512;c.height=112;
  const g=c.getContext('2d');
  const grad=g.createLinearGradient(0,0,0,112);
  grad.addColorStop(0,'#a48052');grad.addColorStop(.35,'#ffe5a2');grad.addColorStop(1,'#a0733b');
  g.fillStyle=grad;g.fillRect(0,0,512,112);
  g.strokeStyle='#4e3719';g.lineWidth=5;g.strokeRect(9,9,494,94);
  g.font='bold 64px Georgia';g.textAlign='center';g.fillStyle='#2b1b11';
  g.fillText('B A I Z E',256,79);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  mesh(parent,new T.PlaneGeometry(.142,.031),new T.MeshBasicMaterial({map:tex}),pos.x,pos.y,.0523).rotation.z=-Math.PI/2;
}
export function table(scene){
  const group=new T.Group();scene.add(group);
  const railWood=surface(0x5b2e1d,'walnut',.18),wood=surface(0x58301b,'walnut',.09);
  const brass=surface(0xc49653,'metal',.34),black=surface(0x080608,'hide',.012);
  const pearl=surface(0xffedcc,'flat',.16),leather=surface(0x251d1b,'hide',.15);
  const band=surface(0x1f1411,'walnut',.12);
  const cushion=surface(0x0b786c,'cloth',.025);
  const cloth=clothMaterial();
  mesh(group,new T.PlaneGeometry(2*(X+RUBBER+.0001),2*(Y+RUBBER+.0001)),cloth);
  box(group,band,0,0,-.226,2*X-.04,2*Y-.04,.082);
  for(const p of pockets)pocket(group,p,leather,brass,black);
  for(const rail of rails){
    const {sideA,sideB,length,at,tx,ty,ox}=rail;
    const limits=[sideA?.09:.073,length-(sideB?.09:.073)];
    profile(group,cushion,rail,[[.051,-.001],[.021,.011],[.003,.031],[.0007,.034],
      [0,NOSE],[.0008,.0382],[.003,.0396],[.044,.0506],[.048,.0511],[.051,.0505]]);
    profile(group,railWood,rail,[[.05,-.014],[.05,.049],[.052,.051],[.054,.052],
      [.13,.052],[.1335,.051],[.137,.049],[.14,.045],[.142,.039],[.142,.016],[.14,.009],[.135,.006]],limits);
    profile(group,black,rail,[[.0512,.0515],[.0524,.0517]],limits,false);
    for(const v of [.058,.129]){
      profile(group,brass,rail,[[v,.0521],[v+.00085,.0521]],limits,false);
    }
    profile(group,brass,rail,[[.14,-.001],[.142,.003],[.142,.006],[.14,.008]],limits);
    profile(group,band,rail,[[.121,-.065],[.142,-.061],[.144,-.056],[.144,-.004],[.142,-.002],[.122,.001]],limits);
    profile(group,brass,rail,[[.14,-.052],[.1445,-.051],[.1445,-.047],[.14,-.045]],limits);
    profile(group,wood,rail,[[.073,-.209],[.10,-.193],[.13,-.163],[.14,-.079],[.14,-.065],[.106,-.062]],limits);
    profile(group,band,rail,[[.071,-.222],[.104,-.218],[.111,-.21],[.11,-.195],[.097,-.19]],limits);
    profile(group,brass,rail,[[.111,-.209],[.1114,-.206]],limits,false);
    for(let j=1;j<4;j++){
      if(ox===-1&&j===2){plate(group,rail,brass);continue;}
      const p=at(.3175*j,.094);
      const g=new T.Shape();
      g.moveTo(-.0069,0);g.lineTo(0,.0152);g.lineTo(.0069,0);g.lineTo(0,-.0152);g.closePath();
      const inlay=extrude(group,pearl,g,.0521,.00015,.00004);
      inlay.position.set(p.x,p.y,.0521);inlay.rotation.z=Math.atan2(ty,tx);
    }
  }
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const x=sx*1.048,y=sy*.489;
    lathe(group,wood,x,y,[[.11,-.76],[.099,-.699],[.074,-.65],[.06,-.595],[.069,-.553],[.09,-.51],[.114,-.496],[.116,-.475],
      [.088,-.457],[.088,-.433],[.12,-.409],[.128,-.377],[.10,-.323],[.145,-.27],[.143,-.184]]);
    for(const z of [-.483,-.736,-.313])cyl(group,brass,x,y,z,.117,.117,.016,36);
    cyl(group,black,x,y,-.755,.115,.114,.016,36);
  }
  batch(group);
  const chalk=new T.Group();scene.add(chalk);
  const blue=surface(0x467a8f,'cloth',.012),paper=surface(0x173442,'flat',.03);
  box(chalk,blue,0,0,.012,.024,.024,.024);
  box(chalk,paper,0,0,.010,.0244,.0244,.019);
  for(const z of [.003,.0165])box(chalk,brass,0,0,z,.0246,.0246,.00082);
  cyl(chalk,surface(0x263d4b,'flat',.006),0,0,.02415,.0064,.006,.0003,24);
  cyl(chalk,surface(0x3f6177,'flat',.009),0,0,.02435,.004,.004,.00016,20);
  chalk.position.set(CHALK.x,CHALK.y,.0522);chalk.rotation.z=.24;
  return {group,cloth,cushion,chalk};
}
export function ballSet(scene,cloth){
  const positions=Array.from({length:16},()=>new T.Vector3(0,0,-2));
  const geo=new T.SphereGeometry(R,52,36);
  const balls=positions.map((_,i)=>{
    const orb=mesh(scene,geo,ballMaterial(i,positions,cloth));
    const shade=mesh(scene,new T.PlaneGeometry(.188,.188),contactMaterial());
    shade.renderOrder=1;
    return {orb,shade};
  });
  return function update(state){
    for(const b of state){
      const {orb,shade}=balls[b.id];
      orb.visible=b.state!=='down';shade.visible=b.state==='bed';
      if(!orb.visible){positions[b.id].set(0,0,-2);continue;}
      orb.position.set(b.x,b.y,b.z);
      positions[b.id].copy(orb.position);
      orb.quaternion.fromArray(b.q);
      shade.position.set(b.x*1.004,b.y*1.009,.00022);
    }
  };
}
export function cueStick(scene){
  const group=new T.Group();scene.add(group);
  const maple=surface(0xf3cc8b,'maple',.128),ivory=surface(0xfff3cd,'flat',.17);
  const ebony=surface(0x171516,'walnut',.14),brass=surface(0xb67c40,'metal',.25);
  const leather=surface(0x19302c,'hide',.05),tip=surface(0x437b92,'hide');
  const butt=surface(0x823d21,'walnut',.21);
  const section=(m,start,end,r1,r2)=>cyl(group,m,0,0,(start+end)*.5,r2,r1,end-start,32);
  section(tip,0,.004,.0057,.0063);section(leather,.004,.006,.0063,.00635);
  section(ivory,.006,.029,.00635,.00645);section(maple,.029,.727,.00645,.0106);
  section(ebony,.727,.76,.0106,.0107);section(brass,.734,.751,.01072,.01072);
  section(butt,.76,1.054,.0107,.014);
  section(leather,1.054,1.377,.014,.015);section(ebony,1.377,1.473,.015,.0158);
  for(const p of [.765,.777,1.039,1.047,1.387,1.394,1.443])section(brass,p,p+.003,.011+Math.min(1,(p-.76)/.62)*.0048,.011+Math.min(1,(p-.76)/.62)*.0048);
  section(ivory,1.449,1.468,.016,.016);section(ebony,1.47,1.482,.014,.011);
  batch(group);return group;
}

import {R} from './table.js';
import {trace} from './physics.js';
import {predictShot} from './preview.js';

const T=globalThis.THREE;

// Expand a line at ball-center height by a few screen pixels. Projection,
// clipping and depth testing stay in the 3D scene, including in Cue view.
// A normal WebGL line is only one device pixel on high-density phones.
function stroke(scene,object){
  const size=new T.Vector2();
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{viewport:{value:size},ink:{value:new T.Color(object?0xffda84:0xfffbea)}},
    vertexShader:`
      uniform vec2 viewport;
      attribute vec4 stamp;
      varying vec2 lineCoords;
      void main(){
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
        p.xy+=2.*stamp.xy/viewport*p.w;
        gl_Position=p;
        lineCoords=stamp.zw;
      }`,
    fragmentShader:`
      uniform vec3 ink;
      varying vec2 lineCoords;
      void main(){
        float edge=abs(lineCoords.y);
        float opacity=${object?'0.98':'0.85'};
        ${object?'':'opacity*=1.-smoothstep(5.5,6.5,mod(lineCoords.x,10.0));'}
        vec3 color=mix(ink,vec3(.018,.035,.025),smoothstep(.50,.77,edge));
        gl_FragColor=vec4(color,opacity*(1.-smoothstep(.53,1.,edge)));
        #include <colorspace_fragment>
      }`
  });
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(new T.BufferGeometry(),mat);
  scene.add(mesh);
  mesh.frustumCulled=false;mesh.renderOrder=object?6:4;
  let room=0,position,stamp,count;
  function vertex(p,dx,dy,d,edge){
    position.setXYZ(count,p.x,p.y,R);
    stamp.setXYZW(count++,dx,dy,d,edge);
  }
  function reserve(n){
    if(room>=n)return;
    room=Math.max(96,2*n);
    mesh.geometry.dispose();
    mesh.geometry=new T.BufferGeometry();
    position=new T.BufferAttribute(new Float32Array(room*3),3).setUsage(T.DynamicDrawUsage);
    stamp=new T.BufferAttribute(new Float32Array(room*4),4).setUsage(T.DynamicDrawUsage);
    mesh.geometry.setAttribute('position',position);
    mesh.geometry.setAttribute('stamp',stamp);
  }
  return (track,rig)=>{
    mesh.visible=false;
    if(!track||track.length<=R)return;
    const {points}=track;
    size.set(rig.w,rig.h);
    reserve(6*points.length+12);count=0;
    const width=object?1.72:1.13;
    const view=rig.camera.matrixWorldInverse.elements;
    const screen=points.map(p=>({
      ...rig.project(p.x,p.y),
      depth:-(view[2]*p.x+view[6]*p.y+view[10]*R+view[14])
    }));
    const lengths=[0];
    let turn=0;
    for(let i=1;i<points.length;i++){
      const p=screen[i-1],q=screen[i];
      lengths.push(lengths[i-1]+Math.hypot(q.x-p.x,q.y-p.y));
      if(points[i].corner)turn=lengths[i];
    }
    const total=lengths.at(-1);
    const radius=rig.h*rig.camera.projectionMatrix.elements[5]*R/(2*screen[0].depth);
    // Use the first visible leg, then the return if the first leg is
    // almost entirely behind the object ball in a low cue view.
    const span=(turn||total)-radius;
    const arrowAt=span>9?radius+Math.max(4.5,Math.min(span*.46,Math.max(8,span*.35)))
      :turn&&total-turn>22?turn+Math.min(68,(total-turn)*.35):Infinity;
    const arrowScale=span>9&&span<15 ? .64 : rig.w<760||rig.h<520 ? .88 : 1;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      const p=screen[i-1],q=screen[i],d=lengths[i-1];
      const len=lengths[i]-d;
      if(len<.01)continue;
      const ux=(q.x-p.x)/len,uy=(p.y-q.y)/len;
      const ox=-uy*width,oy=ux*width;
      vertex(a,-ox,-oy,d,-1);vertex(a,ox,oy,d,1);vertex(b,ox,oy,d+len,1);
      vertex(a,-ox,-oy,d,-1);vertex(b,ox,oy,d+len,1);vertex(b,-ox,-oy,d+len,-1);
      if(object&&d<=arrowAt&&arrowAt<d+len&&p.depth>0&&q.depth>0){
        // Interpolate in screen space so the arrow clears the ball even
        // when looking nearly horizontally down the cue.
        const s=(arrowAt-d)/len;
        const t=s*p.depth/((1-s)*q.depth+s*p.depth);
        const center={x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y)};
        const k=arrowScale;
        const tip=(x,y)=>vertex(center,k*(ux*x-uy*y),k*(uy*x+ux*y),0,0);
        tip(5.7,0);tip(-4.3,4.5);tip(-2.2,0);
        tip(5.7,0);tip(-4.3,-4.5);tip(-2.2,0);
      }
    }
    if(object&&total>radius+3&&track.end==='stop'){
      const end=points.at(-1);
      const v=(x,y)=>vertex(end,x,y,0,0);
      v(0,3.4);v(3.4,0);v(0,-3.4);v(0,3.4);v(-3.4,0);v(0,-3.4);
    }
    mesh.visible=count>0;
    mesh.geometry.setDrawRange(0,count);
    position.needsUpdate=stamp.needsUpdate=true;
  };
}

export function makeGuide(scene,ghost){
  const white=stroke(scene,false),gold=stroke(scene,true);
  let last=null;
  return (balls,shot,level,rig)=>{
    let cue,contact,object;
    const b=balls[0];
    if(level===3){
      // The live layout is stationary while aiming. Invalidate when the
      // player shoots or enters placement, even if they retry the same aim.
      if(!last||last.balls!==balls||last.x!==b.x||last.y!==b.y||
        last.angle!==shot.angle||last.side!==shot.side||last.top!==shot.top||
        last.power!==shot.power||last.lift!==shot.lift){
        last={balls,x:b.x,y:b.y,...shot,result:predictShot(balls,shot)};
      }
      if(last.result)({cue,contact,object}=last.result);
    }else{
      last=null;
      if(level>0){
        const hit=trace(balls,b,shot.angle,level===1?.31:3);
        cue={points:[b,hit],length:hit.len};
        if(level===2&&hit.target)contact=hit;
      }
    }
    white(cue,rig);gold(object,rig);
    ghost.visible=!!contact;
    if(contact){
      // At a very low angle the center-height ring crosses the printed
      // number. Keep the contact footprint on the cloth in that view.
      const amount=Math.min(1,Math.max(0,(rig.pose.pitch-.22)/.30));
      ghost.position.set(contact.x,contact.y,.001+(R-.001)*amount);
    }
  };
}

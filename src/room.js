import {random} from './table.js';
import {box,cyl,mesh,lathe,rod,batch} from './geometry.js';
import {shader,surface} from './materials.js';
const T=globalThis.THREE;
function floorMaterial(){
  return shader(`
    vec2 p=W.xy,q=abs(p);
    float noise=mist(p*.5);
    vec2 a=vec2(p.x+.16*p.y,p.y-.16*p.x);
    float row=floor(a.y/.148);
    float shift=fract(sin(row*37.6)*84.3);
    a.x+=shift*1.52;
    vec2 cell=floor(a/vec2(1.16,.148));
    float hue=fract(8.5*sin(dot(cell,vec2(.68,2.62))));
    vec2 uv=fract(a/vec2(1.16,.148));
    float seam=min(min(uv.x,1.-uv.x)*7.84,min(uv.y,1.-uv.y));
    float t=timber(a*vec2(.43,.71)+shift*3.);
    vec3 oak=vec3(.46,.28,.165)*t*(.73+hue*.27);
    oak*=.6+.4*smoothstep(.0,.017,seam);
    oak+=.038*edge(abs(seam-.02),.008);
    float reflectance=blob((p-vec2(.25,2.5))*vec2(.42,1.2));
    oak+=vec3(.2,.15,.113)*reflectance*(.8+noise*.35);
    float edgeRug=min(1.835-q.x,1.19-q.y);
    vec3 col=oak*(1.-.64*edge(-edgeRug,.023));
    if(edgeRug>=0.){
      vec2 tile=abs(fract(p*vec2(4.,5.))-.5);
      float line=tile.x+tile.y;
      float pat=edge(abs(line-.31),.023)+.8*edge(abs(line-.21),.022)+.6*edge(line-.052,.05);
      float fr=(1.-smoothstep(.0,.005,abs(edgeRug-.023)))+edge(abs(edgeRug-.046),.002)+edge(abs(edgeRug-.148),.003)+edge(abs(edgeRug-.163),.003);
      float side=1.-smoothstep(.036,.048,abs(edgeRug-.095));
      float along=(1.835-q.x>1.19-q.y)?p.x:p.y;
      float diamond=abs(fract(along*8.)-.5)*.127+abs(edgeRug-.095);
      float embroidery=edge(abs(diamond-.036),.004)+edge(abs(diamond-.02),.003)+edge(diamond-.006,.001);
      float fade=.92+.5*mist(p*.049)+.26*mist(p*1.12);
      col=mix(vec3(.16,.14,.135)+vec3(.09,.055,.024)*pat,vec3(.27,.124,.067),side*.85);
      col+=vec3(.33,.236,.132)*(.9*fr+.85*side*embroidery);
      col*=fade*(1.+noise*.17);
      col*=.54+.46*smoothstep(.0,.011,edgeRug);
    }
    float tableShadow=smoothstep(-.24,.54,max(q.x-1.36,q.y-.76));
    float spill=blob(p*vec2(.32,.46));
    float warm=blob((q-vec2(2.3,2.6))*vec2(1.06,.88));
    float base=.21+.42*spill;
    col*=vec3(base)+vec3(.78,.52,.24)*warm;
    col*=.12+.88*tableShadow;
    col*=1.-.92*blob((q-vec2(.2,2.6))*vec2(.71,2.32));
    col*=1.-.88*blob((q-vec2(1.05,.49))*vec2(4.,4.));
    col*=.45+.55*smoothstep(0.,.76,min(4.2-q.x,3.1-q.y));
    gl_FragColor=vec4(col,1.);
  `);
}
function wallMaterial(w){
  return shader(`
    vec2 p=vec2((U.x-.5)*width,(U.y-.5)*4.+1.2);
    float row=floor(p.y*11.);
    vec2 uv=vec2(p.x*4.3+mod(row,2.)*.5,p.y*11.);
    vec2 block=floor(uv);uv=fract(uv);
    float variation=fract(sin(dot(block,vec2(44.13,.68)))*73.1);
    float joint=min(min(uv.x,1.-uv.x)*2.4,min(uv.y,1.-uv.y))+.033*mist(p*.75);
    float grout=edge(joint-.024,.035);
    vec3 brick=mix(vec3(.35,.192,.118),vec3(.22,.152,.13),variation);
    brick*=1.+.23*mist(p*.48)+.23*mist(p*.11)+.33*mist(p*.018);
    brick=mix(brick,vec3(.23,.19,.15),grout);
    float halo=blob((abs(p)-vec2(1.79,.92))*vec2(1.76,1.5));
    float hot=blob((p-vec2(sign(p.x)*1.79,.98))*vec2(5.,2.2));
    float ambient=.23+.14*blob(p*vec2(.43,.53));
    brick*=ambient+vec3(1.,.76,.43)*(halo*1.48+hot*2.09);
    brick*=.32+.68*smoothstep(.255,.62,p.y);
    gl_FragColor=vec4(brick,1.);
  `,{width:{value:w}},'uniform float width;');
}
function picture(){
  const c=document.createElement('canvas');c.width=1024;c.height=512;
  const ctx=c.getContext('2d'),dice=random(403);
  const g=ctx.createLinearGradient(0,0,0,512);
  g.addColorStop(0,'#282e33');g.addColorStop(.51,'#c39055');g.addColorStop(1,'#503c34');
  ctx.fillStyle=g;ctx.fillRect(0,0,1024,512);
  ctx.fillStyle='#f4c584';ctx.beginPath();ctx.arc(638,169,60,0,2*Math.PI);ctx.fill();
  for(let j=0;j<6;j++){
    const color=['#856756','#72554b','#543e35','#393337','#28292c','#161a1d'][j];
    ctx.fillStyle=color;ctx.beginPath();
    let delta=0;
    for(let i=0;i<1024;i++){
      delta=delta*.976+dice()*5-2.5;
      const z=200+j*45+Math.cos(i*.016+j)*23+Math.sin(i*.007+2*j)*45+delta;
      ctx.lineTo(i,z);
    }
    ctx.lineTo(1024,512);ctx.lineTo(0,512);ctx.fill();
  }
  for(let i=0;i<70000;i++){
    ctx.fillStyle=dice()<.48?'#120e0a13':'#ffe9cd14';
    ctx.fillRect(dice()*1024,dice()*512,2,1);
  }
  ctx.fillStyle='#130e087e';ctx.fillRect(0,0,1024,512);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map});
}
// Upholstery is a continuous tensioned surface. A staggered grid of buttons
// pulls the leather into the frame. Model the depressions so highlights and
// silhouette follow the viewing direction at a player's eye height.
function banquette(parent,oak,trim,leather,dark){
  const y=-.44;
  const cover=shader(`
    vec3 col=vec3(.235,.107,.067);
    vec2 uv=vec2(W.x+W.y*.41,W.z+W.y*.17);
    float pores=.095*mist(uv*2.8)+.14*mist(uv*.55)+.22*mist(uv*.041);
    vec3 light=normalize(vec3(-W.x*.59,-W.y*.56,1.43-W.z));
    float graze=pow(1.-sat(dot(n,v)),4.);
    float glint=pow(sat(dot(r,light)),9.);
    float rim=pow(sat(dot(r,normalize(vec3(-sign(W.x)*.79,-sign(W.y)*.49,.45)))),18.);
    float spill=.6+.4*smoothstep(-.38,.24,W.z)+.22*smoothstep(.62,1.3,abs(W.x));
    float crease=.49+.51*(1.-smoothstep(2.762,2.826,abs(W.y)));
    col=col*(.49+.57*sat(dot(n,light))+pores)*spill*crease;
    col+=vec3(1.,.69,.4)*(.056*graze+.094*glint+.07*rim)*spill*crease;
    gl_FragColor=vec4(col,1.);
  `);
  const rounded=(x,y,z,w,l,h,r)=>{
    const geom=new T.BoxGeometry(w,l,h,8,8,8);
    const {position:v,normal:n}=geom.attributes;
    const limit=new T.Vector3(w/2-r,l/2-r,h/2-r),lo=limit.clone().negate();
    for(let i=0;i<v.count;i++){
      const p=new T.Vector3().fromBufferAttribute(v,i);
      const q=p.clone().clamp(lo,limit),d=p.sub(q).normalize();
      n.setXYZ(i,d.x,d.y,d.z);q.addScaledVector(d,r);v.setXYZ(i,q.x,q.y,q.z);
    }
    return mesh(parent,geom,cover,x,y,z);
  };
  box(parent,dark,0,y,-.612,2.68,.71,.193);
  box(parent,oak,0,y,-.51,2.73,.714,.058);
  box(parent,trim,0,y-.355,-.50,2.73,.01,.009);
  rounded(0,-.153,-.082,2.47,.238,.692,.044);
  const bead=(x,y,z,r,mat)=>{
    const pin=mesh(parent,new T.SphereGeometry(r,10,7),mat,x,y,z);
    pin.scale.y=.59;
  };
  const d=.234,e=.156;
  function relief(x,z){
    const a=x/d,b=(z+.272)/e;
    const k=Math.round(b),u=a-k*.5,v=b-k;
    const dx=(u-Math.round(u))*d,dy=v*e;
    const rim=Math.min(1.17-Math.abs(x),z+.35,.238-z);
    const f=Math.max(0,Math.min(1,rim/.065));
    const fold=(axis)=>Math.exp(-Math.pow(Math.sin(axis*Math.PI)*5.5,2));
    const pleat=(fold(a-b*.5)+fold(a+b*.5))*.0048;
    return -.269-f*(.059-.056*Math.exp(-(dx*dx+dy*dy)/.00265)-pleat);
  }
  const geo=new T.PlaneGeometry(2.34,.588,140,56),verts=geo.attributes.position;
  for(let i=0;i<verts.count;i++){
    const x=verts.getX(i),z=verts.getY(i)-.056;
    verts.setXYZ(i,x,relief(x,z),z);
  }
  geo.computeVertexNormals();mesh(parent,geo,cover);
  for(let j=0;j<4;j++)for(let k=-5;k<5;k++){
    const x=(k+(j%2)*.5)*d,z=-.272+e*j;
    if(Math.abs(x)<1.16)bead(x,relief(x,z)-.014,z,.0134,leather);
  }
  rounded(0,-.224,.246,2.36,.119,.089,.042);
  rod(parent,leather,[-1.15,-.278,.223],[1.15,-.278,.223],.004);
  for(const sign of [-1,1]){
    const x=1.248*sign;
    box(parent,oak,1.237*sign,y-.26,-.713,.097,.104,.1);
    const arm=cyl(parent,cover,x,y,-.076,.129,.129,.765,40);
    arm.rotation.x=Math.PI/2;
    rounded(x,y,-.306,.248,.742,.468,.044);
    const pipe=mesh(parent,new T.TorusGeometry(.115,.004,8,44),leather,x,y-.384,-.076);
    pipe.rotation.x=Math.PI/2;
    for(let i=0;i<=12;i++){
      const angle=Math.PI*i/12;
      bead(x+.1*Math.cos(angle),y-.386,-.076+.1*Math.sin(angle),.0054,trim);
    }
  }
  for(let j=-1;j<=1;j++){
    const x=.748*j;
    rounded(x,y-.054,-.419,.743,.58,.143,.045).rotation.x=.035;
    rod(parent,leather,[x-.341,y-.346,-.388],[x+.341,y-.346,-.388],.0035);
  }
}
export function room(scene){
  const oak=surface(0x392118,'walnut',.045),trim=surface(0x936631,'metal',.08);
  const dark=surface(0x0f0c0a,'flat',.02),leather=surface(0x4a2117,'hide',.06);
  const warm=new T.MeshBasicMaterial({color:0xffd699});
  const shine=shader(`vec2 p=U-.5;gl_FragColor=vec4(1.,.55,.18,.38*exp(-28.*dot(p,p)));`,{},'',
    {transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  mesh(scene,new T.PlaneGeometry(16,14),floorMaterial(),0,0,-.762);
  const walls=[],shaft=surface(0xbe9160,'maple',.04);
  for(let j=0;j<4;j++){
    const group=new T.Group();scene.add(group);
    const width=j%2?6.2:8.4;
    group.rotation.z=j*Math.PI/2;
    group.position.set(-Math.sin(group.rotation.z)*(j%2?4.2:3.1),Math.cos(group.rotation.z)*(j%2?4.2:3.1),0);
    const plane=(m,x,y,z,w,h)=>{
      const item=mesh(group,new T.PlaneGeometry(w,h),m,x,y,z);
      item.rotation.x=Math.PI/2;return item;
    };
    plane(wallMaterial(width),0,0,1.2,width,4);
    box(group,oak,0,-.04,-.281,width,.08,.965);
    for(let i=-6;i<=6;i++){
      box(group,dark,i*.632,-.089,-.285,.022,.026,.942);
      box(group,oak,i*.632,-.11,-.286,.013,.024,.934);
    }
    box(group,dark,0,-.092,-.705,width,.035,.109);
    box(group,oak,0,-.092,.225,width,.126,.071);
    box(group,trim,0,-.157,.24,width,.006,.008);
    for(const s of [-1,1]){
      const x=s*1.79;
      box(group,dark,x,-.048,.85,.124,.079,.387);
      rod(group,trim,[x,-.058,.752],[x,-.25,.752],.017);
      cyl(group,trim,x,-.24,.80,.048,.036,.14);
      cyl(group,warm,x,-.24,.98,.1,.16,.245);
      for(const z of [.858,1.102])cyl(group,trim,x,-.24,z,z<1?.161:.101,z<1?.161:.101,.012);
      plane(shine,x,-.41,.98,1.68,1.82);
    }
    if(j%2===0){
      banquette(group,oak,trim,leather,dark);
      box(group,dark,0,-.035,.978,1.62,.089,.865);
      box(group,trim,0,-.084,.978,1.55,.016,.796);
      box(group,dark,0,-.097,.978,1.525,.011,.77);
      plane(picture(),0,-.106,.978,1.46,.71);
    }else{
      for(const z of [-.489,.554]){
        box(group,oak,0,-.187,z,1.39,.146,.096);
        box(group,trim,0,-.265,z,1.386,.01,.012);
      }
      for(let k=-4;k<=4;k++){
        const x=k*.14;
        cyl(group,k%2?leather:dark,x,-.205,-.151,.011,.016,.73);
        cyl(group,trim,x,-.205,.209,.012,.012,.022);
        cyl(group,shaft,x,-.205,.571,.006,.011,.71);
      }
    }
    batch(group);walls.push(group);
  }
  return function cull(camera){
    for(const g of walls){
      const inward=g.position.length()-g.position.dot(camera.position)/g.position.length();
      g.visible=inward>.94;
    }
  };
}

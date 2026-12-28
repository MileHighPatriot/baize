import {random} from './table.js';
const T=globalThis.THREE;
const vertex=`
varying vec3 W,N,L;
varying vec2 U;
void main(){
  W=(modelMatrix*vec4(position,1.)).xyz;
  N=normalize(transpose(inverse(mat3(modelMatrix)))*normal);
  L=position;U=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
}`;
const helpers=`
varying vec3 W,N,L;
varying vec2 U;
uniform sampler2D grain;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float mist(vec2 p){return texture2D(grain,p).r-.5;}
float g2(vec2 p){return texture2D(grain,p).g-.5;}
float blob(vec2 p){return exp(-dot(p,p));}
float edge(float x,float w){return 1.-smoothstep(0.,w,x);}
vec3 lamp(vec3 P,vec3 r,float fuzz){
  vec2 pt=P.xy+(1.26-P.z)*r.xy/max(.001,r.z);
  vec2 d=abs(pt)-vec2(1.035,.285);
  float panel=edge(max(d.x,d.y),fuzz);
  float strip=edge(max(d.x,abs(abs(pt.y)-.208)-.027),fuzz*.42);
  float bar=edge(max(d.x,abs(pt.y)-.054),fuzz*.56);
  float mask=smoothstep(.01,.15,r.z);
  return (vec3(.84,.94,1.)*strip+vec3(1.,.965,.9)*(.64*panel+.64*bar))*mask;
}
float finish(vec3 n,vec3 v){
  return .4+.45*max(n.z,0.)+.27*max(0.,dot(n,normalize(vec3(-.5,-.9,.5))));
}
float timber(vec2 uv){
  float w=mist(uv*vec2(.011,.15));
  uv.y+=w*.009+.0009*sin(14.*uv.x+uv.y*46.);
  return 1.+w*.22+mist(uv*vec2(.067,1.33))*.17+mist(uv*vec2(.47,3.))*.09+
    g2(uv*vec2(.158,.9))*.105+sin(uv.y*900.+w*4.)*.017;
}
`;
let noise;
export function grainTexture(){
  if(noise)return noise;
  const size=512,rnd=random(87961),data=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++){
    data[i*4]=rnd()*255;
    data[i*4+1]=128+64*Math.sin(2*Math.PI*i/size*3+Math.sin(2*Math.PI*(i/size|0)/size*7)*.19+(i/size|0)*Math.PI/6.4)+rnd()*34-17;
    data[i*4+2]=rnd()*255;data[i*4+3]=255;
  }
  noise=new T.DataTexture(data,size,size);
  noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.generateMipmaps=true;noise.needsUpdate=true;
  return noise;
}
export function shader(body,uniforms={},decl='',options={}){
  return new T.ShaderMaterial({vertexShader:vertex,fragmentShader:helpers+decl+`
    void main(){
      vec3 v=normalize(cameraPosition-W),n=normalize(N),r=reflect(-v,n);
      `+body+`
    }`,uniforms:{grain:{value:grainTexture()},...uniforms},side:T.DoubleSide,...options});
}
export function pigment(hex){
  return new T.Vector3((hex>>16&255)/255,(hex>>8&255)/255,(hex&255)/255);
}
export function surface(base,style='flat',shine=.06){
  const fragments={
    flat:'',
    walnut:`
      vec2 uv=abs(W.x)>1.29&&abs(W.y)<.67?W.yx:W.xy;
      uv.y+=W.z;
      float f=timber(uv);
      color*=vec3(f*f,f*f*f,f*f);
      color+=vec3(.021,.014,.006)*sin(uv.y*210.+mist(uv*.03)*7.);
      color*=1.-.3*smoothstep(.01,.11,-W.z);
    `,
    metal:`
      color*=.55+.5*abs(n.z)+.35*sin(r.z*18.+r.y*6.)+.14*mist(W.xy*2.);
      color+=vec3(1.,.91,.74)*pow(abs(r.x),40.)*.66;
    `,
    hide:`
      vec2 uv=W.xy+W.z*.6;
      color*=1.+.36*mist(uv*1.1)+.14*mist(uv*.32);
      color+=vec3(.036,.031,.021)*pow(1.-abs(dot(n,v)),3.);
    `,
    cloth:`
      color*=.94+.15*mist(W.xy*1.3+W.z*1.3)+.08*mist(W.xy*.13);
      color*=.54+.46*smoothstep(.001,.035,W.z);
      color*=1.-.25*smoothstep(.049,.052,W.z);
    `,
    maple:`
      color*=timber(U*vec2(1.,.08))*(.84+.2*abs(n.z));
    `
  };
  return shader(`
    vec3 color=base;
    `+fragments[style]+`
    float light=finish(n,v);
    float underWood=max(abs(W.x)-1.27,abs(W.y)-.635);
    if(W.z>.009 && W.z<.054 && underWood>.049){
      light*=1.-.085*smoothstep(.11,.144,underWood);
    }
    float rim=pow(1.-abs(dot(n,v)),4.);
    color*=light;
    if(W.z<-.28 && abs(W.x)<1.25 && abs(W.y)<.76)color*=.38;
    color+=shine*(lamp(W,r,.3)+vec3(.42,.26,.12)*pow(max(0.,dot(r,normalize(vec3(.38,.9,.2)))),24.)+rim*.6);
    color+=shine*.24*pow(max(0.,dot(r,normalize(vec3(-.8,-.4,.4)))),12.);
    gl_FragColor=vec4(color,1.);
  `,{base:{value:pigment(base)},shine:{value:shine}},'uniform vec3 base; uniform float shine;');
}
export function clothMaterial(){
  return shader(`
    vec2 q=abs(W.xy);
    float corner=length(q-vec2(1.299,.664))-.064;
    float middle=length(q-vec2(0.,.698))-.056;
    float lip=min(corner,middle);
    if(lip<0.)discard;
    float seam=min(1.27-q.x,.635-q.y);
    float nearPocket=smoothstep(.0,.075,min(corner,middle));
    float cushion=mix(.9,1.-.38*exp(-max(seam,0.)*55.)-.15*exp(-max(seam,0.)*255.),nearPocket);
    float light=.43+.58*blob(q*vec2(.78,1.15))+.235*blob((q-vec2(.74,.01))*vec2(1.6,1.5));
    vec2 uv=W.xy;
    float chalk=mist(uv*.048)*.06+mist(uv*.014)*.052+mist(uv*.23)*.09;
    float nap=mist(uv*1.6)*.18+mist(uv*4.)*.19;
    float fade=1.-smoothstep(.0003,.0017,max(fwidth(uv.x),fwidth(uv.y)));
    nap+=.042*fade*sin((W.y+W.x*.23)*6400.)*sin(W.x*5400.);
    float wear=(edge(abs(length(uv-vec2(.635,0.))-.029),.006)+edge(abs(q.y-.607),.008))*.024;
    // Subtle break tracks and burnishing in front of both corner mouths.
    wear+=edge(abs(uv.y+mist(uv*.015)*.007),.011)*.027*edge(abs(uv.x)-.58,.09);
    wear+=edge(abs(1.27-q.x-(.635-q.y)),.007)*.021*smoothstep(.15,.615,q.y);
    wear+=.02*edge(abs(uv.x-.832),.005)*edge(q.y-.10,.03);
    nap+=.029*mist(uv*vec2(.28,1.9));
    float sheen=pow(1.-v.z,3.)*.23;
    vec3 col=baize*(light+chalk+nap+wear)+vec3(.62,.83,.91)*sheen;
    col+=vec3(.012,.03,.024)*blob((uv+vec2(.28,.14))*vec2(1.,1.6));
    col*=cushion*(.54+.46*smoothstep(0.,.024,lip));
    float spot=length(uv-vec2(.635,0.));
    col=mix(col,vec3(.034,.15,.155),.81*edge(spot-.0105,.001));
    col+=vec3(.83,.9,.92)*edge(spot-.0014,.0006);
    if(stick.w>0.){
      vec2 rel=W.xy-stick.xy;
      float a=dot(rel,axis.xy);
      float dist=abs(rel.x*axis.y-rel.y*axis.x);
      float wid=.009+max(a,0.)*axis.z*.28+stick.z*.23;
      float falloff=exp(-dist*dist/(wid*wid));
      col*=1.-.23*falloff*smoothstep(-.018,.012,a)*edge(a-1.45,.06)*exp(-max(a,0.)*.85)*stick.w;
    }
    gl_FragColor=vec4(col,1.);
  `,{baize:{value:pigment(0x08786e)},stick:{value:new T.Vector4()},axis:{value:new T.Vector3()}},
    'uniform vec3 baize;uniform vec4 stick;uniform vec3 axis;');
}
export function contactMaterial(){
  return shader(`
    vec2 p=U*2.-1.;
    float d=length(p);
    float shade=.35*blob(p*2.98)+.51*edge(d-.127,.13)+.14*blob((p-vec2(.02,-.06))*vec2(1.7,2.1));
    gl_FragColor=vec4(.001,.012,.019,shade*alpha);
  `,{alpha:{value:1}},'uniform float alpha;',{transparent:true,depthWrite:false});
}
export const colors=[0xfffbef,0xffbc07,0x1048c6,0xe51c18,0x642998,0xff6514,0x048545,0x91212b,0x15141a];
let atlas;
function numbers(){
  if(atlas)return atlas;
  const c=document.createElement('canvas');c.width=c.height=1024;
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,1024,1024);
  g.fillStyle='#101016';g.textAlign='center';g.textBaseline='middle';
  for(let i=1;i<=15;i++){
    const x=(i%4)*256+128,y=(3-(i>>2))*256+128;
    g.font='bold '+(i>9?'142':'165')+'px Helvetica Neue, Arial, sans-serif';
    g.fillText(i,x,y+5,174);
    if(i===6||i===9)g.fillRect(x-34,y+67,68,7);
  }
  atlas=new T.CanvasTexture(c);atlas.anisotropy=4;return atlas;
}
export function ballMaterial(id,neighbors,cloth){
  return shader(`
    vec3 local=normalize(L);
    vec3 ivory=vec3(1.,.978,.906);
    vec3 color=base;
    float aa=clamp(fwidth(local.z)*.55,.003,.065);
    if(num>8.5)color=mix(base,ivory,smoothstep(.54-aa,.54+aa,abs(local.z)));
    if(num>.5){
      vec2 uv=vec2(local.x*sign(-local.y),local.z);
      float radius=length(uv);
      float label=1.-smoothstep(.415-aa,.415+aa,radius);
      vec2 cell=vec2(mod(num,4.),floor(num/4.));
      vec3 ink=texture2D(labels,(cell+clamp(uv/.84+.5,.002,.998))*.25).rgb;
      color=mix(color,ivory*ink,label);
    }else{
      // Six permanent small spots on the cue ball reveal rotation even
      // during a nearly stationary spin about the vertical axis.
      float d=min(length(local.xy),min(length(local.xz),length(local.yz)));
      float a=clamp(fwidth(d)*.56,.002,.095);
      color=mix(ivory,vec3(.68,.046,.028),1.-smoothstep(.069-a,.069+a,d));
    }
    vec3 toLight=normalize(vec3(-W.x*.48,-W.y*.68,1.2));
    float key=dot(n,toLight);
    float occlusion=1.;
    float nearest=10.;
    vec3 reflectedBall=vec3(0.);
    for(int k=0;k<16;k++){
      vec3 separation=others[k]-W;
      float d2=dot(separation,separation);
      if(d2<.15 && abs(float(k)-num)>.1){
        occlusion*=1.-.39*max(0.,dot(n,normalize(separation)))*exp(-max(0.,d2-.000815)*690.);
        float t=dot(separation,r);
        float disc=t*t-d2+.0008165;
        if(disc>0. && t>0. && t<nearest){
          nearest=t;
          vec3 otherN=normalize(r*(t-sqrt(disc))-separation);
          reflectedBall=otherColors[k]*(.50+.31*otherN.z)+.55*lamp(W,reflect(r,otherN),.34);
        }
      }
    }
    vec3 lit=color*(.69+.32*key+.105*max(0.,dot(n,normalize(vec3(.2,-.7,.4)))));
    lit+=cloth*.118*max(0.,-n.z+.32);
    float fres=pow(1.-sat(dot(n,v)),3.);
    vec3 ref=vec3(.036,.033,.04)+(cloth*.315+vec3(.019))*edge(r.z+.23,.31);
    ref+=vec3(1.,.66,.36)*(.9*blob((r.xy-vec2(.53,.84))/.059)*blob(vec2((r.z-.08)*16.,0.))+
      .54*blob((r.xy-vec2(-.91,.38))/.081)*blob(vec2((r.z-.18)*9.,0.)));
    ref+=lamp(W,r,.055)*.44+lamp(W,r,.46)*.067;
    ref+=vec3(.6,.69,.74)*pow(max(0.,dot(r,normalize(vec3(-.9,.7,.46)))),150.)*.8;
    // Resolve the warm sconce reflections as seen from this ball.
    vec2 wall=(vec2(4.18,3.08)-W.xy*sign(r.xy))/max(vec2(.001),abs(r.xy));
    vec3 wallHit=W+r*min(wall.x,wall.y);
    vec2 offset=vec2(abs(wall.x<wall.y?wallHit.y:wallHit.x)-1.79,wallHit.z-.98);
    ref+=vec3(.81,.53,.26)*(.58*blob(offset*8.)+.11*blob(offset*2.));
    ref+=vec3(.038,.019,.012)*edge(abs(r.z-.08),.19);

    // Dark rail and cloth reflected around the lower hemisphere.
    vec2 rail=(vec2(1.29,.655)-W.xy*sign(r.xy))/max(vec2(.001),abs(r.xy));
    float railZ=W.z+r.z*min(rail.x,rail.y);
    if(railZ>0. && railZ<.065)ref=vec3(.065,.07,.065)+vec3(.087,.042,.028)*smoothstep(.025,.055,railZ);
    if(nearest<1.)ref=mix(ref,reflectedBall,.32);
    lit=mix(lit,ref,min(.69,.025+fres*.68))+ref*.63;
    lit*=occlusion*(.46+.54*smoothstep(-.003,.013,W.z));
    gl_FragColor=vec4(lit,1.);
  `,{base:{value:pigment(colors[id>8?id-8:id])},num:{value:id},cloth,labels:{value:numbers()},others:{value:neighbors},otherColors:{value:neighbors.map((_,k)=>pigment(colors[k>8?k-8:k]))}},
    'uniform vec3 base,cloth,others[16],otherColors[16];uniform float num;uniform sampler2D labels;');
}

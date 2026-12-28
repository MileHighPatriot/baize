import {R,X,Y,HEAD,clamp,live,pockets,clearance} from './table.js';

export function input(g,ui){
  const canvas=g.view.canvas,rig=g.rig,pointers=new Map();
  let drag=null,dual=null;
  const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  const pair=()=>{
    const [a,b]=[...pointers.values()];
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
  };
  function setView(){g.redraw(true);ui.hints();ui.refresh();}
  function aimAt(x,y,snap=false){
    const point=rig.pick(x,y);
    if(!point)return;
    const b=g.m.balls[0];
    if(snap){
      const targets=g.m.balls.filter(t=>live(t)&&t.id).map(t=>{
        const p=rig.project(t.x,t.y);
        return {t,d:Math.hypot(x-p.x,y-p.y)};
      }).sort((a,b)=>a.d-b.d);
      const nearest=targets[0];
      if(nearest&&nearest.d<(matchMedia('(pointer:coarse)').matches?13:6)){
        point.x=nearest.t.x;point.y=nearest.t.y;
      }
    }
    if(Math.hypot(point.x-b.x,point.y-b.y)<.018)return;
    return Math.atan2(point.y-b.y,point.x-b.x);
  }
  // Use the projected stick direction, including elevation, for a backswing.
  // Releasing edits power only. Firing always takes a separate confirmation.
  function stickAt(x,y){
    if(!g.ready||g.placing)return null;
    const b=g.m.balls[0],s=g.shot,e=clearance(g.m.balls,s)*Math.PI/180;
    const line=g.view.stick;
    if(!line.visible)return null;
    const {x:tx,y:ty,z}=line.position;
    const tip=rig.project(tx,ty,z),d=.33;
    const shaft=rig.project(tx-d*Math.cos(s.angle)*Math.cos(e),ty-d*Math.sin(s.angle)*Math.cos(e),z+d*Math.sin(e));
    const len=Math.hypot(shaft.x-tip.x,shaft.y-tip.y);
    if(len<7)return null;
    const dx=(shaft.x-tip.x)/len,dy=(shaft.y-tip.y)/len;
    const along=(x-tip.x)*dx+(y-tip.y)*dy;
    const width=rig.mode==='cue'?22:10;
    if(along<1||along>len*4.45||Math.abs((x-tip.x)*dy-(y-tip.y)*dx)>width)return null;
    return {dx,dy,power:g.shot.power};
  }
  function placePoint(x,y){
    const p=rig.pick(x,y,R);
    if(!p)return false;
    return g.move(p.x,p.y);
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('pointerdown',e=>{
    if(g.paused||pointers.size>=2)return;
    const x=e.clientX,y=e.clientY;
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x,y});g.gesture=true;
    if(pointers.size===2){dual=pair();drag=null;return;}
    const orbit=e.button===2||e.button===1||e.altKey||!g.ready;
    const cue=rig.project(g.m.balls[0].x,g.m.balls[0].y);
    const fine=e.shiftKey||rig.mode==='cue';
    const touch=e.pointerType==='touch';
    const dist=Math.hypot(x-cue.x,y-cue.y),near=dist<(touch?29:16);
    const direct=g.m.hand&&dist<(touch?14:11)&&!orbit&&!fine&&!g.placing;
    const pull=!orbit&&!e.shiftKey&&!g.placing&&!direct?stickAt(x,y):null;
    drag={x,y,x0:x,y0:y,angle:aimAt(x,y),orbit,fine,near,direct,pull,started:false,placing:g.placing&&!orbit};
    if(orbit)canvas.classList.add('dragging');
    canvas.focus({preventScroll:true});
  });
  canvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId)||g.paused)return;
    const x=e.clientX,y=e.clientY;
    pointers.set(e.pointerId,{x,y});
    if(dual&&pointers.size===2){
      const curr=pair();
      if(dual.d>8&&curr.d>8){
        rig.magnify(curr.d/dual.d,2*curr.x/rig.w-1,1-2*curr.y/rig.h);
        if(rig.mode==='table')rig.orbit((curr.x-dual.x)*.005,(curr.y-dual.y)*.005);
        else if(rig.mode==='top'){
          rig.pan(2*(curr.x-dual.x)/rig.w,-2*(curr.y-dual.y)/rig.h);
        }
        setView();
      }
      dual=curr;return;
    }
    if(!drag)return;
    if(!drag.started&&Math.hypot(x-drag.x0,y-drag.y0)<3)return;
    const beginning=!drag.started;drag.started=true;
    const dx=x-drag.x,dy=y-drag.y,scale=g.settings.sensitivity/100;
    if(drag.orbit){
      rig.orbit(dx*.0055*scale,dy*.0055*scale);setView();
    }else if(drag.placing||drag.direct){
      if(!g.placing)g.beginPlace(true);
      drag.placing=true;
      placePoint(x,y);
    }else if(drag.pull){
      const p=drag.pull;
      const pixels=(x-drag.x0)*p.dx+(y-drag.y0)*p.dy;
      g.power(p.power+pixels*.57);
    }else if(drag.fine||e.shiftKey||drag.near||rig.mode==='cue'){
      const sensitivity=e.shiftKey?.00012:rig.mode==='cue'?.00115:.0029;
      g.aim(g.shot.angle-dx*scale*sensitivity);
    }else{
      const next=aimAt(x,y);
      if(next!==undefined&&drag.angle!==undefined){
        g.aim(beginning?next:g.shot.angle+delta(next,drag.angle)*scale);
      }
      drag.angle=next;
    }
    drag.x=x;drag.y=y;
  });
  function release(e){
    if(!pointers.has(e.pointerId))return;
    pointers.delete(e.pointerId);g.gesture=!!pointers.size;canvas.classList.remove('dragging');
    if(dual){dual=null;drag=null;return;}
    if(!drag||g.paused)return;
    if(e.type==='pointerup'&&!drag.orbit&&!drag.pull){
      const x=e.clientX,y=e.clientY;
      if(drag.placing){
        if(placePoint(x,y))g.finishPlace();
        else ui.toast(g.m.hand==='head'?'Place behind the line, away from other balls.':'Choose clear cloth away from other balls.');
      }else if(!drag.started&&!drag.fine&&rig.mode!=='cue'){
        const selected=pockets.find(p=>{
          const pos=rig.project(p.x,p.y,.045);
          return Math.hypot(pos.x-x,pos.y-y)<(e.pointerType==='touch'?21:15);
        });
        if(selected&&g.call&&!g.call.safe)g.assign({...g.call,pocket:selected.id});
        else if(drag.direct)g.beginPlace();
        else {
          const angle=aimAt(x,y,true);if(angle!==undefined)g.aim(angle);
        }
      }
    }
    drag=null;
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release);
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();if(g.paused)return;
    rig.magnify(Math.exp(clamp(-e.deltaY*(e.ctrlKey?.008:.0012),-.28,.28)),2*e.clientX/rig.w-1,1-2*e.clientY/rig.h);
    g.redraw();
  },{passive:false});
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing||g.paused)return;
    const k=e.key.toLowerCase();
    const interactive=e.target.closest?.('input,button,select,a');
    if(k==='escape'){
      e.preventDefault();if(e.repeat)return;
      if(ui.popName)ui.closePop();
      else if(g.placing)g.finishPlace(true);
      else ui.dialog('pause');
      return;
    }
    if(interactive&&(k===' '||k==='enter'||interactive.tagName!=='BUTTON'&&k.startsWith('arrow')))return;
    if([' ','arrowup','arrowdown','arrowleft','arrowright','enter'].includes(k))e.preventDefault();
    if(e.repeat&&!['arrowleft','arrowright','arrowup','arrowdown','a','d','w','x','-','+','='].includes(k))return;
    if(k==='h'){ui.dialog('help');return;}
    if(k==='m'){ui.mute();return;}
    if(k==='f'&&g.phase==='rolling'){g.skip=true;g.notify();return;}
    if(k===' '){
      if(!pointers.size&&!ui.popName&&!interactive)g.shoot();
      else if(ui.popName)ui.closePop();
      return;
    }
    if(['1','2','3'].includes(k)){ui.view(['table','cue','top'][+k-1]);return;}
    if(k==='-'||k==='='||k==='+'){rig.magnify(k==='-'?.9:1.1);g.redraw();return;}
    if(['a','d','w','x'].includes(k)){
      rig.orbit(k==='a'?-.05:k==='d'?.05:0,k==='x'?-.044:k==='w'?.044:0);setView();return;
    }
    if(k==='n'){
      g.settings.numbers=!g.settings.numbers;ui.saveSettings();g.redraw();
      ui.toast(g.settings.numbers?'Ball numbers on':'Ball numbers off');return;
    }
    if(!g.ready)return;
    if(k==='b'&&g.m.hand){g.beginPlace();return;}
    const lr=k==='arrowleft'?1:k==='arrowright'?-1:0,ud=k==='arrowup'?1:k==='arrowdown'?-1:0;
    if(g.placing){
      if(k==='enter'){g.finishPlace();return;}
      if(lr||ud){
        const b=g.m.balls[0],d=e.shiftKey?.001:.013,yaw=rig.pose.yaw;
        const x=b.x+d*(-lr*Math.cos(yaw)+ud*Math.sin(yaw));
        const y=b.y+d*(lr*Math.sin(yaw)+ud*Math.cos(yaw));
        g.move(clamp(x,-X+R,g.m.hand==='head'?HEAD-.00001:X-R),clamp(y,-Y+R,Y-R));
      }
      return;
    }
    if(lr)g.nudge(lr*(e.shiftKey?.025:e.repeat?1.15:.25)*g.settings.sensitivity/100);
    else if(ud)g.power(g.shot.power+ud*(e.shiftKey?1:2));
    else if(k==='e')ui.popup('elevation');
    else if(k==='s')ui.popup('spin');
    else if(k==='c'&&g.call)ui.dialog('call');
    else if(k==='r')g.takeBack();
    else if(k==='g'){
      g.settings.guide=(g.settings.guide+1)%4;ui.saveSettings();g.redraw();
      ui.toast(['Guide off','Short guide','Contact point','Object path'][g.settings.guide]);
    }
  });
  window.addEventListener('blur',()=>{drag=null;dual=null;pointers.clear();g.gesture=false;canvas.classList.remove('dragging');});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&!g.paused)ui.dialog('pause');
  });
}

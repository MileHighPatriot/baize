import test from 'node:test';
import assert from 'node:assert/strict';
import {ball,rack,R,X,Y,CAP} from '../src/table.js';
import {CameraRig} from './camera-rig.js';

const b=ball(0,-.68,0),shot={angle:0,lift:4};
const windows=[[1440,900],[1280,720],[844,390,0,21],[390,844,47,34],[375,667],[320,568]];
test('home restores the cue and a deliberate orbit selects the table',()=>{
  const rig=new CameraRig();
  assert.equal(rig.mode,'cue');rig.resize(390,844);
  rig.switch('table',{temporary:true});
  assert.equal(rig.aimMode,'cue');
  const yaw=rig.yaw;rig.orbit(.1,.1);
  assert.equal(rig.aimMode,'table');assert.notEqual(rig.yaw,yaw);
  rig.switch('table');assert.equal(rig.mode,'table');assert.equal(rig.yaw,yaw);
  rig.home();assert.equal(rig.mode,'cue');assert.equal(rig.aimMode,'cue');
});
test('table and overhead frame the rails between the controls on desktop and phones',()=>{
  const rig=new CameraRig();
  for(const size of windows){
    rig.resize(...size);
    for(const view of ['table','top']){
      rig.switch(view);rig.update(0,b,shot,true);
      for(const a of [-1,1])for(const c of [-1,1]){
        const p=rig.project((X+CAP)*a,(Y+CAP)*c,.054);
        assert.ok(p.x>0&&p.x<rig.w);
        assert.ok(p.y>=rig.safeTop-1&&p.y<=rig.h-rig.safeBottom+1,`${size} ${view} ${p.y}`);
      }
    }
  }
});
test('cue view keeps the cue ball above the stroke controls across heights, elevation and zoom',()=>{
  const rig=new CameraRig();rig.switch('cue');
  for(const size of windows)for(const lift of [0,4,16,24])for(const height of [.14,.19,.33]){
    rig.resize(...size);rig.cueHeight=height;
    for(const zoom of [.8,1,1.55]){
      rig.zoom=zoom;rig.dirty=true;rig.update(0,b,{angle:.25,lift},true);
      const p=rig.project(b.x,b.y,R),low=rig.project(b.x,b.y,0);
      assert.ok(Math.abs(p.x-rig.w/2)<1e-5);
      assert.ok(low.y<rig.h-rig.safeBottom,`${size} lift ${lift}, zoom ${zoom}, y ${low.y}`);
      assert.ok(p.y>rig.safeTop);
    }
  }
});
test('screen picking inverts projection after orbit, lens changes, zoom and a bounded pan',()=>{
  const rig=new CameraRig();rig.resize(1200,800);
  for(const view of ['table','top','cue']){
    rig.switch(view);if(view==='table')rig.orbit(1.31,-.5);
    rig.magnify(1.3,.35,.4);rig.pan(2,-4);
    assert.ok(Math.abs(rig.offset.x)<=.300001&&Math.abs(rig.offset.y)<=.300001);
    rig.update(0,b,shot,true);
    for(const t of rack()){
      const screen=rig.project(t.x,t.y),point=rig.pick(screen.x,screen.y);
      assert.ok(Math.hypot(t.x-point.x,t.y-point.y)<1e-8);
    }
  }
  rig.home();assert.equal(rig.zoom,1);assert.equal(rig.offset.length(),0);
});

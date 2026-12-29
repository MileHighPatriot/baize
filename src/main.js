import {View} from './render.js';
import {Sound} from './sound.js';
import {Session,defaults} from './session.js';
import {Interface} from './interface.js';
import {input} from './input.js';
const canvas=document.getElementById('table');
const state={...defaults,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};
try{
  const saved=JSON.parse(localStorage.getItem('baize/settings/1')||'{}');
  // Migrate the former factory guide once. Preserve off, short, and any
  // new choice made after this edition introduced the rolling control.
  if(saved.guide===2&&saved.rolling===undefined)saved.guide=defaults.guide;
  Object.assign(state,saved);
}catch{}
let view;
try{view=new View(canvas);}catch(e){
  document.getElementById('unavailable').hidden=false;
  throw e;
}
view.settings(state);
const sound=new Sound();
if(!state.muted)sound.prepare();
const game=new Session(view,sound,state),ui=new Interface(game);
input(game,ui);
let last=performance.now(),anim=false;
function draw(t){
  const dt=Math.min(.4,Math.max(0,(t-last)/1000));last=t;
  game.advance(dt);
  if(game.dirty||anim){

    anim=view.render(game,dt,game.immediate);
    game.dirty=false;game.immediate=false;
    ui.numberLabels();
  }
  requestAnimationFrame(draw);
}
new ResizeObserver(()=>{view.resize();game.notify();}).observe(canvas);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ui.dialog('pause');});
canvas.addEventListener('webglcontextrestored',()=>{view.resize();game.redraw();});
requestAnimationFrame(draw);

// Requires an existing Playwright package, desktop Chrome and Playwright WebKit.
// First run "node server.js". No private browser profile or device is used.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const port=Number(process.env.PORT||4173);

async function play(wk){
const {plan}=await import('../src/opponent.js');
const browser=await (wk?webkit:chromium).launch(wk?{headless:true}:{channel:'chrome',headless:true});
const page=await browser.newPage({viewport:wk?{width:390,height:844}:{width:1220,height:790},hasTouch:wk,isMobile:wk,deviceScaleFactor:1});
const errors=[];page.setDefaultTimeout(6000);
page.on('console',m=>{if(m.type()==='error'){console.log(m.text());errors.push(m.text())}});
page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
// Test-only read access to the session. All play is through visible controls.
await page.route('**/src/main.js',async route=>{
 const res=await route.fetch();
 const body=await res.text()+'\nwindow.inspectTable=()=>structuredClone({m:game.m,shot:game.shot,call:game.call,phase:game.phase,log:game.log});window.atCloth=(x,y)=>game.rig.project(x,y);';
 await route.fulfill({response:res,body});
});
const wait=ms=>page.waitForTimeout(ms);
const press=async sel=>{await page.locator(sel).first()[wk?'tap':'click']()};
const action=sel=>press('[data-do="'+sel+'"]'),key=k=>page.keyboard.press(k);
const camera=()=>page.locator('[data-view][aria-pressed="true"]').getAttribute('data-view');
const state=()=>page.evaluate(()=>inspectTable());
const project=(x,y)=>page.evaluate(([x,y])=>atCloth(x,y),[x,y]);
const tap=async p=>{if(wk)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y)};
try{
 // The self-contained build must play a real shot with no server or outside requests.
 const external=[];
 const inspect=req=>{if(!req.url().startsWith('file:')&&!req.url().startsWith('data:'))external.push(req.url());};
 page.on('request',inspect);
 await page.goto(pathToFileURL(resolve(__dirname,'../docs/index.html')).href);
 assert.equal(await camera(),'cue');
 assert.match(await page.locator('#hints').innerText(),/Drag to aim/);
 await action('move');assert.equal(await camera(),'top');
 await action('cancelPlace');assert.equal(await camera(),'cue');
 await press('#mode');await action('mode-practice');await action('start');
 await action('drills');await action('drill-1');assert.equal(await camera(),'cue');
 await press('#shoot');await page.getByRole('button',{name:'Speed up'})[wk?'tap':'click']();
 await page.locator('[data-do="retry"]').waitFor();
 assert.match(await page.locator('#score').innerText(),/0 balls left/);
 await action('retry');assert.equal(await camera(),'cue');
 assert.match(await page.locator('#score').innerText(),/1 ball left/);
 assert.deepEqual(external,[]);
 page.off('request',inspect);
 // Now play the modular source with a read-only observer for shot results.
 await page.goto('http://127.0.0.1:'+port);
 await page.waitForFunction(()=>window.inspectTable!==undefined);
 assert.equal(await camera(),'cue');
 await press('[data-view="top"]');await wait(750);
 let game=await state(),history=[];
 for(let turn=0;turn<70&&game.m.winner===null;turn++){
   if(game.m.decision){await action('decide-'+(game.m.decision.includes('Eight')?'spot':'rerack'));game=await state();}
   const m=game.m,s=turn===0? {...game.shot,start:m.balls[0]}:plan(m,2);
   if(m.hand&&s.start.x!==m.balls[0].x){
     await action('move');await tap(await project(s.start.x,s.start.y));await wait(80);
     if(await page.locator('[data-do="cancelPlace"]').count())await action('cancelPlace');
   }
   if(turn>0){
     const b=(await state()).m.balls[0],dx=Math.cos(s.angle),dy=Math.sin(s.angle);
     let chosen;
     for(const d of [.95,.70,.55,.4,.29,.20,.15,.10,-.35]){
       const x=b.x+d*dx,y=b.y+d*dy;
       const pos=await project(x,y);
       if(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.id==='table',pos)){chosen=pos;break;}
     }
     if(chosen)await tap(chosen);
     // Turn precisely from the tapped heading with Shift + arrows. Never set shot values on the game object.
     const diff=s.angle-(await state()).shot.angle;
     let adjust=Math.round(Math.atan2(Math.sin(diff),Math.cos(diff))*180/Math.PI/.025);
     if(Math.abs(adjust)>180){
       const big=Math.trunc(adjust/10);
       await page.evaluate(n=>{for(let i=0;i<Math.abs(n);i++)document.querySelector('#table').dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:n>0?'ArrowLeft':'ArrowRight'}))},big);
       adjust-=10*big;
     }
     if(adjust)await page.evaluate(n=>{for(let i=0;i<Math.abs(n);i++)document.querySelector('#table').dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:n>0?'ArrowLeft':'ArrowRight',shiftKey:true}))},adjust);
     await page.locator('#power').fill(String(Math.round(s.power)));
     if(s.call){
       await action('call');
       if(s.call.safe)await action('safe');
       else {await action('ball-'+s.call.id);await action('pocket-'+s.call.pocket);await action('confirmCall');}
       assert.deepEqual((await state()).call,s.call);
     }

   }
   await press('#shoot');await page.waitForFunction(()=>inspectTable().phase==='rolling');
   if(turn===0){
     await key('Escape');await wait(50);
     const t=(await state()).log.ticks;await wait(180);assert.equal((await state()).log.ticks,t);
     await action('resume');
   }
   await key('f');
   await page.waitForFunction(()=>!['stroke','rolling'].includes(inspectTable().phase),null,{timeout:12000});
   game=await state();
   assert.equal(await camera(),'top');history.push(game.m.last);

 }
 assert.ok(game.m.winner!==null);
 assert.equal(await page.locator('#dialogTitle').innerText(),'Player '+(game.m.winner+1)+' wins');
 await action('history');assert.equal(await page.locator('.history').count(),history.length);
 await action('resume');
 if(await page.locator('[data-do="outcome"]').count())await action('outcome');
 await action('rematch');const again=await state();assert.equal(await camera(),'cue');
 assert.ok(again.m.breaking);assert.equal(again.m.winner,null);assert.equal(again.m.turn,1);assert.equal(again.m.count,0);
 assert.equal(errors.length,0);console.log('Full match passed in',history.length,'shots and rematch opened');

} finally {await browser.close()}
}
(async()=>{
  console.log('Chrome on desktop');await play(false);
  console.log('WebKit at phone size');await play(true);
})().catch(e=>{console.error(e);process.exitCode=1})

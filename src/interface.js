import {live,pockets,clearance} from './table.js';
import {targets,remaining,decisions} from './rules.js';
import {fabrics} from './render.js';
import {colors} from './materials.js';
import {skills} from './opponent.js';
import {icon,install} from './icons.js';

const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const tint=id=>'#'+colors[id>8?id-8:id].toString(16).padStart(6,'0');
const ballIcon=id=>`<i class="ball-mini ${id>8?'stripe':''}" data-ball="${id}" style="--color:${tint(id)}"></i>`;
const button=(action,text,name='',cls='')=>`<button data-do="${action}" class="${cls}">${name?icon(name,17):''}${text}</button>`;
const menu=(action,text,name)=>`<button class="menu" data-do="${action}">${icon(name)}${text}${icon('right',16)}</button>`;
const key=(text,k)=>`<span>${text}</span><kbd>${k}</kbd>`;
const playerName=name=>`<span class="player-name" title="${esc(name)}">${esc(name)}</span>`;
const callName=call=>call?.safe?'Safety':call?`${call.id} · ${pockets[call.pocket].name}`:'Break';
const same=(element,html)=>{if(element._content!==html){element.innerHTML=html;element._content=html;}};
export function slider(el){
  el.style.setProperty('--fill',((+el.value-el.min)/(+el.max-el.min))*100+'%');
}
function range(label,name,value,min,max,suffix=''){
  return `<label class="control">${label}<span class="range"><input type="range" aria-label="${label}" min="${min}" max="${max}" value="${value}" data-setting="${name}" data-unit="${suffix}"><output>${value}${suffix}</output></span></label>`;
}
function check(label,name,value){
  return `<label class="control">${label}<input type="checkbox" data-setting="${name}" ${value?'checked':''}></label>`;
}
function select(label,name,items,value){
  return `<label class="control">${label}<select data-setting="${name}">${items.map((name,i)=>`<option value="${i}" ${i===value?'selected':''}>${name}</option>`).join('')}</select></label>`;
}
function describe(player,group,active,m){
  const rest=group?remaining(m,group):[];
  const row=rest.map(b=>`<i class="${b.id>8?'stripe':''}" style="--color:${tint(b.id)}"></i>`).join('');
  return `<div class="player ${active?'active':''}"><strong>${active?'<span class="sr">At table </span>':''}${playerName(player)}</strong><span class="group">${!group?'Open table':rest.length?`${group} · ${rest.length}<span class="pellets">${row}</span>`:'On the 8'}</span></div>`;
}
export class Interface{
  constructor(game){
    this.labels=document.createElement('div');
    this.labels.className='labels';this.labels.setAttribute('aria-hidden','true');
    document.querySelector('#table').after(this.labels);
    this.tag=Array.from({length:16},(_,i)=>{
      const label=document.createElement('div');label.textContent=i;
      this.labels.append(label);return label;
    });
    this.g=game;this.modal=$('#modal');this.pop=$('#popover');this.page=null;
    this.newChoice=game.m.mode;this.popName=null;this.wasFocus=null;
    install();this.hook();
    game.persist=()=>this.saveSettings();
    game.changed=()=>this.refresh();
    game.notice=text=>this.toast(text);
    this.refresh();
  }
  numberLabels(){
    const {rig,m,settings,phase}=this.g;
    const show=settings.numbers&&phase==='ready'&&rig.mode!=='cue';
    this.labels.hidden=!show;
    if(!show)return;
    for(const b of m.balls){
      const tag=this.tag[b.id];tag.hidden=!b.id||!live(b);
      if(tag.hidden)continue;
      const p=rig.project(b.x,b.y);
      tag.style.transform='translate('+Math.round(p.x)+'px,'+Math.round(p.y)+'px) translate(-50%,-50%)';
    }
  }
  toast(text){
    const n=$('#notice');n.textContent=text;n.hidden=false;
    clearTimeout(this.timeout);this.timeout=setTimeout(()=>n.hidden=true,2600);
  }
  header(){
    const {m,names}=this.g;
    const solo=m.mode==='practice';
    $('#modeName').textContent=solo?'Practice':m.mode==='computer'?'vs CPU':'8-Ball';
    const info=solo?`<div class="player"><strong>Practice</strong><span class="group">${m.balls.filter(b=>b.id&&live(b)).length} ball${m.balls.filter(b=>b.id&&live(b)).length===1?'':'s'} left</span></div><div class="eight"></div><div class="player"><strong>${playerName(m.layout)}</strong><span class="group">Shot ${m.count+1}</span></div>`:
      describe(names[0],m.groups[0],!m.turn,m)+'<div class="eight" aria-hidden="true"></div>'+describe(names[1],m.groups[1],!!m.turn,m);
    same($('#score'),info);
    const muted=this.g.settings.muted;
    const b=$('#sound');same(b,icon(muted?'mute':'sound'));
    b.title=(muted?'Unmute':'Mute')+' (M)';b.setAttribute('aria-label',muted?'Unmute':'Mute');
  }
  status(){
    const g=this.g,{m,phase,cpu,placing,call}=g,solo=m.mode==='practice';
    const message=(text,cls='')=>`<span class="message ${cls}">${esc(text)}</span>`;
    let html='';
    if(phase==='rolling'||phase==='stroke'){
      html=message((solo?'Shot '+(m.count+1):g.names[m.turn])+' · '+(solo?'Practice':callName(call)));
    }else if(phase==='decision'||phase==='over'){
      html=button('outcome',phase==='over'?'Result':'Break decision','rack');
    }else if(placing){
      html=message(g.invalid?'Choose clear cloth':m.hand==='head'?'Place behind the head string':'Tap or drag on clear cloth',g.invalid?'foul':'')+
        button('placeDone','Done','check')+button('cancelPlace','Cancel','close');
    }else if(cpu){
      html=(m.last?message(m.last,m.foul?'foul':''):'')+message(g.botReady?'Computer · '+callName(call):'Computer is aiming');
    }else if(solo){
      html=button('drills','Drills','rack')+button('move','Move cue ball','move')+(g.retry?button('retry','Retry','rewind'):'');
      if(m.last&&!this.small())html=message(m.last)+html;
    }else{
      if(m.last){
        const description=m.foul?'Foul · '+m.last:m.last;
        const label=this.small()?description.replace(' · Table open','').replace(' · Ball in hand behind head string','').replace(' · Ball in hand','').replace(' · Turn passes','').replace(' · Continue','').replace('No rail after contact','No rail').replace('No object ball hit','No contact').replace('Wrong ball first · Hit ','Hit wrong ball ').replace('First contact behind head string','Hit behind line'):description;
        html+=`<button class="${m.foul?'foul':''}" data-do="history" title="${esc(description)}">${esc(label)}</button>`;
      }else if(m.breaking)html+=message('Break shot');
      if(!m.breaking&&call){
        const label=call.safe?icon('safety',16)+' Safety':`<span class="long">${g.manual?'Called':'Call'}</span>${ballIcon(call.id)}<span class="callText">${pockets[call.pocket].name}</span>`;
        html+=`<button data-do="call" aria-label="Call shot, ${callName(call)}">${label}${icon('down',14)}</button>`;
      }
      if(m.hand)html+=button('move',m.breaking?'Move cue ball':this.small()?'Move':'Ball in hand','move');
    }
    same($('#status'),html);
  }
  small(){return innerWidth<760||innerHeight<=570||innerWidth/innerHeight<=.8;}
  hints(){
    const g=this.g,m=g.m,s=$('#hints');
    const touch=matchMedia('(pointer: coarse)').matches||this.small();
    const aim=g.rig.mode==='cue'?'Drag to aim':touch?'Tap to aim':'Click or drag to aim';
    const hint=(i,t)=>`<span>${icon(i,16)}${t}</span>`;
    let html='';
    if(!g.settings.hints){s.hidden=true;return;}
    s.hidden=false;
    if(g.placing)html=touch?'Tap clear cloth to place':`Click clear cloth to place <span><kbd>Arrows</kbd> Nudge</span><span><kbd>Enter</kbd> Confirm</span>`;
    else if(g.phase==='rolling')html=g.skip?'Playing at 6× speed':touch?'Tap Speed up to finish the shot faster':'<span><kbd>F</kbd> Speed up this shot</span>';
    else if(g.cpu)html='Computer · '+skills[g.settings.skill].name;
    else if(m.mode==='practice'&&m.count===0&&m.layout!=='Rack'){
      html=esc({'Straight in':'Shoot along the line to the foot corner.',
        'Side cut':'Turn 2.5° clockwise to cut the 10 into the side.',
        'Stop & draw':'At 45% power, try 35% low for stun or 90% low for draw.',
        'One bank':'Start at 45% power. Bank the 1 into the opposite side.',
        'Position play':'Try to leave a clear shot after each pot.'}[m.layout]);
    }
    else if(!g.settings.introduced&&m.breaking){
      html=touch?hint('target',aim)+hint('level','Set power')+button('help','How to play'):
        hint('mouse',aim)+hint('level','Set power')+'<span><kbd>Space</kbd> Shoot</span>'+button('help','How to play','help');
    }
    else if(m.mode==='practice'&&m.last&&this.small())html=esc(m.last);
    else if(touch)html=hint('target',aim)+(g.rig.mode==='table'?hint('orbit','Two fingers orbit'):hint('zoom','Pinch to zoom'))+button('help','Help');
    else html=hint('mouse',aim)+
        '<span><kbd>Shift</kbd> Fine aim</span>'+hint('orbit','Right drag to orbit')+hint('zoom','Scroll to zoom')+button('help','How to play');
    same(s,html);
  }
  refresh(){
    const g=this.g,s=g.shot,m=g.m;
    this.header();this.status();this.hints();
    document.body.classList.toggle('reduce',g.settings.reduced);
    $('#table').classList.toggle('placing',g.placing);
    $('#power').value=s.power;slider($('#power'));$('#powerValue').textContent=s.power+'%';
    const lift=g.locked?g.locked.lift:clearance(m.balls,s);
    $('#angle b').textContent=Number(lift.toFixed(1))+'°';
    $('#elevation').title=lift>s.lift?'Raised for clearance · E':'Cue elevation · E';
    for(const el of document.querySelectorAll('.cue-ball b')){
      el.style.left=(50+s.side*42)+'%';el.style.top=(50-s.top*42)+'%';
    }
    for(const el of document.querySelectorAll('[data-view]')){
      el.setAttribute('aria-pressed',g.rig.mode===el.dataset.view);
      el.disabled=el.dataset.view==='cue'&&(g.placing||g.phase==='rolling'||g.phase==='decision'||g.phase==='over');
    }
    const locked=g.phase!=='ready'||g.cpu||g.placing;
    for(const id of ['spin','power','elevation','cw','ccw','adjust'])$('#'+id).disabled=locked;
    $('#assist').hidden=locked;
    const btn=$('#shoot');
    btn.disabled=g.phase==='rolling'?g.skip:locked||g.paused;
    same(btn,g.phase==='rolling'?g.skip?'6× speed':icon('next',18)+' Speed up':g.phase==='stroke'?'Shooting':g.cpu?'Computer':'Shoot <kbd>Space</kbd>');
    if(g.phase==='over'&&!this.page&&this.shown!==m){this.shown=m;this.dialog('outcome');}
    if(g.phase==='decision'&&!g.cpu&&!this.page&&this.shown!==m.decision){this.shown=m.decision;this.dialog('outcome');}
    if(g.phase==='ready')this.shown=null;
  }
  mute(){
    const g=this.g;g.settings.muted=!g.settings.muted;
    if(!g.settings.muted)g.sound.unlock(g.settings);
    g.sound.adjust(g.settings);this.header();this.saveSettings();
  }
  saveSettings(){try{localStorage.setItem('baize/settings/1',JSON.stringify(this.g.settings));}catch{}}
  closePop(){this.pop.hidden=true;this.popName=null;this.pop.replaceChildren();}
  popup(name){
    const g=this.g,s=g.shot;
    if(this.popName===name||!g.ready){this.closePop();return;}
    this.popName=name;this.pop.hidden=false;
    const heading={spin:'Cue ball spin',elevation:'Cue elevation',adjust:'Fine aim'}[name];
    const top=`<div class="modalTop"><h2>${heading}</h2><button data-do="hide" class="icon" aria-label="Close">${icon('close')}</button></div>`;
    let content='';
    if(name==='spin'){
      content=`<p>High for follow, low for draw.<br>Move sideways for English.</p>
        <div class="cue-ball spin-pad" role="group" tabindex="0" aria-label="Spin. Use arrow keys to move the contact point."><b></b></div>
        <p id="spinRead"></p><div class="row">${button('center','Center')}${button('hide','Done','','primary')}</div>`;
    }else if(name==='elevation'){
      content=range('Lift','lift',s.lift,0,24,'°')+
        '<p id="liftRead"></p><div class="row">'+button('resetLift','Reset')+button('hide','Done','','primary')+'</div>';
    }else{
      content='<p>Tap to adjust by 0.02°.</p><div class="row">'+button('fineL','Left','left')+button('fineR','Right','right')+'</div><div class="row">'+button('hide','Done','','primary')+'</div>';
    }
    this.pop.innerHTML=top+content;
    if(name==='spin'){
      const pad=this.pop.querySelector('.spin-pad');
      const spin=e=>{
        const b=pad.getBoundingClientRect();
        g.contact((e.clientX-b.x-b.width/2)/(b.width*.42),-(e.clientY-b.y-b.height/2)/(b.height*.42));
        this.popValues();
      };
      pad.onpointerdown=e=>{if(e.isPrimary){pad.setPointerCapture(e.pointerId);spin(e);}};
      pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))spin(e);};
      pad.onkeydown=e=>{
        const v={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,.05],ArrowDown:[0,-.05]}[e.key];
        if(v){e.preventDefault();e.stopPropagation();g.contact(s.side+v[0],s.top+v[1]);this.popValues();}
      };
      pad.focus({preventScroll:true});
    }
    this.popValues();this.refresh();
    if(name==='elevation')this.pop.querySelector('input').focus({preventScroll:true});
  }
  popValues(){
    const g=this.g,s=g.shot;
    if(this.popName==='elevation'){
      const actual=clearance(g.m.balls,s);
      const input=this.pop.querySelector('input');input.value=s.lift;slider(input);input.nextElementSibling.textContent=s.lift+'°';
      $('#liftRead').textContent=actual>s.lift?`Raised to ${actual}° for clearance.`:'Higher strokes reduce forward speed. Jump shots are disabled.';
    }
    if(this.popName==='spin'){
      const desc=[s.side?Math.round(Math.abs(s.side)*100)+'% '+(s.side>0?'right':'left'):'',
        s.top?Math.round(Math.abs(s.top)*100)+'% '+(s.top>0?'follow':'draw'):''].filter(Boolean);
      $('#spinRead').textContent=desc.join(' · ')||'Center ball';
    }
  }
  dialog(page){
    const g=this.g,m=g.m,s=g.settings;
    this.closePop();this.page=page;g.paused=true;g.sound.adjust(s,true);
    const titles={pause:'Game paused',help:'How to play',rules:'Eight-ball rules',new:'New game',settings:'Settings',
      history:'Shot history',call:'Call your shot',restart:'Restart this rack?',drills:'Practice table',outcome:m.winner==null?'Break decision':g.names[m.winner]+' wins'};
    const top=`<div class="modalTop"><h2 id="dialogTitle">${esc(titles[page])}</h2><button class="icon" data-do="resume" aria-label="Close">${icon('close')}</button></div>`;
    let body='';
    if(page==='pause'){
      body=`<p>${m.mode==='practice'?'Practice · '+esc(m.layout):'8-Ball · '+esc(g.names[m.turn])+' at the table'}</p>`+
        button('resume','Resume','play','primary wide')+
        menu('new','New game','rack')+menu('restart','Restart rack','rewind')+
        menu('history','Shot history','history')+menu('help','How to play','help')+menu('settings','Settings','settings');
    }else if(page==='new'){
      this.newChoice=m.mode;
      body=`<div id="modes">${[['local','Two players','Share this device and take turns.','group'],
        ['computer','Play the computer','Choose a skill level for your opponent.','bot'],
        ['practice','Practice','Move the cue ball and repeat shots.','target']].map(([id,title,sub,i])=>
          `<button data-do="mode-${id}" class="choice" aria-pressed="${m.mode===id}">${icon(i,23)}<span>${title}<small>${sub}</small></span></button>`).join('')}</div>
        <div id="setup"></div>
        <div class="dialog-actions">${button('resume','Cancel')}${button('start','Start game','','primary')}</div>`;
    }else if(page==='restart'){
      body=`<p>The current layout and its shot history will be cleared.</p>
        <div class="dialog-actions">${button('resume','Cancel')}${button('confirmReset','Restart','','primary')}</div>`;
    }else if(page==='settings'){
      body=`<h3>Table and camera</h3>`+
        select('Aiming guide','guide',['Off','Short line','Contact point','Object path'],s.guide)+
        select('Cloth','cloth',fabrics.map(f=>f[0]),s.cloth)+
        select('Graphics','quality',['Economy','Balanced','High'],s.quality)+
        range('Aim sensitivity','sensitivity',s.sensitivity,25,200,'%')+
        range('Cue view height','height',s.height,14,33,' cm')+
        check('Show ball numbers','numbers',s.numbers)+check('Show control hints','hints',s.hints)+check('Reduce motion','reduced',s.reduced)+
        '<h3>Sound</h3>'+check('Mute all','muted',s.muted)+range('Master','master',s.master,0,100,'%')+
        range('Table sounds','effects',s.effects,0,100,'%')+range('Rolling on felt','rolling',s.rolling,0,100,'%')+
        range('Room ambience','room',s.room,0,100,'%')+
        (m.mode==='computer'?'<h3>Opponent</h3>'+select('Skill','skill',skills.map(t=>t.name),s.skill):'')+
        button('resume','Done','','primary wide');
    }else if(page==='help'){
      body=`<p>Aim down the table, set power, then choose <b>Shoot</b>. You can take your time. The opening shot is already lined up.</p>
        <h3>Aim and inspect</h3>
        <p>Each rack starts in <b>Cue</b> view. Drag sideways to aim. The camera pulls back to show the shot and returns when it’s your turn. Choose <b>Table</b> or <b>Overhead</b> to keep a wider view and tap a point to aim.</p>
        <p>Hold Shift while dragging for fine aim. In Table view, right-drag or use two fingers to orbit. Scroll or pinch to zoom. Tap Table again to reset the view.</p>
        <p>With <b>Object path</b> on, the dashed white line follows the cue ball. The gold arrow traces the first ball it hits, including one bank. A small diamond marks a stop on the cloth. Power and spin change the preview. Adjust the guide in Settings.</p>
        <h3>Control the cue</h3><p>Set the backswing with Power or drag the cue stick along its length. Releasing the stick never shoots. Open Spin and move the red dot above center for follow, below for draw, or sideways for English. Elevation raises the butt. The game adds clearance over obstructing rails and balls, up to 24°.</p>
        <p>With ball in hand, choose Move and tap clear cloth. You can also drag the white in Table or Overhead view. The dashed line marks the break limit. In Practice, Retry restores the last shot.</p>
        <h3>After the break</h3><p>Check the suggested ball and gold-ringed pocket before shooting. Tap the call to lock in a different combination or declare a safety. In Table or Overhead view, tap a pocket to lock it for the suggested ball. The gold ring records your call. It stays separate from the predicted path.</p>
        ${menu('rules','Eight-ball rules','rack')}
        <h3>Keyboard</h3><div class="keys">${key('Aim left or right','← / →')}${key('Fine aim','Shift + ← / →')}${key('Change power','↑ / ↓')}${key('Shoot','Space')}${key('Table, cue, overhead','1 / 2 / 3')}
        ${key('Orbit','A D / W X')}${key('Zoom','− / +')}${key('Spin, elevation','S / E')}${key('Ball in hand, confirm','B / Enter')}${key('Call shot, cycle guide','C / G')}${key('Show ball numbers','N')}${key('Retry in practice','R')}${key('Speed up shot','F')}${key('Help, mute, pause','H / M / Esc')}</div>
        <p style="margin-top:16px">With Spin selected, use the arrow keys to adjust contact. While placing the cue ball, use the arrows to move it and Shift for fine steps. Escape cancels.</p>${button('resume','Got it','','primary wide')}`;
    }else if(page==='rules'){
      body=`<p>WPA 8-Ball, 2025 · Single-rack digital adaptation</p>
        <h3>Break</h3><p>The first player breaks from behind the head string. Pocket an object ball or send at least four different object balls to rails. A legal pot continues the turn. The table stays open. A dry legal break passes the turn.</p>
        <p>After a short break, the opponent may accept the layout or choose who breaks a fresh rack. A scratch gives the incoming player the cue ball behind the line. If the 8 drops on the break, the breaker can spot it or break again. With a scratch, that decision goes to the opponent.</p>
        <h3>Choose a group</h3><p>Call a ball and pocket on every shot after the break, or call safety. The current suggestion becomes your call when you shoot. While open, hit any object ball except the 8 first. A legal called pot assigns solids (1–7) and stripes (9–15). Any extra balls stay down.</p>
        <h3>Keep shooting</h3><p>Hit your group first. After contact, sink a ball or send any ball to a cushion. Making the call legally keeps your turn. A missed call or safety passes it. A scratch, no hit, wrong first contact or failure to reach a rail gives your opponent ball in hand anywhere.</p>
        <p>When restricted behind the head string, cross it before hitting a ball also behind it. A ball on the line is a legal direct target.</p>
        <h3>Win the rack</h3><p>Clear your group before calling the 8. On an open table with a whole group already down, you may call the 8. Pocket it legally in the called pocket to win. Sink it early, in another pocket or with a foul and you lose. A scratch with the 8 still up is a standard foul.</p>
        <p>There are no jump shots, referee judgments or shot clock. Use Restart for a mutually agreed stalemate.</p>
        ${button('help','Back to controls','','outline wide')}${button('resume','Play','','primary wide')}`;
    }else if(page==='drills'){
      body='<p>Choose a layout to reset the practice table.</p>'+[
        ['Rack','Full set of fifteen balls'],['Straight in','A long shot to the foot corner'],
        ['Stop & draw','Control the cue ball after contact'],['Side cut','Thin the 10 into the side pocket'],
        ['One bank','Play the 1 off the long rail'],['Position play','Plan a four-ball run']
      ].map(([name,text],i)=>`<button class="choice" data-do="drill-${i}" aria-pressed="${name===m.layout}">${icon(i?'target':'rack')}<span>${name}<small>${text}</small></span>${icon('right',16)}</button>`).join('');
    }else if(page==='call'){
      this.pending=g.call?.safe?{id:targets(m)[0].id,pocket:0}:{...g.call};
      body='<p>Choose a ball and its pocket. The gold ring marks the pocket on the table.</p><h3>Object ball</h3><div id="balls">'+
        targets(m).map(b=>`<button data-do="ball-${b.id}" aria-label="Ball ${b.id}">${ballIcon(b.id)}</button>`).join('')+
        '</div><h3>Pocket</h3>'+this.map()+
        '<div class="row">'+button('auto','Use suggestion','target')+button('safe','Safety','safety')+'</div>'+button('confirmCall','Confirm call','','primary wide');
    }else if(page==='history'){
      body=g.history.length?g.history.map((h,i)=>`<div class="history"><b>${g.history.length-i} · ${esc(h.player)}</b>
        <p>${esc(h.result)}</p><small>${m.mode!=='practice'?callName(h.call)+' · ':''}First hit ${h.first??'none'} · Down ${h.detail||'none'}</small></div>`).join(''):'<p>No shots yet. Completed shots and rulings will appear here.</p>';
    }else if(page==='outcome'){
      if(m.winner!==null){
        body=`<p>${esc(m.last)}.</p><h3>${m.count} shots played</h3><p>${esc(g.names[m.turn])} took the final shot${m.groups[m.turn]?' on '+m.groups[m.turn].toLowerCase():''}.</p>
          ${button('rematch','Play again','rack','primary wide')}${menu('history','Shot history','history')}${menu('new','New game','group')}`;
      }else{
        body=`<p>${esc(m.last)}.</p><h3>${esc(g.names[m.turn])}, choose how to continue</h3>`+
          decisions(m).map(([k,label],i)=>button('decide-'+k,label,'',i?'wide outline':'wide primary')).join('');
      }
    }
    this.modal.innerHTML=top+body;
    if(page==='new')this.setupMode(m.mode);
    if(page==='call')this.previewCall();
    this.modal.querySelectorAll('input[type=range]').forEach(slider);
    if(!this.modal.open)this.modal.showModal();
    this.modal.scrollTop=0;
    this.modal.querySelector('.modalTop button')?.focus({preventScroll:true});
  }
  setupMode(mode){
    const s=this.g.settings;this.newChoice=mode;
    for(const b of this.modal.querySelectorAll('.choice'))b.setAttribute('aria-pressed',b.dataset.do==='mode-'+mode);
    const field=i=>`<label class="control">Player ${i+1}<input type="text" maxlength="14" id="name${i}" value="${esc(s.names[i])}" placeholder="Player ${i+1}" autocomplete="off"></label>`;
    $('#setup').innerHTML=mode==='practice'?'':field(0)+(mode==='local'?field(1):select('Opponent skill','skill',skills.map(t=>t.name),s.skill));
    $('[data-do="start"]').textContent=mode==='practice'?'Start practice':'Start game';
  }
  map(){
    const vertical=this.g.rig.portrait;
    const ids=vertical?[2,3,1,4,0,5]:[0,1,2,5,4,3];
    return `<div class="pocket-map ${vertical?'vertical':''}">`+ids.map(id=>
      `<button data-do="pocket-${id}" aria-label="${pockets[id].name}">${id+1}<span>${pockets[id].name}</span></button>`).join('')+
      (vertical?'':'<span class="map-label">HEAD &nbsp; &nbsp; &nbsp; &nbsp; FOOT</span>')+'</div>';
  }
  previewCall(){
    for(const b of this.modal.querySelectorAll('#balls button,.pocket-map button')){
      const [k,id]=b.dataset.do.split('-');
      b.setAttribute('aria-pressed',this.pending[k==='ball'?'id':'pocket']===+id);
    }
    $('[data-do="confirmCall"]').textContent='Call '+callName(this.pending);
  }
  resume(){
    const g=this.g;this.modal.close();this.page=null;
    g.paused=false;g.sound.adjust(g.settings,false);g.notify();
    $('#table').focus({preventScroll:true});
  }
  view(mode){
    const g=this.g;
    if(mode==='cue'&&(g.placing||!['ready','stroke'].includes(g.phase)))return;
    g.rig.switch(mode);g.notify();
  }
  action(a){
    const g=this.g,m=g.m;
    if(['help','new','history','settings','pause','rules','outcome','restart','call','drills'].includes(a)){this.dialog(a);return;}
    if(a.startsWith('mode-')){this.setupMode(a.slice(5));return;}
    if(a.startsWith('ball-')||a.startsWith('pocket-')){
      this.pending[a.startsWith('ball-')?'id':'pocket']=+a.split('-')[1];this.previewCall();return;
    }
    if(a.startsWith('decide-')){g.decision(a.slice(7));this.resume();return;}
    if(a.startsWith('drill-')){
      const layout=['Rack','Straight in','Stop & draw','Side cut','One bank','Position play'][+a.slice(6)];
      g.reset('practice',layout);this.resume();return;
    }
    switch(a){
      case 'resume':this.resume();break;
      case 'hide':this.closePop();$('#table').focus({preventScroll:true});break;
      case 'center':g.contact(0,0);this.popValues();break;
      case 'resetLift':g.lift(4);this.popValues();break;
      case 'fineL':g.nudge(.02);break;
      case 'fineR':g.nudge(-.02);break;
      case 'start':{
        for(let i=0;i<2;i++){
          const el=$('#name'+i);if(el)g.settings.names[i]=el.value.trim()||'Player '+(i+1);
        }
        this.saveSettings();g.reset(this.newChoice);this.resume();break;
      }
      case 'confirmReset':g.reset(m.mode,m.layout,m.breaker);this.resume();break;
      case 'rematch':g.reset(m.mode,m.layout,1-m.breaker);this.resume();break;
      case 'auto':g.assign(null);this.resume();break;
      case 'safe':g.assign({safe:true});this.resume();break;
      case 'confirmCall':g.assign(this.pending);this.resume();break;
      case 'move':g.beginPlace();break;
      case 'placeDone':g.finishPlace();break;
      case 'cancelPlace':g.finishPlace(true);break;
      case 'retry':g.takeBack();break;
    }
  }
  hook(){
    const g=this.g;
    $('#mode').onclick=()=>this.dialog('new');
    for(const name of ['pause','settings','help'])$('#'+name).onclick=()=>this.dialog(name);
    for(const name of ['elevation','spin','adjust'])$('#'+name).onclick=()=>this.popup(name);
    $('#sound').onclick=()=>this.mute();
    $('#power').oninput=e=>g.power(+e.target.value);
    $('#power').onpointerup=()=>$('#power').blur();
    $('#ccw').onclick=()=>g.nudge(.1);$('#cw').onclick=()=>g.nudge(-.1);
    let pressedPhase=null;
    $('#shoot').onpointerdown=()=>{pressedPhase=g.phase;};
    $('#shoot').onclick=e=>{
      if(e.detail>0&&pressedPhase&&pressedPhase!==g.phase)return;
      if(g.phase==='rolling'){g.skip=true;g.notify();}else g.shoot();
    };
    for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>this.view(b.dataset.view);
    document.addEventListener('click',e=>{
      const b=e.target.closest('[data-do]');if(b)this.action(b.dataset.do);
      if(e.detail>0&&e.target.closest('button')&&!this.page&&this.pop.hidden)document.activeElement?.blur();
    });
    document.addEventListener('pointerdown',e=>{
      if(!this.pop.hidden&&!e.target.closest('#popover,#spin,#elevation,#adjust'))this.closePop();
    },true);
    this.modal.addEventListener('cancel',e=>{e.preventDefault();this.resume();});
    document.addEventListener('input',e=>{
      const el=e.target,key=el.dataset.setting;
      if(!key)return;
      const val=el.type==='checkbox'?el.checked:+el.value;
      if(key==='lift'){g.lift(val);this.popValues();return;}
      g.settings[key]=val;
      if(el.type==='range'){slider(el);el.nextElementSibling.textContent=val+el.dataset.unit;}
      if(key==='muted'&&!val)g.sound.unlock(g.settings);
      g.sound.adjust(g.settings);g.view.settings(g.settings);this.saveSettings();g.redraw();this.header();
    });
  }
}

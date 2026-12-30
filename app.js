const $=s=>document.querySelector(s), db=localStorage, ring=$('#ring'),actions=$('#actions'),dialog=$('dialog'),digital=$('#digital')
function readState(key,fallback){try{const v=JSON.parse(db.getItem(key)??'null');if(v===null||Array.isArray(v)!==Array.isArray(fallback))return fallback;if(key==='session'&&(!Number.isFinite(v.duration)||!Number.isFinite(v.saved)||!Number.isFinite(v.start)))return null;return v}catch{return fallback}}
const icon=d=>'<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>'
const icons={share:'M5 10v11h14V10M12 15V2m-5 5 5-5 5 5',full:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',mini:'M2 4h20v16H2zM12 12h10v8H12z',music:'M9 17V6l11-3v12M9 6v3l11-3M9 17a3 2 0 1 1-6 0 3 2 0 1 1 6 0M20 15a3 2 0 1 1-6 0 3 2 0 1 1 6 0'}
const breakIcon='M3 9h14v5q0 6-7 6t-7-6zM17 10q8 0 2 5h-2M6 6l-1-3m5 3-1-3m5 3-1-3'
for(const id in icons)$('#'+id).insertAdjacentHTML('afterbegin',icon(icons[id]))
let session=readState('session',null),historyList=readState('log',[]),miniWin,timeout,drag,choice
const pad=n=>String(n).padStart(2,'0')
function time(n){
 n=Math.max(0,Math.floor(n))
 return (n>=3600?pad(Math.floor(n/3600))+':':'')+pad(Math.floor(n/60)%60)+':'+pad(n%60)
}
function clockLabel(timestamp){
 const d=new Date(timestamp),h=d.getHours()
 return pad(twelve?h%12||12:h)+':'+pad(d.getMinutes())+(twelve?(h>=12?' PM':' AM'):'')
}
function notify(msg){clearTimeout(timeout);$('#notice').textContent=msg;$('#notice').hidden=false;timeout=setTimeout(()=>$('#notice').hidden=true,2500)}
function settings(){
let dark=db.dark==='1',dig=db.mode==='1';twelve=db.format==='0'
document.body.classList.toggle('dark',dark)
$('#theme').innerHTML=icon(dark?'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0':'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11')
if(!dig&&dial.hidden)lastSync=0;dial.hidden=dig;digital.hidden=!dig;$('#format').hidden=!dig
for(let key of ['mode','format'])Array.from($('#'+key).children).forEach((b,i)=>{
 b.classList.toggle('on',i===Number(db[key]??(key==='mode'?0:1)));b.onclick=()=>{db[key]=i;settings()}})
$('#user').textContent=(db.nickname||'Progress')+'  →';queuePaint()
}
$('#theme').onclick=()=>{const update=()=>{db.dark=db.dark==='1'?0:1;settings();window.loadClockTheme?.()};if(document.startViewTransition&&!reducedMotion.matches)document.startViewTransition(update);else update()}
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
const elapsed=()=>session.saved+(session.paused?0:Math.max(0,(Date.now()-session.start)/1000)),left=()=>Math.max(0,session.duration-elapsed())
// Paint changing text only on second boundaries. Clock hands run independently.
let twelve=false, timerId, paintId, previousDigital, previousTitle
const sessionInfo=$('#sessionInfo'),remaining=$('#remaining'),arc=ring.querySelector('.progressArc')
function queuePaint(){
 if(!paintId){
  paintId=true
  queueMicrotask(()=>{paintId=false;tick()})
 }
}
function textIfChanged(el,value){if(el.textContent!==value)el.textContent=value}
function tick(){
 clearTimeout(timerId)
 if(session?.duration&&!session.paused&&left()<=0){if(db.session!==JSON.stringify(session)){session=readState('session',null);historyList=readState('log',[]);controls()}else advance()}
 const d=new Date(),now=+d,h=d.getHours(),m=d.getMinutes()
 const hh=pad(twelve?h%12||12:h),mm=pad(m)
 const suffix=twelve?(h>=12?'PM':'AM'):''
 const label=hh+':'+mm+(suffix?' '+suffix:'')
 const active=session&&!session.paused
 const count=drag!=null?time(drag*60):session?time(session.duration?Math.ceil(left()):elapsed()):''
 const status=count+(count?(drag!=null?' · release to set':session.paused?' · paused':session.rest?' · break':session.duration?' left':' elapsed'):'')
 const title=(count||label)+' · '+(session?.paused?'Paused':session?.rest?'Break':'Focus Clock')
 if(title!==previousTitle){document.title=title;previousTitle=title}
 if(!document.hidden){
  if(session){
   const info=session.paused?'Paused':session.duration?'Ends '+clockLabel(session.start+(session.duration-session.saved)*1000):'Stopwatch'
   textIfChanged(sessionInfo,(session.rest?'Break':session.tag)+' · '+info)
   const amount=session.duration?100*left()/session.duration:100*elapsed()/3600%100
   const dash=Math.min(100,amount).toFixed(4)+' 100'
   if(arc.getAttribute('stroke-dasharray')!==dash)arc.setAttribute('stroke-dasharray',dash)
  }
  if(!dial.hidden){
   syncHands(d)
   setPin(drag??(session?.duration?left()/60:0))
  }else{
   const value=count||hh+':'+mm+(db.noSeconds==='1'?'':':'+pad(d.getSeconds()))
   const key=value+(count?'':suffix)
   if(previousDigital!==key){
    previousDigital=key
    renderDigits(value,count?'':suffix)
    digital.classList.toggle('short',value.length===5)
   }
  }
  textIfChanged(remaining,dial.hidden&&count?label:status)
 }
 if(miniWin&&!miniWin.closed&&miniWin.document.body){
  const body=miniWin.document.body,styles=getComputedStyle(document.body)
  body.style.background=styles.getPropertyValue('--bg');body.style.color=styles.getPropertyValue('--ink')
  textIfChanged(body,label+' '+status)
 }
 // Wake at whichever boundary comes first. Avoid near-duplicate callbacks.
 let delay=1000-d.getMilliseconds()
 if(active){
  const sessionDelay=1000-((now-session.start+session.saved*1000)%1000)
  delay=sessionDelay
  if(session.duration)delay=Math.min(delay,left()*1000)
 }
 if(document.hidden&&!active&&(!miniWin||miniWin.closed))delay=60000
 if(!active&&!dial.hidden&&drag==null&&!document.hidden)delay=Math.min(30000,60000-d.getSeconds()*1000-d.getMilliseconds())
 timerId=setTimeout(tick,Math.max(12,delay+2))
}

function save(){db.session=JSON.stringify(session);queuePaint();window.sessionChanged?.()}
function controls(){
queuePaint();document.body.classList.toggle('activeSession',!!session)
ring.toggleAttribute('hidden',!session);$('#hour').hidden=!!session;$('#quote').hidden=!!session
$('#sessionInfo').hidden=!session
actions.innerHTML=session?'<div class="pill running"><button id="pause">'+(session.paused?'▶ Resume':'Ⅱ Pause')+'</button>'+(session.duration?'<button id="extend">+5 min</button>':'')+'<button id="stop">■ Finish</button>'+(session.rounds?session.round+'/'+session.rounds+'　':'')+'</div>':'<button id="start"><span aria-hidden="true">▸</span> Start Focus</button>'
if(session){
 if(session.rest){
  const skip=document.createElement('button');skip.textContent='Skip break';skip.onclick=()=>{session.start=Date.now();session.saved=session.duration;advance()}
  actions.firstChild.append(skip)
 }
 if(session.duration)$('#extend').onclick=()=>{unlockAudio();if(left()<=0)return advance();session.duration+=300;save();notify('Added 5 minutes')}
 $('#pause').onclick=()=>{unlockAudio();if(session.duration&&left()<=0)return advance();session.saved=elapsed();session.start=Date.now();session.paused=!session.paused;if(session.paused)session.pauses=(session.pauses||0)+1;save();controls()}
 $('#stop').onclick=()=>modal('Finish session?','Your focus time will be saved.','Finish',finish)
}else{
 $('#start').onclick=showModes}
}
function showModes(){
 actions.innerHTML='<div class="pill modes"><button id="now" title="Start stopwatch">Now</button><button id="timer">Timer</button><button id="pomo">Pomodoro</button></div>'
 $('#timer').prepend(createIcon('M8 2h8M12 2v3M12 9v5l3 1M21 14a9 9 0 1 1-18 0 9 9 0 1 1 18 0'))
 $('#pomo').prepend(createIcon('M12 6c-12-4-13 16 0 15 13 1 12-19 0-15M12 6c0-3 2-4 5-4M12 6 8 2'))
 $('#timer').onclick=timerSetup
 $('#now').onclick=()=>tags(false);$('#pomo').onclick=()=>tags(true)
}
function timerSetup(repeat){
 if(!repeat?.seconds)repeat=null
 const presets=[15,25,30,45,60,90,120,180,240]
 const initial=repeat?Math.min(86399,repeat.planned||repeat.seconds)/60:Number(db.lastTimer)||120
 modal('Focus timer','<div class="presets">'+presets.map(m=>'<button type="button" data-min="'+m+'">'+(m%60?m+' min':m/60+' hr')+'</button>').join('')+'</div>'+
 '<div class="duration"><label>Hours<input id="hours" type="number" min="0" max="23" required></label><label>Minutes<input id="minutes" type="number" min="0" max="59" required></label><label>Seconds<input id="seconds" type="number" min="0" max="59" required></label></div>'+
 '<label class="task">What are you working on?<input id="task" placeholder="Optional session name" maxlength="48"></label>'+
 '<label class="task">Background sound<select id="timerSound"><option value="">Keep current sound</option><option value="off">Silence</option></select></label>'+
 '<label class="checkRow"><input id="stopAudio" type="checkbox"> Stop sound when the timer ends</label><div id="estimate"></div>','Start timer',()=>{
 const seconds=duration()
 db.lastTimer=seconds/60;choice=$('#task').value.trim()||'Focus'
 const sound=$('#timerSound').value
 if(sound==='off')stopSound()
 else if(sound)pickSound(sound)
 db.stopAudio=$('#stopAudio').checked?'1':'0'
 begin(seconds/60)
 session.stopAudio=$('#stopAudio').checked;save()
 })
 soundButtons.forEach((b,i)=>$('#timerSound').add(new Option(b.title+' · '+soundNotes[i],b.title)))
 $('#stopAudio').checked=db.stopAudio!=='0'
 if(repeat){
  $('#task').value=repeat.tag
  $('#timerSound').value=repeat.sound??''
 }
 const inputs=Array.from(dialog.querySelectorAll('.duration input'))
 const duration=()=>inputs.reduce((sum,input)=>sum*60+Number(input.value),0)
 function refresh(){
  const seconds=duration()
  for(const b of dialog.querySelectorAll('[data-min]'))b.setAttribute('aria-pressed',seconds===Number(b.dataset.min)*60)
  $('#estimate').textContent=seconds>0&&seconds<86400?'Ends at '+clockLabel(Date.now()+seconds*1000):'Choose 1 second to 23 hours 59 minutes 59 seconds.'
  inputs[2].setCustomValidity(seconds>0?'':'Enter a duration above zero.')
 }
 function set(m){
  const n=Math.round(m*60)
  inputs.forEach((el,i)=>el.value=[Math.floor(n/3600),Math.floor(n/60)%60,n%60][i])
  refresh()
 }
 for(const b of dialog.querySelectorAll('[data-min]'))b.onclick=()=>set(+b.dataset.min)
 inputs.forEach(el=>el.oninput=refresh);set(initial)
}
function createIcon(path){
 const template=document.createElement('template')
 template.innerHTML=icon(path)
 return template.content.firstChild
}
const tagPaths=[
 'M8 6l-6 6 6 6M16 6l6 6-6 6',
 'M3 21l4-1L21 6l-3-3L4 17zM12 21h9',
 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 'M3 3l5 14 6 2 5-5-2-6zM3 3l9 9m-2 9 11-11',
 'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11',
 'M2 20v-2a6 5 0 0 1 12 0v2M11 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M16 4q7 4 0 7m1 3q5 1 5 6',
 'M1 12h5l4-10 4 20 4-10h5',
 'M5 3h14v18l-7-5-7 5z',
 'M8 5H4v16h16V5h-4M9 3h6v4H9zM8 13l3 3 5-5',
 'M16 16l6 6M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 icons.music,breakIcon,
 'M12 21C-8 9 6-2 12 7c6-9 20 2 0 14z',
 'M4 12h1m6 0h1m6 0h1','M4 12h16M12 4v16','M6 6l12 12M18 6 6 18'
]

function tags(pomo){
actions.innerHTML='<div class="pill tags">　Tag?　</div>'
let labels='Code Write Study Design Rest Meet Exercise Read Plan Research Music Break Personal Other'.split(' ')
function select(tag){if(!tag)return;choice=tag;if(!pomo)return begin(0)
actions.innerHTML='<div class="pill">　Pomodoro <button>Classic 25 / 5</button><button>Deep 50 / 10</button><button>Custom</button><button>×</button></div>'
actions.querySelectorAll('button').forEach((b,i)=>b.onclick=[()=>begin(25,5,4),()=>begin(50,10,4),custom,controls][i])}
;[...labels,'Add custom tag','Cancel'].forEach((l,i)=>{let b=document.createElement('button');b.title=l;b.setAttribute('aria-label',l);b.append(createIcon(tagPaths[i]));b.onclick=()=>i===15?controls():i===14?modal('Custom tag','<input required maxlength="32" placeholder="Tag name">','Continue',()=>select(dialog.querySelector('input').value.trim())):select(l);actions.firstChild.append(b)})
for(const t of readList('customTags'))actions.firstChild.prepend(btn(t,()=>select(t)))
}
function modal(title,html,ok,cb){
if($('#studio').open)$('#studio').close()
if(dialog.open)dialog.close()
dialog.innerHTML='<form><h3>'+title+'</h3>'+html+'<p><button type="button">Cancel</button><button>'+ok+'</button></p></form>'
dialog.querySelector('form > p:last-child button').onclick=()=>dialog.close()
dialog.querySelector('form').onsubmit=e=>{e.preventDefault();dialog.close();cb()};dialog.showModal()}
function custom(){modal('Custom Pomodoro',['Focus minutes','Break minutes','Rounds'].map((l,i)=>'<label>'+l+'<input type="number" required min="1" max="'+(i===2?20:180)+'" value="'+[25,5,4][i]+'"></label>').join(''),'Start',()=>begin(...Array.from(dialog.querySelectorAll('input'),n=>+n.value)))}
function begin(work,rest=0,rounds=0){
if(session){notify('A session is already running');return}
unlockAudio();session={tag:choice||'Focus',work,breakTime:rest,rounds,round:1,duration:Math.round(work*60),saved:0,start:Date.now()}
session.began=session.start
save();controls();notify(work?'Drag to adjust end time':'Stopwatch started')}
function record(end=Date.now()){
 if(!session)return
 const seconds=Math.floor(session.duration?Math.min(elapsed(),session.duration):elapsed())
 if(!session.rest&&seconds>0){
 if(historyList.some(x=>x.started===session.began&&x.ended===end))return
 historyList.push({boardId:session.boardId,intention:session.intention,pauses:session.pauses,laps:session.laps,note:session.note,interruptions:session.interruptions,tag:session.tag,seconds,date:new Date(end).toLocaleDateString(),ended:end,started:session.began||end-seconds*1000,planned:Math.round(session.target||session.duration),sound:playing?.button.title||(layers.size?blend.map(x=>x[0]).join(' + '):'off')})
 db.log=JSON.stringify(historyList);window.refreshJourney?.()
 }}
function finish(end){
 if(!session)return
 const boardId=session.boardId,name=session.tag,seconds=Math.floor(session.duration?Math.min(elapsed(),session.duration):elapsed())
 clearTimeout(timeout);$('#notice').hidden=true;if(!end&&db.endBell==='1')chime();record(end)
 setZen(false)
 if(session.stopAudio)stopSound()
 session=null;choice=null;drag=null;save();controls();
 if(end&&document.querySelector('dialog[open]')){if(dialog.open&&dialog.querySelector('#logs'))dialog.close();else if(dialog.open&&dialog.querySelector('h3')?.textContent==='Finish session?')dialog.close();else{notify('Timer complete · '+name);return}}
 progress()
 dialog.querySelector('h3').firstChild.textContent=end?'Time’s up · '+name:'Session saved · '+name
 if(seconds>0){dialog.querySelector('h3').title=time(seconds);window.onBoardFinish?.(boardId)}
}
function advance(){
if(!session)return
if(session.intervalPlan){window.advanceIntervals();return}
if(session.queueId){finishQueueBlock();return}
if(session.overtime&&session.duration&&!session.rounds){chime();session.target=session.duration;session.duration=0;save();controls();notify('Goal reached · stopwatch running');return}
chime()
do{
 const end=session.start+(session.duration-session.saved)*1000
 if(!session.rest&&session.round>=session.rounds)return finish(end)
 record(end);for(const key of ['note','laps','interruptions','pauses'])delete session[key];session.rest=!session.rest;if(!session.rest)session.round++
 session.duration=60*(session.rest?session.breakTime:session.work);session.saved=0;session.start=end;session.paused=false
session.began=end
}while(session.duration&&left()<=0)
save();controls();notify(session.rest?'Time for a break':'Back to focus')}
for(let target of [dial,ring]){
function adjust(e){let r=target.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
if(Math.hypot(x,y)<r.width*.09)return
const minutes=Math.round((Math.atan2(x,-y)*30/Math.PI+60)%60)||60
drag=minutes+(session?.duration?Math.max(0,Math.ceil(left()/3600)-1)*60:0)}
let origin
target.onpointerdown=e=>{
 if(db.lockDial==='1'||session&&!session.duration)return
 if(e.button!==0||!e.isPrimary||!$('#palette').hidden||!$('#mixer').hidden)return
 const rect=target.getBoundingClientRect()
 const radius=Math.hypot(e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2)/rect.width
 if(radius<.415||radius>.5)return
 origin=[e.clientX,e.clientY,session];target.setPointerCapture(e.pointerId)
}
target.onpointermove=e=>{
 if(!origin||!target.hasPointerCapture(e.pointerId))return
 if(drag==null&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])<5)return
 const oldDrag=drag;adjust(e)
 if(drag!=null&&drag!==oldDrag&&db.dragTicks==='1'){unlockAudio();chime(true)}
 if(drag!=null){
  setPin(drag)
  textIfChanged(remaining,time(drag*60)+' · release to set')
 }
}
target.onlostpointercapture=()=>{origin=null;drag=null;queuePaint()}
target.onpointercancel=()=>drag=null
target.onpointerup=e=>{
 if(!origin||!target.hasPointerCapture(e.pointerId)||origin[2]!==session)return
 if(drag==null){
  const r=target.getBoundingClientRect()
  if(!session&&target===dial&&Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height*.03)<18)timerSetup()
  return
 }
 adjust(e);const duration=drag;drag=null
 if(session){
  if(!session.duration)return notify('Stopwatch is counting up. Finish it to start a timer.')
  session.duration=Math.ceil(elapsed())+duration*60;save();notify(time(duration*60)+' remaining')
 }else{choice='Focus';begin(duration)}
}}
dial.title='Click the dot to open Timer, or drag around the edge. 3 = 15 min, 6 = 30 min, 9 = 45 min.'
function total(){const today=new Date().toLocaleDateString();return historyList.filter(x=>x.date===today).reduce((n,x)=>n+x.seconds,0)}
function progress(){
 const goal=Number(db.goal)||120
 modal('Focus progress','<strong id="todayTotal"></strong><progress id="dayMeter"></progress><div id="week"></div>'+
 '<div class="logTop"><b id="historyCount"></b><button type="button" id="undo">Undo</button><button type="button" id="clearLog">Clear all</button></div>'+
 '<div id="clearPrompt" hidden>Delete all saved sessions? <button type="button" id="keepLog">Keep</button><button type="button" id="confirmClear">Delete all</button></div>'+
 '<div id="logStatus" role="status"></div><div id="logs"></div>'+
 '<label>Local profile <input id="nickname" maxlength="22" placeholder="Your name"></label><label>Daily goal (min)<input id="goal" type="number" required min="1" max="1440"></label>'+
 '<small>History changes apply immediately. Undo is available until you close this panel.</small>','Save',()=>{
  db.nickname=$('#nickname').value.trim();db.goal=$('#goal').value;settings()
 })
 $('#nickname').value=db.nickname||''
 $('#goal').value=goal
 const undo=[]
 const studioButton=btn('Studio · S',()=>openStudio('Plan'))
 dialog.querySelector('h3').append(studioButton,btn('Tools',()=>openStudio('Tools')))
 function update(){
  const focused=total()+(session&&!session.rest?elapsed():0)
  $('#todayTotal').textContent=time(focused)+' focused today'
  $('#dayMeter').max=(Number($('#goal').value)||goal)*60
  $('#dayMeter').value=focused
  const days=[]
  for(let i=6;i>=0;i--){
   const d=new Date();d.setDate(d.getDate()-i)
   const seconds=i?historyList.reduce((n,x)=>n+(x.date===d.toLocaleDateString()?x.seconds:0),0):focused
   days.push({name:d.toLocaleDateString('en',{weekday:'short'}),seconds})
  }
  const peak=Math.max(1,...days.map(d=>d.seconds))
  $('#week').replaceChildren()
  days.forEach(d=>{
   const col=document.createElement('div')
   col.title=d.name+' · '+time(d.seconds)
   const duration=d.seconds>=3600?time(d.seconds).slice(0,-3)+'h':d.seconds>=60?Math.floor(d.seconds/60)+'m':Math.floor(d.seconds)+'s'
   col.innerHTML='<small>'+duration+'</small><i style="height:'+Math.max(2,34*d.seconds/peak)+'px"></i>'+d.name
   $('#week').append(col)
  })
  $('#historyCount').textContent=historyList.length+' saved session'+(historyList.length===1?'':'s')
  $('#undo').hidden=!undo.length
  $('#clearLog').hidden=!historyList.length
  $('#clearPrompt').hidden=true
  const list=$('#logs'),scroll=list.scrollTop
  list.replaceChildren()
  for(let i=historyList.length-1;i>=0;i--){
   const x=historyList[i],row=document.createElement('div'),info=document.createElement('div')
   const title=document.createElement('b'),meta=document.createElement('small')
   title.textContent=x.tag+' · '+time(x.seconds)
   meta.textContent=x.date+(x.sound&&x.sound!=='off'?' · '+x.sound:'')
   info.append(title,meta);row.append(info)
   function action(label,fn){
    const b=document.createElement('button')
    b.type='button';b.textContent=label;b.onclick=fn;row.append(b)
   }
   if(!session)action('Repeat',()=>timerSetup(x))
   action('Delete',()=>remove(i,1))
   list.append(row)
  }
  list.scrollTop=scroll
 }
 function commit(message){
  db.log=JSON.stringify(historyList);window.refreshJourney?.()
  $('#logStatus').textContent=message
  update()
 }
 function remove(index,count){
  undo.push({index,rows:historyList.splice(index,count)})
  commit(count===1?'Session deleted.':'Saved sessions cleared.')
 }
 $('#undo').onclick=()=>{
  const item=undo.pop()
  if(!item)return
  historyList=historyList.slice(0,item.index).concat(item.rows,historyList.slice(item.index))
  commit('Restored.')
 }
 $('#clearLog').onclick=()=>$('#clearPrompt').hidden=false
 $('#keepLog').onclick=()=>$('#clearPrompt').hidden=true
 $('#confirmClear').onclick=()=>remove(0,historyList.length)
 $('#goal').oninput=()=>$('#dayMeter').max=(Number($('#goal').value)||goal)*60
 update()
}
$('#user').onclick=progress
$('#join').onclick=()=>{const d=new Date();choice='Focus Hour';begin((3600-d.getMinutes()*60-d.getSeconds())/60);notify('Local Focus Hour · ends on the hour')}
$('#share').onclick=()=>{
let card=document.createElement('canvas');card.width=1000;card.height=560;let c=card.getContext('2d')
const paint=k=>getComputedStyle(document.body).getPropertyValue('--'+k);c.fillStyle=paint('bg');c.fillRect(0,0,1000,560);c.textAlign='center';c.fillStyle=paint('red');c.font='28px '+paint('ui');c.fillText('FOCUS CLOCK',500,130);c.fillStyle=paint('ink');c.font='110px '+paint('digits');c.fillText(time(total()+(session&&!session.rest?elapsed():0)),500,310);c.font='30px '+paint('ui');c.fillText('Focused today · '+new Date().toLocaleDateString(),500,420)
modal('Share your focus','<img style="width:100%" src="'+card.toDataURL()+'">','Download card',()=>{let a=document.createElement('a');a.href=card.toDataURL();a.download='focus.png';a.click()})}
$('#mini').onclick=async()=>{
if(miniWin&&!miniWin.closed)return miniWin.close()
try{miniWin=await window.documentPictureInPicture.requestWindow({width:310,height:150})}catch{miniWin=window.open('','focusmini','popup,width=320,height=170')}
if(!miniWin)return notify('Allow pop-ups for the mini clock')
miniWin.document.body.style='background:#171719;color:#eee;display:grid;place-items:center;text-align:center;font:32px monospace;height:96vh;margin:0'}
document.addEventListener('keydown',e=>{
 if(dialog.open||$('#studio').open)return
 if(e.key==='Escape'){$('#mixer').hidden=true;controls()}
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||!$('#palette').hidden||!$('#mixer').hidden)return
 if(!session&&e.key.toLowerCase()==='t')timerSetup()
 if(session&&e.code==='Space'&&(e.target===document.body||!keyboardNav)){e.preventDefault();$('#pause').click()}
})
document.addEventListener('click',e=>{if(!e.target.closest('#mixer,#music'))$('#mixer').hidden=true;if(!session&&!$('#start')&&!e.target.closest('#palette,#colors,#theme,#music,#mixer')&&!e.composedPath().includes(actions)&&!e.composedPath().includes(dialog)&&!dialog.open)controls()})
document.addEventListener('visibilitychange',()=>{lastSync=0;tick()})
window.addEventListener('pageshow',()=>{lastSync=0;tick()})
window.addEventListener('storage',event=>{
 if(event.key==='session'||event.key==='log'){
  if(event.key==='log'&&event.newValue===JSON.stringify(historyList))return
  session=readState('session',null);historyList=readState('log',[])
  controls();window.sessionChanged?.();window.refreshJourney?.()
 }
})
document.addEventListener('DOMContentLoaded',()=>{settings();controls()},{once:true})







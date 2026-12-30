// Reveal the interface without re-rendering the dial on pointer movement.
const body=document.body
let idleTimer, lastMove=0, keyboardNav=false
function wakeClock(e){
 if(e?.type==='keydown')keyboardNav=e.key==='Tab'
 if(e?.type?.startsWith('pointer'))keyboardNav=false
 const now=performance.now()
 if(e?.type==='pointermove'&&now-lastMove<100&&!body.classList.contains('idle'))return
 lastMove=now
 body.classList.remove('idle')
 clearTimeout(idleTimer)
 const delay=Number(db.idleDelay??3)
 if(!delay)return
 function hide(){
  if(performance.now()-lastMove<delay*1000-5){idleTimer=setTimeout(hide,100);return}
  if(document.querySelector('dialog[open],#palette:not([hidden]),#mixer:not([hidden])')||drag!=null||(!session&&!$('#start'))||keyboardNav&&document.activeElement?.matches('button:focus-visible,input,select,textarea'))return
  body.classList.add('idle')
 }
 idleTimer=setTimeout(hide,delay*1000)
}
for(const event of ['pointermove','pointerdown','pointerup','keydown','focusin','focusout','wheel','close','visibilitychange'])document.addEventListener(event,wakeClock,{capture:true,passive:true})
for(const p of [dial,ring]){
 p.addEventListener('gotpointercapture',()=>body.classList.add('dragging'))
 p.addEventListener('lostpointercapture',()=>body.classList.remove('dragging'))
}
wakeClock()
const extra=el('div');extra.id='extraTime';$('main').append(extra)
const roman='XII I II III IV V VI VII VIII IX X XI'.split(' ')
const switches={cleanTicks:'Hide minute marks',noHand:'Hide second hand',noPin:'Hide timer dot',noRing:'Hide progress ring',noQuote:'Hide quote',noBlink:'Steady digital separators',boldClock:'High contrast marks',flatClock:'Transparent dial',noSeconds:'Digital hours and minutes only',lockDial:'Lock drag adjustments'}
function applyDisplay(){
 for(const k in switches)body.classList.toggle(k,db[k]==='1')
 body.dataset.numbers=db.numbers||'Standard'
 hours.forEach((n,i)=>{
  n.classList.toggle('quarter',i%3===0)
  n.textContent=db.numbers==='Roman'?roman[i]:db.numbers==='Minutes'?pad(i*5):String(i||12)
 })
 dial.style.width=dial.style.height=112.5*Number(db.zoom||100)/100+'%'
 dial.style.setProperty('--size','calc(min(61vh,80vw) * '+Number(db.zoom||100)/100+')')
 if(db.zoom==null||db.zoom==='100')dial.style.removeProperty('--size')
 sweeps[2]?.[db.noHand==='1'?'pause':'play']()
 lastSync=0;queuePaint();wakeClock();extraLabel()
}
let lastExtra
function extraLabel(){
 const d=new Date(),parts=[]
 if(db.calendar==='1')parts.push(d.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}))
 if(db.zone)parts.push(db.zone.split('/').pop().replaceAll('_',' ')+' '+d.toLocaleTimeString('en-GB',{timeZone:db.zone,hour:'2-digit',minute:'2-digit'}))
 if(db.goalLabel==='1')parts.push(Math.floor((total()+(session&&!session.rest?elapsed():0))/60)+' / '+(db.goal||120)+' min')
 if(db.percent==='1'&&session?.duration)parts.push(Math.floor(100*(1-left()/session.duration))+'%')
 if(db.examDay){const gap=civil(new Date(db.examDay+'T12:00'))-civil(d);if(gap>=0)parts.push((db.exam||'Exam')+' · '+(gap?gap+'d':'today'))}
 textIfChanged(extra,parts.join(' · '));extra.hidden=!parts.length
 lastExtra=d.getMinutes()
}
const readList=k=>readState(k,[])
function writeList(k,a){db[k]=JSON.stringify(a)}
function localDate(value=new Date()){
 const d=new Date(value)
 return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
}
const sectionTitle=s=>page.append(el('div',s,'toolTitle'))
const addRow=(...items)=>page.append(row(...items))
const primary=(s,f)=>btn(s,f,'primary')
function field(label,type,value,options){
 const wrap=el('label',label,'toolField'),x=el(type==='select'?'select':'input')
 if(type==='select')for(const [v,l] of options)x.add(new Option(l,v))
 else x.type=type
 if(type==='checkbox')x.checked=value
 else x.value=value??''
 if(type==='number'){x.min=options[0];x.max=options[1];x.required=true}
 if(type==='text')x.maxLength=80
 wrap.append(x);page.append(wrap)
 return x
}
const toggle=(key,label,fn=()=>{})=>{
 const x=field(label,'checkbox',db[key]==='1')
 x.onchange=()=>{db[key]=x.checked?'1':'0';fn()}
 return x
}
function selectSetting(key,label,options,defaultValue,fn=()=>{}){
 const x=field(label,'select',db[key]??defaultValue,options)
 x.onchange=()=>{db[key]=x.value;fn()}
}
function numberSetting(key,label,min,max,def,fn=()=>{}){
 const x=field(label,'number',db[key]??def,[min,max])
 x.onchange=()=>{if(x.reportValidity()){db[key]=x.value;fn()}else x.value=db[key]??def}
}
const options=a=>a.map(x=>[x,x])
function msg(t){const m=$('.toolMsg');if(m){m.textContent=t;m.scrollIntoView({block:'nearest'})}else notify(t)}
function refreshTool(){toolsHome(page.dataset.tool)}
function toolsHome(name){
 clearInterval(breathTimer)
 page.replaceChildren();page.dataset.tool=name||''
 if(name){
  page.append(btn('‹ All tools',()=>toolsHome(),'toolBack'))
  heading(name,toolsIndex[name][0])
  const m=el('div','','toolMsg');m.setAttribute('role','status');page.append(m)
  toolsIndex[name][1]()
 }else{
  heading('Tools','Press Y for Today or K for all tools.')
  const search=el('input');search.placeholder='Find a tool…';search.type='search';page.append(search)
  const grid=el('div','','toolGrid');page.append(grid)
  for(const [title,[desc]] of Object.entries(toolsIndex)){
   const b=btn(title,()=>toolsHome(title));if(title==='Today')b.dataset.today='';b.append(el('small',desc));grid.append(b)
  }
  search.oninput=()=>{for(const b of grid.children)b.hidden=!b.textContent.toLowerCase().includes(search.value.toLowerCase())}
 }
 page.scrollTop=0
}
function displayTools(){
 selectSetting('idleDelay','Hide controls after',[[0,'Always show'],[1,'1 second'],[3,'3 seconds'],[5,'5 seconds'],[10,'10 seconds'],[30,'30 seconds']],3,wakeClock)
 selectSetting('numbers','Dial numbers',options(['Standard','Roman','Quarter','Minutes','None']),'Standard',applyDisplay)
 numberSetting('zoom','Dial size (%)',65,110,100,applyDisplay)
 for(const [k,label] of Object.entries(switches))toggle(k,label,applyDisplay)
 sectionTitle('Optional clock details')
 for(const [k,label] of Object.entries({calendar:'Weekday and date',goalLabel:'Daily goal progress',percent:'Timer completion'}))toggle(k,label,extraLabel)
 selectSetting('zone','World clock',[['','Off'],['UTC','UTC'],...options(Intl.supportedValuesOf('timeZone'))],'',extraLabel)
 addRow(btn('Restore original dial',()=>{for(const k of [...Object.keys(switches),'zoom','numbers','zone','calendar','goalLabel','percent','idleDelay'])db.removeItem(k);applyDisplay();refreshTool()}))
}
function openTools(name){openStudio('Tools');if(name)toolsHome(name)}
function startNamed(name,minutes){
 if(session){msg('Finish your current session first.');return false}
 studio.close();choice=name||'Focus';begin(minutes);return true
}
function nextTime(value){
 const d=new Date(),[h,m]=value.split(':').map(Number)
 d.setHours(h,m,0,0);if(+d<=Date.now())d.setDate(d.getDate()+1)
 return d
}
function timerTools(){
 if(session){
  addRow(primary('Manage current session',()=>toolsHome('Session')))
  return
 }
 const name=field('Session name','text',''),mins=field('Minutes','number',25,[1,1439])
 function load(){return name.value.trim()||'Focus'}
 addRow(primary('Start now',()=>{if(mins.reportValidity())startNamed(load(),+mins.value)}),btn('Save preset',()=>{
  if(!mins.reportValidity())return
  const a=readList('favorites');a.push({name:load(),minutes:+mins.value});writeList('favorites',a);refreshTool()
 }))
 sectionTitle('Finish at a specific time')
 const until=field('Next occurrence','time',new Date(Date.now()+1800000).toTimeString().slice(0,5))
 const eta=el('p');page.append(eta)
 until.oninput=()=>eta.textContent=until.value?nextTime(until.value).toLocaleString():'Choose an end time'
 until.oninput()
 addRow(btn('Start until then',()=>{if(until.value)startNamed(load(),Math.max(1,Math.round((nextTime(until.value)-Date.now())/1000))/60)}),
 btn('Fill daily goal',()=>{const left=(+db.goal||120)*60-total();if(left>0)startNamed(load(),left/60);else msg('Daily goal reached.')}),
 btn('Finish on next quarter hour',()=>{const now=new Date();startNamed(load(),(900-now.getMinutes()%15*60-now.getSeconds())/60)}))
 sectionTitle('Delayed start · keep the app open')
 const delay=field('Delay in minutes','number',5,[1,1440])
 addRow(btn('Schedule timer',()=>{
  if(!mins.reportValidity()||!delay.reportValidity())return
  db.scheduled=JSON.stringify({at:Date.now()+delay.value*60000,name:load(),minutes:+mins.value});refreshTool()
 }))
 if(db.scheduled){
  const a=readState('scheduled',{})
  addRow(el('span',a.name+' · '+new Date(a.at).toLocaleString(),'expand'),btn('Cancel scheduled timer',()=>{delete db.scheduled;refreshTool()}))
 }
 sectionTitle('Saved presets')
 const fav=readList('favorites')
 fav.forEach((v,i)=>addRow(el('span',v.name+' · '+v.minutes+' min','expand'),btn('Start',()=>startNamed(v.name,v.minutes)),btn('Queue',()=>{addTask(v.name,v.minutes);openStudio('Plan')}),btn('Remove',()=>{fav.splice(i,1);writeList('favorites',fav);refreshTool()})))
 if(!fav.length)page.append(el('p','Save a name and duration above for one-click starts.'))
}
function sessionTools(){
 if(!session){addRow(primary('Set a timer',()=>toolsHome('Timers')),btn('Start stopwatch',()=>startNamed('Stopwatch',0)));return}
 const s=session
 const name=field('Rename session','text',s.tag)
 name.onchange=()=>{if(s===session&&name.value.trim()){s.tag=name.value.trim();save()}}
 const note=el('textarea');note.placeholder='Notes saved with this session…';note.maxLength=1200;note.value=s.note||''
 note.oninput=()=>{s.note=note.value;save()};page.append(note)
 if(!s.rounds&&!s.queueId&&!s.intervalPlan){
  if(s.duration){
   const overtime=field('Continue as stopwatch at zero','checkbox',!!s.overtime)
   overtime.onchange=()=>{s.overtime=overtime.checked;save()}
   addRow(btn('Switch to stopwatch',()=>{s.target=s.duration;s.duration=0;save();controls();refreshTool()}))
  }else{
   const more=field('Minutes from now','number',15,[1,1440])
   addRow(btn('Switch to countdown',()=>{if(more.reportValidity()){s.duration=Math.ceil(elapsed())+more.value*60;s.target=null;s.overtime=false;save();controls();refreshTool()}}))
  }
 }
 if(s.duration){
  const adjust=field('Adjust by minutes','number',5,[1,120])
  function change(dir){
   if(!adjust.reportValidity())return
   if(left()+dir*adjust.value*60<1)return msg('Leave at least one second.')
   s.duration+=dir*adjust.value*60;save();msg(time(Math.ceil(left()))+' left')
  }
  addRow(btn('Subtract',()=>change(-1)),btn('Extend',()=>change(1)))
 }
 sectionTitle('Checkpoints')
 addRow(btn('Mark lap · L',()=>{lap();refreshTool()}),btn('Log interruption · I',()=>{interrupt();refreshTool()}))
 page.append(el('p',(s.interruptions||0)+' interruption'+(s.interruptions===1?'':'s')+' · '+(s.pauses||0)+' pause'+(s.pauses===1?'':'s')))
 ;(s.laps||[]).forEach((n,i)=>page.append(el('div','Lap '+(i+1)+'   +'+time(n-(s.laps[i-1]||0))+'   ·   '+time(n),'toolResult')))
}
function lap(){if(session){(session.laps??=[]).push(Math.floor(elapsed()));save();notify('Lap '+session.laps.length+' · '+time(elapsed()))}}
function interrupt(){if(session){session.interruptions=(session.interruptions||0)+1;save();notify(session.interruptions+' interruptions')}}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b||b.disabled||reducedMotion.matches)return
 b.animate([{scale:'1.04'},{scale:'1.13',offset:.34},{scale:'1.015',offset:.73},{}],{duration:330,easing:'ease-out'})
},true)
function editTask(task){
 modal('Edit task','<input required maxlength="80" aria-label="Name"><input type="number" required min="1" max="1439" aria-label="Minutes">','Save',()=>{
  task.name=n.value.trim()||task.name;task.minutes=+m.value;storePlan();openStudio('Plan')
 })
 const [n,m]=dialog.querySelectorAll('input');n.value=task.name;m.value=task.minutes
}
function editThought(i){
 modal('Edit thought','<input required maxlength="160" aria-label="Thought">','Save',()=>{inbox[i]=x.value.trim()||inbox[i];storePlan();openStudio('Inbox')})
 const x=dialog.querySelector('input');x.value=inbox[i]
}
function plannerTools(){
 const text=el('textarea');text.placeholder='One task per line, with optional minutes\nRead chapter 3 / 30\nPractice questions / 20';text.maxLength=4000;page.append(text)
 const def=field('Default minutes','number',25,[1,720])
 addRow(primary('Add batch',()=>{
  if(!def.reportValidity())return
  const items=text.value.split('\n').map(x=>x.trim()).filter(Boolean)
  if(!items.length)return msg('Enter a task above.')
  for(const line of items){
   const d=line.match(/\s*\/\s*(\d+)$/)
   addTask(line.replace(/\s*\/\s*\d+$/,'').trim().slice(0,80)||'Focus',d?Math.min(1439,Math.max(1,+d[1])):+def.value)
  }
  openStudio('Plan')
 }),btn('Queue all inbox notes',()=>{if(def.reportValidity()){for(const n of inbox)addTask(n,+def.value);openStudio('Plan')}}))
 const movable=tasks.filter(t=>t.id!==session?.queueId)
 if(tasks.length){
  const start=tasks.length-movable.length
  const totalMinutes=movable.reduce((n,t)=>n+t.minutes,0)
  const end=Date.now()+totalMinutes*60000+(start?left()*1000:0)
  sectionTitle(tasks.length+' tasks · projected finish '+new Date(end).toLocaleString())
  const move=fn=>()=>{fn();tasks.splice(start,movable.length,...movable);storePlan();refreshTool()}
  addRow(btn('Shortest first',move(()=>movable.sort((a,b)=>a.minutes-b.minutes))),btn('Shuffle',move(()=>{
   for(let i=movable.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[movable[i],movable[j]]=[movable[j],movable[i]]}
  })),btn('Reverse',move(()=>movable.reverse())))
  for(const t of movable){
   addRow(el('span',t.name+' · '+t.minutes+'m','expand'),btn('Duplicate',()=>{addTask(t.name,t.minutes);refreshTool()}),btn('Split',()=>{
    if(t.minutes<2)return msg('Splitting needs two minutes or more.')
    const n=Math.floor(t.minutes/2);t.minutes-=n;tasks.splice(tasks.indexOf(t)+1,0,{name:t.name+' II',minutes:n,id:crypto.randomUUID()});storePlan();refreshTool()
   }),btn('First',move(()=>{movable.splice(movable.indexOf(t),1);movable.unshift(t)})))
  }
  const fit=field('Fit pending tasks into minutes','number',Math.min(1439,totalMinutes)||25,[1,1439])
  addRow(btn('Scale durations',()=>{
   if(!fit.reportValidity()||!movable.length)return
   if(+fit.value<movable.length)return msg('Allow at least one minute per task.')
   let leftM=+fit.value-movable.length,weight=totalMinutes
   for(const t of movable){const n=Math.round(leftM*t.minutes/weight);weight-=t.minutes;t.minutes=n+1;leftM-=n}
   storePlan();refreshTool()
  }))
  const title=field('Routine name','text','')
  addRow(btn('Save queue as routine',()=>{
   if(!title.value.trim())return msg('Name this routine first.')
   const a=readList('routines');a.push({name:title.value,items:tasks.map(t=>[t.name,t.minutes])});writeList('routines',a);refreshTool()
  }))
 }
 sectionTitle('Saved routines')
 const routines=readList('routines')
 routines.forEach((r,i)=>addRow(el('span',r.name+' · '+r.items.length+' tasks','expand'),btn('Append',()=>{for(const [name,min] of r.items)addTask(name,min);openStudio('Plan')}),btn('Remove',()=>{routines.splice(i,1);writeList('routines',routines);refreshTool()})))
 addRow(primary('View queue',()=>openStudio('Plan')))
}
function soundTools(){
 toggle('quietBell','Silence timer bell')
 numberSetting('pitch','Bell pitch (Hz)',160,1500,720)
 numberSetting('bellLevel','Bell volume (%)',1,100,100)
 addRow(btn('Test bell',()=>{unlockAudio();chime()}),btn('Stop all audio',()=>{stopSound();delete db.sleepAt;refreshTool()}))
 sectionTitle('Sleep timer')
 const duration=field('Stop audio after minutes','number',30,[1,720])
 addRow(btn('Set sleep timer',()=>{if(duration.reportValidity()){db.sleepAt=Date.now()+duration.value*60000;refreshTool()}}))
 if(db.sleepAt)addRow(el('span','Stops at '+clockLabel(+db.sleepAt)),btn('Cancel sleep timer',()=>{delete db.sleepAt;refreshTool()}))
 numberSetting('fadeSecs','Fade before sleep (seconds)',0,120,10)
 toggle('pauseMute','Mute while timer is paused',updateGain)
 toggle('breakMute','Mute ambience during Pomodoro breaks',updateGain)
 sectionTitle('Personal sound library')
 const n=field('Mix name','text','')
 addRow(btn('Save current mix',()=>{
  if(!n.value.trim())return msg('Name the mix first.')
  const a=readList('savedMixes');a.push({name:n.value,blend});writeList('savedMixes',a);refreshTool()
 }),btn('Mix editor',()=>openStudio('Mix')))
 const mixes=readList('savedMixes')
 mixes.forEach((x,i)=>addRow(el('span',x.name,'expand'),btn('Play',()=>{stopSound();blend=x.blend.map(a=>a.slice());db.blend=JSON.stringify(blend);startMix()}),btn('Remove',()=>{mixes.splice(i,1);writeList('savedMixes',mixes);refreshTool()})))
 const favorites=readList('starSounds')
 const pick=field('Favorite sound','select','Pink Noise',options(soundButtons.map(b=>b.title)))
 addRow(btn('Star sound',()=>{writeList('starSounds',[...new Set([...favorites,pick.value])]);refreshTool()}),btn('Surprise me',()=>{
  const list=favorites.length?favorites:soundButtons.slice(0,3).map(b=>b.title)
  const name=list[Math.floor(Math.random()*list.length)];pickSound(name);msg('Playing '+name)
 }))
 favorites.forEach((v,i)=>addRow(btn(v,()=>pickSound(v)),btn('Unstar',()=>{favorites.splice(i,1);writeList('starSounds',favorites);refreshTool()})))
}
function gainFactor(){
 if(session?.paused&&db.pauseMute==='1'||session?.rest&&db.breakMute==='1')return 0
 const fade=Number(db.fadeSecs??10)
 return db.sleepAt&&fade?Math.max(0,Math.min(1,(+db.sleepAt-Date.now())/(fade*1000))):1
}
function updateGain(){volume()}
function reminders(){
 toggle('midBell','Halfway cue')
 toggle('lastBell','One minute remaining cue')
 toggle('goalBell','Daily goal celebration')
 toggle('autoZen','Enter Zen at session start')
 numberSetting('pauseReminder','Paused reminder (minutes, 0 off)',0,180,0)
 sectionTitle('Repeat while focusing · 0 turns off')
 for(const k of ['Water','Stretch','Eyes','Custom'])numberSetting('remind'+k,k+' interval in minutes',0,240,0)
 const custom=field('Custom message','text',db.customCue||'')
 custom.oninput=()=>db.customCue=custom.value
 sectionTitle('Daily reminder while the app is open')
 const alarm=field('Reminder time','time',db.dailyAlarm||'')
 alarm.onchange=()=>db.dailyAlarm=alarm.value
 const note=field('Reminder message','text',db.alarmText||'')
 note.oninput=()=>db.alarmText=note.value
 addRow(btn('Disable daily reminder',()=>{delete db.dailyAlarm;refreshTool()}))
}
let lastBegan,lastSession,prevElapsed=0,lastPulse=0
window.sessionChanged=()=>{
 if(session&&lastSession!==session&&db.autoZen==='1'&&!session.rest&&!studio.open)setZen(true)
 if(session!==lastSession||session?.began!==lastBegan){lastBegan=session?.began;prevElapsed=session?elapsed():0;lastSession=session}
 updateGain();extraLabel()
}
function cue(text){wakeClock();notify(text);chime()}
function pulse(){
 const now=Date.now(),d=new Date(now)
 if(db.sleepAt){
  if(+db.sleepAt<=now){stopSound();delete db.sleepAt;updateGain();if(studio.open&&page.dataset.tool==='Audio')refreshTool()}
  else if(gainFactor()<1)updateGain()
 }
 if(db.scheduled){
  const a=readState('scheduled',{})
  if(now>=a.at){
   delete db.scheduled
   if(session||dialog.open||panel.open||studio.open||now-a.at>60000)notify('Scheduled start missed · clock busy or asleep')
   else startNamed(a.name,a.minutes)
  }
 }
 if(!document.hidden&&(lastExtra!==d.getMinutes()||db.percent==='1'&&session?.duration))extraLabel()
 if(db.dailyAlarm&&db.dailyAlarm===d.toTimeString().slice(0,5)&&db.alarmDate!==localDate()){
  db.alarmDate=localDate();cue(db.alarmText||'Time to focus')
 }
 if(!session||session.rest)return
 if(lastSession!==session){lastSession=session;prevElapsed=elapsed()}
 if(session.paused){
  if(+db.pauseReminder&&now-session.start>=db.pauseReminder*60000&&lastPulse!==session.start){lastPulse=session.start;cue('Still paused · resume when ready')}
  return
 }
 const t=elapsed(),cross=n=>prevElapsed<n&&t>=n
 const messages=[]
 if(db.midBell==='1'&&session.duration&&cross(session.duration/2))messages.push('Halfway there')
 if(db.lastBell==='1'&&session.duration>60&&cross(session.duration-60))messages.push('One minute left')
 for(const [k,text] of Object.entries({Water:'Water break',Stretch:'Time to stretch',Eyes:'Look into the distance',Custom:db.customCue||'Check in'})){
  const gap=db['remind'+k]*60
  if(gap>0&&Math.floor(t/gap)>Math.floor(prevElapsed/gap))messages.push(text)
 }
 if(db.goalBell==='1'&&db.lastGoal!==localDate()&&total()+t>=(+db.goal||120)*60){messages.push('Daily goal reached!');db.lastGoal=localDate()}
 if(db.milestones==='1'&&[1800,3600,5400].some(cross))messages.push(Math.floor(t/60)+' minutes focused')
 if(messages.length)cue(messages.join(' · '))
 prevElapsed=t
}
setInterval(pulse,1000)
function exportFile(name,content,type='text/plain'){
 const a=el('a'),url=URL.createObjectURL(new Blob([content],{type}))
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function dayOf(x){return x.ended?localDate(x.ended):x.date}
function archiveTools(){
 const q=field('Find task or note','search',''),from=field('Since','date',''),to=field('Through','date','')
 const sound=field('Sound','select','',[['','Any'],...options([...new Set(historyList.map(x=>x.sound||'off'))])])
 const sort=field('Order','select','Newest',options(['Newest','Oldest','Longest','Shortest','Most interruptions']))
 const min=field('Minimum minutes','number',0,[0,1440])
 const starred=field('Bookmarked only','checkbox',false)
 let list=[],limit=25
 const results=el('div')
 addRow(btn('Export filtered CSV',()=>{
  const keys=['date','tag','seconds','planned','sound','pauses','interruptions','laps','note','rating']
  const quote=v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"'
  exportFile('focus-'+localDate()+'.csv',[keys.join(','),...list.map(x=>keys.map(k=>quote(x[k])).join(','))].join('\r\n'),'text/csv')
 }),btn('Full history JSON',()=>exportFile('focus-history.json',JSON.stringify(historyList,null,2),'application/json')))
 page.append(results)
 function draw(){
  const query=q.value.trim().toLowerCase()
  list=historyList.filter(x=>{
   if(starred.checked&&!x.star||sound.value&&(x.sound||'off')!==sound.value||x.seconds<min.value*60)return false
   if(!(x.tag+' '+(x.note||'')).toLowerCase().includes(query))return false
   if(from.value||to.value){
    if(!Number.isFinite(dayNum(x)))return false;const day=x.ended?dayOf(x):new Date(dayNum(x)*86400000).toISOString().slice(0,10)
    if(from.value&&day<from.value||to.value&&day>to.value)return false
   }
   return true
  })
  if(sort.value==='Newest')list.reverse()
  if(sort.value==='Longest')list.sort((a,b)=>b.seconds-a.seconds)
  if(sort.value==='Shortest')list.sort((a,b)=>a.seconds-b.seconds)
  if(sort.value==='Most interruptions')list.sort((a,b)=>(b.interruptions||0)-(a.interruptions||0))
  results.replaceChildren(el('strong',list.length+' session'+(list.length===1?'':'s')+' · '+time(list.reduce((n,x)=>n+x.seconds,0))))
  if(from.value||to.value)results.append(el('small','Date filters include both boundary days.'))
  for(const x of list.slice(0,limit)){
   const item=el('div',x.tag+' · '+time(x.seconds),'toolResult')
   item.append(el('small',[x.date,x.sound,x.rating?x.rating+'/5':'',(x.pauses||0)+' pause'+(x.pauses===1?'':'s'),(x.interruptions||0)+' interruption'+(x.interruptions===1?'':'s')].filter(Boolean).join(' · ')))
   if(x.note)item.append(el('div',x.note))
   if(x.laps?.length)item.append(el('small','Laps · '+x.laps.map(time).join(' / ')))
   const commit=()=>{db.log=JSON.stringify(historyList);refreshJourney();draw()}
   item.append(row(btn(x.star?'Unstar':'Bookmark',()=>{x.star=!x.star;commit()}),btn('Edit & rate',()=>{
    modal('Session review','<input aria-label="Task" required maxlength="80"><textarea aria-label="Notes" maxlength="1200"></textarea><select aria-label="Focus rating"><option value="">No rating</option>'+[1,2,3,4,5].map(n=>'<option value="'+n+'">'+n+' / 5</option>').join('')+'</select>','Save',()=>{
     x.tag=tag.value.trim()||x.tag;x.note=note.value;x.rating=+rating.value;commit();openTools('Records')
    })
    const [tag,note,rating]=dialog.querySelectorAll('input,textarea,select');tag.value=x.tag;note.value=x.note||'';rating.value=x.rating||''
   }),btn('Queue again',()=>{addTask(x.tag,Math.max(1,Math.round((x.planned||x.seconds)/60)));openStudio('Plan')})))
   results.append(item)
  }
  if(list.length>limit)results.append(btn('Show more',()=>{limit+=25;draw()}))
 }
 for(const x of [q,from,to,sound,sort,min,starred])x.oninput=()=>{limit=25;draw()}
 draw()
}
function reportTools(){
 const days=field('Period','select',7,[[7,'Last 7 days'],[30,'Last 30 days'],[90,'Last 90 days'],[0,'All time']])
 const result=el('div');page.append(result)
 function show(){
  const n=+days.value
  const dates=Array.from({length:2*n},(_,i)=>{const d=new Date();d.setDate(d.getDate()-i);return d.toLocaleDateString()})
  const subset=i=>historyList.filter(x=>!n||dates.slice(i,i+n).includes(x.date))
  const list=subset(0),sum=a=>a.reduce((s,x)=>s+x.seconds,0),seconds=sum(list)
  const add=(k,v)=>result.append(row(el('span',k,'expand'),el('strong',v)))
  result.replaceChildren()
  add('Total focus',time(seconds))
  if(n){
   const diff=seconds-sum(subset(n))
   add('Change from previous '+n+' days',(diff>=0?'+':'−')+time(Math.abs(diff)))
  }
  if(!list.length){result.append(el('p','Save a session to populate this report.'));return}
  add('Average session',time(seconds/list.length))
  const times=list.map(x=>x.seconds).sort((a,b)=>a-b)
  add('Median session',time((times[Math.floor(times.length/2)]+times[Math.floor((times.length-1)/2)])/2))
  const planned=list.filter(x=>x.planned)
  if(planned.length)add('Timer completion',Math.round(100*planned.filter(x=>x.seconds>=x.planned).length/planned.length)+'%')
  const rated=list.filter(x=>x.rating)
  if(rated.length)add('Average focus rating',(rated.reduce((n,x)=>n+x.rating,0)/rated.length).toFixed(1)+' / 5')
  add('Interruptions logged',String(list.reduce((n,x)=>n+(x.interruptions||0),0)))
  const byDay=new Map()
  list.forEach(x=>byDay.set(x.date,(byDay.get(x.date)||0)+x.seconds))
  add('Days meeting current goal',String([...byDay.values()].filter(s=>s>=(+db.goal||120)*60).length))
  const best=[...byDay].sort((a,b)=>b[1]-a[1])[0];add('Best day · '+best[0],time(best[1]))
  for(const [title,key] of [['Time by task',x=>x.tag],['Time by sound',x=>x.sound||'off'],['Weekday · timestamped sessions',x=>x.ended?new Date(x.ended).toLocaleDateString('en',{weekday:'long'}):null]]){
   const groups=new Map()
   for(const x of list){const k=key(x);if(k)groups.set(k,(groups.get(k)||0)+x.seconds)}
   result.append(el('div',title,'toolTitle'))
   for(const [k,v] of [...groups].sort((a,b)=>b[1]-a[1]).slice(0,10)){
    const r=el('div',k+' · '+time(v),'barLine'),bar=el('i');bar.style.width=(v/seconds*100)+'%';r.append(bar);result.append(r)
   }
  }
 }
 days.onchange=show;show()
 addRow(btn('Save report',()=>exportFile('focus-report-'+localDate()+'.txt',days.selectedOptions[0].text+'\n'+result.innerText)))
}
function journalTools(){
 const day=field('Journal date','date',localDate())
 const area=el('textarea'),counter=el('p')
 area.placeholder='What helped you focus today?';area.maxLength=6000
 const records=readState('journal',{})
 const entries=el('div')
 const count=()=>counter.textContent=(area.value.trim().match(/\S+/g)||[]).length+' words · saved on this device'
 function load(){area.value=records[day.value]||'';count()}
 area.oninput=()=>{if(!day.value)day.value=localDate();records[day.value]=area.value;db.journal=JSON.stringify(records);count();list()}
 function list(){entries.replaceChildren();for(const k of Object.keys(records).sort().reverse())if(records[k])entries.append(btn(k,()=>{day.value=k;load()}))}
 day.onchange=load;page.append(area,counter)
 addRow(btn('Use reflection prompts',()=>{area.value+='\nWhat went well?\n\nWhat distracted me?\n\nFirst step tomorrow?\n';area.oninput();area.focus()}),btn('Export journal',()=>exportFile('journal.txt',Object.entries(records).sort().map(([day,v])=>day+'\n'+v).join('\n\n'))))
 sectionTitle('Entries');page.append(entries);list();load()
}
const toolsIndex={
 Today:['Plan your top three, start a task or review your day · Y',()=>window.showToday()],
 Display:['Idle fade, dial style, date, world clock and goal',displayTools],
 Timers:['Presets, delayed starts and finish times',timerTools],
 Session:['Notes, laps, interruptions, overtime and duration',sessionTools],
 Planner:['Batch tasks, saved routines and queue timing',plannerTools],
 Audio:['Favorite sounds, saved mixes, sleep timer and bell',soundTools],
 Reminders:['Break prompts, daily alarms and automatic Zen',reminders],
 Records:['Search, filters, reviews, bookmarks and export',archiveTools],
 Reports:['Completion, comparisons, tasks and sound charts',reportTools],
 Journal:['Daily entries, reflection prompts and export',journalTools],
 Shortcuts:['Keyboard guide and quick commands',()=>{
  addRow(primary('Browse shortcuts and features',()=>window.showClockGuide()))
 }]
}
document.addEventListener('keydown',e=>{
 if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||dialog.open||studio.open||!$('#palette').hidden||!mixer.hidden||e.target.matches('input,textarea,select'))return
 const f={y:()=>openTools('Today'),k:()=>openTools(),r:()=>openTools('Session'),j:()=>openTools('Journal'),l:lap,i:interrupt,d:()=>$('#mode').children[dial.hidden?0:1].click(),f:()=>$('#full').click(),m:()=>$('#music').click(),p:progress}[e.key.toLowerCase()]
 if(f){e.preventDefault();f()}
})
applyDisplay()

// Local Journey. Use civil dates so changing clocks never breaks a streak.
const levels=['Spark','Kindled','Ember','Blaze','Ripple','Current','Cascade','Ocean','Smith','Anvil','Steel','Titan','Seeker','Keeper','Luminary','Legend','Orbit','Eclipse','Nova','Timeless']
const tiers=['Spark','Flow','Forge','Legend','Timeless']
const points=[0,50,200,400,750,1200,1800,2500,3500,4700,6000,7600,9500,12000,15000,19000,24000,30000,40000,55000]
const datesNeeded=[0,1,2,4,7,10,14,21,30,45,60,75,90,110,135,160,200,245,300,365]
const civil=d=>Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000)
const dayDate=n=>new Date(n*86400000).toLocaleDateString(undefined,{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'})
const dateParts=new Intl.DateTimeFormat().formatToParts(new Date()).filter(x=>x.type!=='literal').map(x=>x.type)
function dayNum(x){
 if(x.ended)return civil(new Date(x.ended))
 const vals=x.date.match(/\d+/g)||[],parts={}
 dateParts.forEach((k,i)=>parts[k]=+vals[i])
 return civil(new Date(parts.year,parts.month-1,parts.day))
}
function calculateJourney(log,today){
 const days=new Map(),earned=[],frozen=new Set()
 for(const item of log){
  const d=dayNum(item)
  if(!Number.isFinite(d)||d>today||!(item.seconds>0))continue
  if(!days.has(d))days.set(d,{seconds:0,items:[]})
  const data=days.get(d);data.items.push(item);data.seconds+=item.seconds
 }
 let last=null,streak=0,peak=0,reserve=0,run=0,best=0,seconds=0,active=0,level=0,xp=0
 function gap(end){
  if(last===null||end<=last)return
  const missed=end-last;run=0
  if(missed>reserve)streak=0
  else {reserve-=missed;for(let i=last+1;i<=end;i++)frozen.add(i)}
 }
 for(const d of [...days.keys()].sort((a,b)=>a-b)){
  const day=days.get(d)
  seconds+=day.seconds
  if(day.seconds>=600){
   gap(d-1);last=d;active++;streak++;run++
   if(run%7===0)reserve=Math.min(2,reserve+1)
   peak=Math.max(streak,peak);best=Math.max(best,run)
  }
  xp=Math.floor(seconds/60)+active*20+(seconds>=60?20:0)
  if(!earned.length)earned.push(d)
  while(level<19&&xp>=points[level+1]&&active>=datesNeeded[level+1]){level++;earned.push(d)}
 }
 gap(today-1)
 const next=Math.min(19,level+1)
 const percent=level===19?100:Math.max(0,Math.floor(100*Math.min(1,(xp-points[level])/(points[next]-points[level]),(active-datesNeeded[level])/(datesNeeded[next]-datesNeeded[level]))))
 return {days,earned,level,next,percent,active,xp,seconds,peak,streak,reserve,run,best,frozen,today}
}
let journey
const fire='M12 2c1 4-1 6-2 8L7 7C2 14 5 21 12 21S23 12 12 2Z'
const compass='M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 8l-3 5-5 3 3-5Z'
const badgeIcons=['M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2Z',fire,'M12 2Q-3 18 12 22Q27 18 12 2M12 13Q6 20 12 22Q18 20 12 13',compass,tagPaths[6],tagPaths[2],tagPaths[9],tagPaths[7],tagPaths[4],tagPaths[0]]
function medal(i,locked=false,secret=false){
 const n=el('span','','coin tier'+Math.floor(i/4)+(locked?' locked':''))
 if(secret)n.textContent='?'
 else n.append(createIcon(badgeIcons[i%badgeIcons.length]))
 return n
}
function meter(value){
 const m=el('span','','jMeter'),fill=el('i');fill.style.width=Math.max(0,Math.min(value,100))+'%';m.append(fill);return m
}
const strip=btn('',()=>openSettings('Journey')),todayBtn=btn('',()=>openSettings('Stats'))
strip.id='levelStrip';todayBtn.id='todayStats'
$('header').append(strip);actions.after(todayBtn)
const panel=el('dialog'),side=el('div','','jSide'),content=el('div','','jPage')
panel.id='settingsPanel';panel.setAttribute('aria-label','Focus Clock settings')
const bar=el('div','','jHead'),exitSettings=btn('×',()=>panel.close());exitSettings.title='Close settings'
bar.append(el('span','Focus Clock'),exitSettings)
panel.append(bar,side,content);body.append(panel)
panel.addEventListener('click',e=>{if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left)panel.close()})
const shortTime=s=>(s>=3600?Math.floor(s/3600)+'h ':'')+Math.floor(s%3600/60)+'m'
function refreshJourney(){
 const j=journey=calculateJourney(historyList,civil(new Date()))
 const label=el('span','','jLabel'),caption=el('span',levels[j.level])
 caption.append(el('small',j.percent+'%'))
 label.append(caption,meter(j.percent))
 strip.replaceChildren(medal(j.level),label,el('span',String(j.level+1),'levelNo'))
 strip.title='Journey · Level '+(j.level+1)+' · '+levels[j.level]+(j.level<19?' → '+levels[j.next]:'')
 const today=j.days.get(j.today),n=today?.items.length||0
 todayBtn.replaceChildren(el('span',shortTime(today?.seconds||0)+'  ·  '+n+' session'+(n===1?'':'s')+'  ·  '+j.streak+'-day streak'),createIcon(fire))
 todayBtn.title='Open stats · Save 10 focus minutes in a day to count it'
}
function leaveSettings(fn){return ()=>{panel.close();fn()}}
function settingRow(...nodes){const line=row(...nodes);content.append(line);return line}
function jCard(...children){const c=el('div','','jCard');c.append(...children);return c}
const copyJ=s=>el('div',s,'jCopy')
function subJ(t){content.append(el('h4',t))}
function metric(label,value){const a=el('div');a.append(el('strong',String(value)),el('small',label));return a}
function summaryRow(...nodes){const list=el('div','','jSummary');list.append(...nodes);return list}
function need(i){
 const j=journey
 return [Math.max(0,points[i]-j.xp)+' XP',Math.max(0,datesNeeded[i]-j.active)+' more active day'+(datesNeeded[i]-j.active===1?'':'s')].join(' · ')
}
function inspectMedal(i,badge){
 const j=journey,secret=badge?badge.secret:i>j.next,locked=badge?!badge.won:i>j.level
 const view=el('dialog','','rewardView'),stamp=medal(i,locked,secret)
 const title=secret?'Hidden '+(badge?'badge':'title'):badge?badge.name:levels[i]
 const label=badge?'Focus badge':'Level '+(i+1)+' · '+tiers[Math.floor(i/4)]+' tier'
 const detail=badge?(secret?'Keep focusing to reveal this badge.':badge.desc):secret?'Revealed at level '+i:locked?need(i):j.earned[i]!=null?'Earned '+dayDate(j.earned[i]):'Start your first session'
 const front=Array.from(stamp.childNodes),back=el('strong',locked?'Locked':badge?'Earned':'Level '+(i+1))
 let flipped=false
 function flip(){
  flipped=!flipped
  if(!reducedMotion.matches)stamp.animate([{transform:'rotateY(180deg)'},{transform:'rotateY(0deg)'}],{duration:420,easing:'ease-out'})
  stamp.replaceChildren(...(flipped?[back]:front))
 }
 stamp.onclick=flip
 view.append(stamp,el('small',label),el('h2',title),copyJ(detail),meter(locked?(!badge&&i===j.next?j.percent:0):100),row(btn('Flip',flip),btn('Close',()=>view.close())))
 body.append(view);view.onclose=()=>view.remove();view.showModal()
}
function journeyPage(){
 const j=journey,i=j.level,n=j.next
 const hero=el('div','','jHero'),info=el('div'),coin=btn('',()=>inspectMedal(i))
 coin.title='Open '+levels[i];coin.append(medal(i));info.append(el('small','LEVEL '+(i+1)+' · '+tiers[Math.floor(i/4)].toUpperCase()+' TIER'),el('h2',levels[i]),el('span',i===0?'Begin with ten minutes today.':i===1?'You made time to focus. Keep it going.':'You’ve focused on '+j.active+' different days.'))
 hero.append(coin,info);content.append(hero)
 settingRow(el('b',i===19?'All levels reached':'Next: '+levels[n]),el('span',j.percent+'%'))
 content.append(meter(j.percent),el('div','•    XP    '+j.xp+' of '+points[n]+'   ·   '+Math.max(0,points[n]-j.xp)+' to go','jLine'),el('div','•    ACTIVE DAYS    '+j.active+' of '+datesNeeded[n]+'   ·   '+Math.max(0,datesNeeded[n]-j.active)+' to go','jLine'),copyJ('Each saved minute earns 1 XP. Earn 20 XP once for your first minute and 20 XP each day you log at least 10 minutes.'))
 const freeze=row(el('b','Streak freezes'),el('span','❄  '.repeat(j.reserve)+'○  '.repeat(2-j.reserve)),el('small',j.reserve+' of 2'))
 content.append(jCard(summaryRow(metric('day streak',j.streak),metric('longest',j.peak),metric('saved focus',shortTime(j.seconds))),freeze,copyJ('Seven consecutive active days earn one freeze. Next in '+(7-j.run%7)+' days. A freeze automatically protects one missed day. If a gap exceeds your supply, your streak resets and you keep your freezes.'),btn('See your focus calendar in Stats',()=>openSettings('Stats'),'jLink')))
 subJ('The Path')
 const road=el('div','','road')
 tiers.forEach((tier,k)=>{
  const r=el('div','','tierRow');r.append(el('small',tier.toUpperCase()))
  for(let p=0;p<4;p++){
   const x=k*4+p,secret=x>n
   const b=btn('',()=>inspectMedal(x),'jNode'+(x===i?' here':''))
   b.append(medal(x,x>i,secret),el('b',secret?'Hidden title':levels[x]),el('small',secret?'Revealed at level '+x:x>i?need(x):j.earned[x]!=null?dayDate(j.earned[x]):'Starting level'))
   b.title='Level '+(x+1);r.append(b)
  }
  road.append(r)
 })
 content.append(road)
 settingRow(btn('This month’s Focus Wrapped',()=>wrapped(false)),btn(new Date().getFullYear()+' Wrapped',()=>wrapped(true)))
 const badges=journeyBadges(j)
 subJ('Badges   '+badges.filter(x=>x.won).length+' / 20')
 const grid=el('div','','badgeGrid')
 badges.forEach((badge,k)=>{
  const b=btn('',()=>inspectMedal(k,badge),badge.won?'won':'')
  b.append(badge.secret?el('b','?'):createIcon(badgeIcons[k%10]),el('b',badge.secret?'Hidden badge':badge.name),el('small',badge.secret?'Keep focusing to reveal.':badge.desc));grid.append(b)
 })
 content.append(grid,copyJ('Level '+(i+1)+' of 20. Both XP and active days count toward your next level.'))
}
function journeyBadges(j){
 const has=fn=>historyList.some(fn)
 return [
 ['First Focus','Save a session',historyList.length>0],['Week Warrior','7-day streak',j.peak>=7],['Monthly Master','Reach 30 days in a streak',j.peak>=30],['Ten Hour Club','10 hours of focus',j.seconds>=36000],
 ['Fifty Hours Deep','50 hours of focus',j.seconds>=180000],['Century Focus','100 hours of focus',j.seconds>=360000],['Marathon Session','Over two hours in one session',has(x=>x.seconds>7200)],['Early Bird','Start before 7 am',has(x=>x.started&&new Date(x.started).getHours()<7)],
 ['Night Owl','Focus across midnight',has(x=>x.started&&dayNum(x)>civil(new Date(x.started)))],['Renaissance Focus','Use five different tags',new Set(historyList.map(x=>x.tag)).size>=5],['Consistent','30 active days',j.active>=30],['Laser Mode','Five sessions without logged interruptions',historyList.filter(x=>!x.interruptions).length>=5],
 ...[10,30,100,365].map((d,i)=>[['Ten Straight','Thirty Strong','Century','Year One'][i],d+' consecutive active days',j.best>=d]),
 ['Explorer','Try five sounds',new Set(historyList.map(x=>x.sound).filter(x=>x&&x!=='off')).size>=5],['Reflect','Save five session notes',historyList.filter(x=>x.note).length>=5],['Pacer','Mark five laps in one session',has(x=>x.laps?.length>=5)],['Collector','Bookmark ten sessions',historyList.filter(x=>x.star).length>=10]
 ].map(([name,desc,won],i)=>({name,desc,won,secret:i>=16&&!won}))
}
function wrapped(year){
 const now=new Date(),start=civil(new Date(now.getFullYear(),year?0:now.getMonth(),1))
 const list=historyList.filter(x=>dayNum(x)>=start),map=new Map()
 for(const x of list)map.set(x.tag,(map.get(x.tag)||0)+x.seconds)
 const title=now.toLocaleDateString('en',year?{year:'numeric'}:{month:'long',year:'numeric'})+' Wrapped'
 const lines=[shortTime(list.reduce((n,x)=>n+x.seconds,0))+' focused',list.length+' sessions',new Set(list.map(dayNum)).size+' days of focus','Top activity · '+([...map].sort((a,b)=>b[1]-a[1])[0]?.[0]||'—')]
 const view=el('dialog','','wrapView')
 view.append(el('h2',title),...lines.map(x=>el('p',x)),row(btn('Save summary',()=>exportFile('Focus Wrapped.txt',[title,...lines].join('\n'))),btn('Close',()=>view.close())))
 body.append(view);view.onclose=()=>view.remove();view.showModal()
}
const builtinTags='Code Write Study Design Rest Meet Exercise Read Plan Research Music Break Personal Other'.split(' ')
function jField(label,type,value,opts=[]){
 const box=el('label',label,'jField'),x=el(type==='select'?'select':'input')
 if(type==='select')for(const v of opts)x.add(new Option(v,v))
 else x.type=type
 if(type==='checkbox')x.checked=value
 else x.value=value
 if(type==='text')x.maxLength=48
 box.append(x);content.append(box);return x
}
function pref(key,label,def=false){
 const input=jField(label,'checkbox',db[key]==null?def:db[key]==='1')
 input.onchange=()=>db[key]=input.checked?'1':'0'
 return input
}
function accountPage(){
 content.append(copyJ('Local profile · saved on this PC'))
 const name=jField('Display name','text',db.nickname||''),goal=jField('Daily focus goal (minutes)','number',db.goal||120)
 goal.min=1;goal.max=1440;goal.required=true
 subJ('Exams')
 const exam=jField('Exam title','text',db.exam||''),date=jField('Exam date','date',db.examDay||'')
 content.append(copyJ('Set a date to show a countdown under the clock. Clear the date to hide it.'))
 settingRow(primary('Save',()=>{
  if(!goal.reportValidity())return
  db.nickname=name.value.trim();db.goal=goal.value;db.exam=exam.value.trim();db.examDay=date.value;settings();extraLabel();panel.close();notify('Profile saved')
 }),btn('Export my sessions',()=>exportFile('focus-history.json',JSON.stringify(historyList,null,2),'application/json')))
 settingRow(btn('History and delete controls',leaveSettings(progress)),btn('Studio',leaveSettings(()=>openStudio('Plan'))))
}
function statsPage(){
 const period=jField('Show','select','3 months',['1 month','3 months','6 months','12 months'])
 const section=el('div'),items=el('div')
 content.append(section,items)
 const j=journey
 function render(){
  const n=parseInt(period.value),now=new Date(),start=new Date(now.getFullYear(),now.getMonth()-n+1,1),cal=el('div','','jCalendar')
  let seconds=0
  for(let k=0;k<n;k++){
   const date=new Date(start.getFullYear(),start.getMonth()+k,1),month=el('div'),cells=el('div','','jCells')
   for(let i=0;i<date.getDay();i++)cells.append(el('i'))
   const label=date.toLocaleDateString(undefined,{month:'short'}),m=date.getMonth()
   while(date.getMonth()===m){
    const d=civil(date),s=j.days.get(d)?.seconds||0
    seconds+=s
    const b=btn('',()=>show(d));b.disabled=d>j.today
    if(s)b.style.background=['#bcdcc0','#86b386','#558b57','#2a542a'][s>=7200?3:s>=3600?2:s>=1500?1:0]
    if(j.today===d)b.style.outline='1px solid var(--red)'
    b.title=dayDate(d)+' · '+shortTime(s);b.setAttribute('aria-label',b.title)
    if(j.frozen.has(d))b.textContent='❄'
    cells.append(b);date.setDate(date.getDate()+1)
   }
   month.append(cells,el('small',label));cal.append(month)
  }
  section.replaceChildren(summaryRow(metric('current streak',j.streak+' days'),metric(period.value+' total',shortTime(seconds))),cal)
  show(null)
 }
 function show(day,all=false){
  items.replaceChildren()
  const selected=historyList.filter(x=>day===null||dayNum(x)===day).reverse()
  if(!selected.length)items.append(copyJ('No saved sessions'+(day===null?'':' on '+dayDate(day))+'.'))
  for(const x of selected.slice(0,all?selected.length:12)){
   const r=row(el('span',x.date+(x.started?' · '+clockLabel(x.started):'')),el('b',x.tag),el('span',time(x.seconds)))
   items.append(r)
  }
  items.append(row(btn('Load full history',()=>show(null,true)),btn('Search & review',leaveSettings(()=>openTools('Records'))),btn('Manage sessions',leaveSettings(progress))))
 }
 period.onchange=render;render()
}
function planSettings(){
 const split=el('div','','jSplit'),leftBox=el('div'),right=el('div')
 split.append(leftBox,right)
 const later=new Date(Date.now()+900000)
 subJ('Add focus block')
 const fields=[jField('Date','date',localDate(later)),jField('Time','time',later.toTimeString().slice(0,5)),jField('Duration (minutes)','number',60),jField('Repeat','select','Once',['Once','Daily','Weekdays','Weekly']),jField('Activity','select','Focus',['Focus',...builtinTags,...readList('customTags')]),jField('Remind me 5 min before','checkbox',true)]
 const [date,start,mins,repeat,tag,remind]=fields
 mins.min=1;mins.max=1439;fields.slice(0,3).forEach(x=>x.required=true)
 leftBox.append(content.querySelector('h4'),...fields.map(x=>x.parentElement))
 const error=copyJ(''),blocks=readList('blocks')
 leftBox.append(copyJ('Reminders appear while the app is open.'),error,primary('Save focus block',()=>{
  if(!fields.slice(0,3).every(x=>x.reportValidity()))return
  const at=+new Date(date.value+'T'+start.value)
  if(!(at>Date.now())){error.textContent='Choose a future time.';return}
  const b={at,mins:+mins.value,repeat:repeat.value,tag:tag.value,remind:remind.checked}
  if(b.repeat==='Weekdays'&&[0,6].includes(new Date(at).getDay())){error.textContent='Select a weekday.';return}
  blocks.push(b);writeList('blocks',blocks);openSettings('Plan')
 }))
 right.append(el('h4','Scheduled'))
 if(!blocks.length)right.append(copyJ('Nothing planned yet.'))
 for(const b of blocks.sort((a,b)=>a.at-b.at)){
  right.append(jCard(el('b',b.tag+' · '+b.mins+' min'),copyJ(new Date(b.at).toLocaleString()+' · '+b.repeat),row(btn('Start',()=>{if(!session){panel.close();startNamed(b.tag,b.mins)}}),btn('Remove',()=>{blocks.splice(blocks.indexOf(b),1);writeList('blocks',blocks);openSettings('Plan')}))))
  if(session)right.lastChild.querySelector('button').disabled=true
 }
 content.append(split)
}
function schedulePulse(){
 const now=Date.now(),d=new Date(),today=civil(d)
 if(today!==journey.today){refreshJourney();extraLabel()}
 if(db.blocks&&db.blocks!=='[]'){
  const a=readList('blocks');let dirty=false
  for(const b of [...a]){
   if(now>=b.at){
    if(now-b.at<60000&&db.planAlerts!=='0')cue(b.tag+' · scheduled now')
    if(b.repeat==='Once')a.splice(a.indexOf(b),1)
    else {
     const t=new Date(b.at)
     do{t.setDate(t.getDate()+(b.repeat==='Weekly'?7:1))}while(+t<=now||b.repeat==='Weekdays'&&[0,6].includes(t.getDay()))
     b.at=+t;delete b.warned
    }
    dirty=true
   }else if(b.remind&&!b.warned&&b.at-now<=300000&&db.planAlerts!=='0'){
    cue(b.tag+' begins in '+Math.ceil((b.at-now)/60000)+' min');b.warned=true;dirty=true
   }
  }
  if(dirty)writeList('blocks',a)
 }
 for(const key of ['streakAlert','goalAlert']){
  if(db[key]==='1'&&db[key+'At']===d.toTimeString().slice(0,5)&&+db[key+'Day']!==today){
   db[key+'Day']=today
   if(total()<(key==='streakAlert'?600:(+db.goal||120)*60))cue(key==='streakAlert'?'Make time for your streak':'Ready for today’s goal?')
  }
 }
}
function tagSettings(){
 const a=readList('customTags')
 const title=jField('New activity','text','')
 settingRow(btn('Add tag',()=>{
  const t=title.value.trim()
  if(!t||[...builtinTags,...a].some(v=>v.toLowerCase()===t.toLowerCase()))return
  writeList('customTags',[...a,t]);openSettings('Tags')
 }))
 for(const tag of a)settingRow(el('b',tag),btn('Remove',()=>{writeList('customTags',a.filter(t=>t!==tag));openSettings('Tags')}))
 subJ('Default')
 builtinTags.forEach((tag,i)=>settingRow(createIcon(tagPaths[i]),el('span',tag,'expand'),el('small','Built-in')))
}
function soundSettings(){
 const enabled=jField('Sound effects','checkbox',db.quietBell!=='1')
 enabled.onchange=()=>db.quietBell=enabled.checked?'0':'1'
 const volume=jField('Bell volume','range',db.bellLevel||100);volume.min=1
 volume.oninput=()=>db.bellLevel=volume.value
 settingRow(btn('Preview',()=>{unlockAudio();chime()}))
 pref('softBell','Reduce sounds')
 const type=jField('Goal completion sound','select',db.timbre||'Bell chime',['Bell chime','Soft tok','Silent'])
 type.onchange=()=>db.timbre=type.value
 pref('endBell','Chime when ended early')
 pref('dragTicks','Tick when dragging')
 pref('milestones','Milestone chimes at 30, 60 and 90 minutes')
 const switchMode=jField('Window switch detection','select',db.switchMode||'Off',['Off','Track','Auto-pause'])
 switchMode.onchange=()=>db.switchMode=switchMode.value
 settingRow(btn('Audio tools',leaveSettings(()=>openTools('Audio'))),btn('Create mix',leaveSettings(()=>openStudio('Mix'))))
}
window.addEventListener('blur',()=>{
 if(!session||session.paused||session.rest)return
 if(db.switchMode==='Track')interrupt()
 if(db.switchMode==='Auto-pause'&&!document.querySelector('dialog[open]'))$('#pause')?.click()
})
function alertSettings(){
 content.append(copyJ('In-app reminders run while Focus Clock is open.'))
 pref('planAlerts','Scheduled session reminders',true)
 for(const [k,label,v] of [['streakAlert','Streak reminder','20:00'],['goalAlert','Daily goal nudge','09:00']]){
  pref(k,label)
  const t=jField('Remind at','time',db[k+'At']||v)
  t.onchange=()=>db[k+'At']=t.value
  if(!db[k+'At'])db[k+'At']=v
 }
 settingRow(btn('More reminders',leaveSettings(()=>openTools('Reminders'))))
}
function appearanceSettings(){
 const dark=jField('Dark mode','checkbox',db.dark==='1')
 dark.onchange=()=>$('#theme').click()
 const scene=jField('Background','select',db.scene||'Classic',scenes)
 scene.onchange=()=>{db.scene=scene.value;paintScene(scene.value)}
 const face=jField('Font throughout the app','select',$('#type').value,[])
 for(const option of $('#type').options)face.add(new Option(option.text,option.value))
 face.value=$('#type').value;face.onchange=()=>{$('#type').value=face.value;applyFont()}
 settingRow(btn('Color wheel',leaveSettings(()=>$('#colors').click())),btn('Display controls',leaveSettings(()=>openTools('Display'))))
}
function guidePage(){
 for(const [title,text] of [['Start Focus','Choose Now for a stopwatch, Timer for a countdown or Pomodoro for alternating work and rest.'],['The red dot','Click the dot to set a timer. Drag around the clock edge to adjust minutes. The dot shows the remaining minutes within the hour.'],['Journey','Save at least ten minutes per day. Click your level above the clock for medals and freezes. Click the streak under Start Focus for Stats.'],['Quick controls','Press Y for Today, K for tools, R for session notes, L for a lap, S for Studio and N for your inbox. Move the mouse to bring the controls back.']]){
  subJ(title);content.append(copyJ(text))
 }
 settingRow(btn('All shortcuts',leaveSettings(()=>window.showClockGuide())),btn('All features',leaveSettings(()=>window.showClockGuide('Features'))))
}
const settingsPages={Account:accountPage,Plan:planSettings,Stats:statsPage,Insights:()=>{
 const a=stats(),h=a.hours.indexOf(Math.max(...a.hours))
 content.append(summaryRow(metric('Longest session',time(a.record)),metric('Active days',journey.active),metric('Peak hour',a.hours[h]?pad(h)+':00':'—')))
 content.append(copyJ(a.hours[h]?'You’ve logged the most focus time in sessions starting around '+pad(h)+':00. Try scheduling your next block then.':'Save a timed session for hour-by-hour insights.'))
 settingRow(btn('Detailed reports',leaveSettings(()=>openTools('Reports'))),btn('Hourly chart',leaveSettings(()=>openStudio('Insights'))))
},Journey:journeyPage,Tags:tagSettings,Sounds:soundSettings,Notifications:alertSettings,Appearance:appearanceSettings,Guide:guidePage,About:()=>{
 content.append(copyJ('Focus Clock for Windows · Offline edition. Your sessions, plans and notes are kept on this computer. Website accounts and online statistics are separate.'))
 settingRow(btn('Open Studio',leaveSettings(()=>openStudio('Plan'))))
}}
const pathsJ=[tagPaths[5],tagPaths[8],'M4 20V11M12 20V4M20 20V8',tagPaths[6],compass,'M3 3h8l10 10-8 8L3 11Z M7 7h.1',icons.music,'M4 18h16l-2-4V9a6 6 0 1 0-12 0v5ZM10 21h4','M3 3h18v18H3ZM3 18l6-7 4 4 3-4 5 6',tagPaths[2],'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 16v-5M12 7v.1']
function openSettings(name){
 wakeClock();refreshJourney()
 if(studio.open)studio.close()
 if(dialog.open)dialog.close()
 side.replaceChildren();content.replaceChildren(el('h3',name))
 Object.keys(settingsPages).forEach((label,i)=>{
  const b=btn(label,()=>openSettings(label));b.prepend(createIcon(pathsJ[i]));b.setAttribute('aria-current',label===name?'page':'false');side.append(b)
 })
 side.append(btn('All tools  ·  K',leaveSettings(()=>openTools()),'jTools'))
 settingsPages[name]()
 if(!panel.open)panel.showModal()
 content.scrollTop=0
}
refreshJourney()
setInterval(schedulePulse,5000)
document.addEventListener('keydown',e=>{if(panel.open)e.stopImmediatePropagation()},true)
window.addEventListener('storage',e=>{if(e.key==='log')refreshJourney()})
/* More offline tools */

// Additional offline tools. Each collection owns one storage key.
;(()=>{
const day=()=>civil(new Date())
const dateKey=d=>new Date(d*86400000).toISOString().slice(0,10)
const fromDate=s=>Math.floor(Date.parse(s)/86400000)
const id=()=>crypto.randomUUID()
const select=(label,items,value=items[0])=>field(label,'select',value,options(items))
const num=(label,v,min=1,max=1440)=>field(label,'number',v,[min,max])
const input=(label,v='')=>field(label,'text',v)
const date=(label,v='')=>field(label,'date',v)
const valid=(...xs)=>xs.every(x=>x.reportValidity())
function area(label,value=''){
 const t=el('textarea');t.value=value;t.maxLength=16000;t.placeholder=label;t.setAttribute('aria-label',label);page.append(t);return t
}
const splitLines=s=>s.split('\n').map(x=>x.trim()).filter(Boolean)
const distinct=a=>[...new Set(a.filter(Boolean))]
const sum=a=>a.reduce((n,x)=>n+x.seconds,0)
const fmt=n=>time(Math.round(n))
const file=(name,values)=>exportFile(name+'.txt',values.join('\n'))
const group=(...children)=>{const c=el('div','','workCard');c.append(...children);return c}
const summary=(title,sub)=>{const t=el('div',String(title),'workSummary');if(sub)t.append(el('small',sub));return t}
const attach=(...xs)=>page.append(...xs)
const actionsFor=(...xs)=>{const n=el('div','','workActions');n.append(...xs);return n}
const actions=(...xs)=>attach(actionsFor(...xs))
const go=(name)=>toolsHome(name)
function collection(key){
 const items=readList(key)
 function saveAll(refresh=true){
  try{writeList(key,items)}catch{msg('Storage is full. Export your work before adding more.');return false}
  if(refresh)refreshTool()
  return true
 }
 function add(x,refresh=true){items.push({id:id(),...x});return saveAll(refresh)}
 function discard(x){
  const i=items.indexOf(x)
  if(i<0)return
  items.splice(i,1)
  if(saveAll()){
   const m=$('.toolMsg')
   m.append('Removed. ',btn('Undo',()=>{const a=readList(key);a.splice(i,0,x);writeList(key,a);refreshTool()}))
  }
 }
 return {items,add,saveAll,discard}
}
function live(render,controls){
 const list=el('div');attach(list)
 function draw(){list.replaceChildren();render(list);if(!list.children.length)list.append(copyJ('No matches yet.'))}
 for(const x of controls)x.addEventListener('input',draw)
 draw()
}
function subview(title,fn){
 const name=page.dataset.tool
 page.replaceChildren(btn('‹ '+name,()=>go(name),'toolBack'))
 heading(title,'');const m=el('div','','toolMsg');m.setAttribute('role','status');attach(m)
 fn();page.scrollTop=0
}
function enqueue(name,minutes){addTask(name,minutes);msg('Added to the focus queue.')}
function board(){
 const {items,add,saveAll,discard}=collection('workBoard')
 const columns=['Backlog','Doing','Done']
 function editor(x){
  subview(x?'Edit task':'Create a task',()=>{
   const title=input('Task',x?.title),project=input('Project',x?.project),priority=select('Priority',['Normal','High','Low'],x?.priority||'Normal'),due=date('Due date',x?.due),mins=num('Budget in minutes',x?.mins||25,1,720)
   sectionTitle('Checklist');const checks=area('One step per line',x?.checks.map(t=>t.label).join('\n'))
   actions(primary('Save task',()=>{
    if(!title.value.trim())return msg('Name your task.')
    if(!valid(mins))return
    const data={title:title.value.trim(),project:project.value.trim(),priority:priority.value,due:due.value,mins:+mins.value,checks:splitLines(checks.value).map(label=>({label,done:!!x?.checks.find(t=>t.label===label)?.done}))}
    if(x){Object.assign(x,data);saveAll()}else add({...data,status:'Backlog'})
   }))
  })
 }
 actions(primary('New task',()=>editor()),btn('Export board',()=>file('Tasks',items.map(x=>[x.project,x.title,x.priority,x.status,x.due,x.mins+'m',...x.checks.map(c=>(c.done?'[x] ':'[ ] ')+c.label)].join(' · ')))))
 const project=select('Project filter',['All projects',...distinct(items.map(x=>x.project))]),which=select('Show',['Open','Overdue','Today','High priority','Completed','Everything'])
 live(list=>{
  const relevant=items.filter(x=>(project.selectedIndex===0||x.project===project.value)&&(['Everything','Completed'].includes(which.value)||x.status!=='Done')&&[true,x.due&&x.due<localDate(),x.due===localDate(),x.priority==='High',x.status==='Done',true][which.selectedIndex])
  list.append(summary(relevant.length+' tasks · '+relevant.reduce((n,x)=>n+x.mins,0)+' min',relevant.filter(x=>x.status==='Done').length+' completed'))
  for(const state of columns){
   const matches=relevant.filter(x=>x.status===state).sort((a,b)=>(a.due||'z').localeCompare(b.due||'z'))
   if(!matches.length)continue
   list.append(el('h4',state))
   for(const x of matches){
    const c=group(summary(x.title,[x.project,x.priority,x.due,x.mins+'m'].filter(Boolean).join(' · ')))
    for(const t of x.checks){
     const l=el('label','','workCheck'),box=el('input');box.type='checkbox';box.checked=t.done
     box.onchange=()=>{t.done=box.checked;saveAll(false)};l.append(box,el('span',t.label));c.append(l)
    }
    c.append(actionsFor(...columns.filter(s=>s!==state).map(s=>btn(s,()=>{x.status=s;saveAll()})),btn('Edit',()=>editor(x)),btn('Queue',()=>enqueue(x.title,x.mins)),btn('Remove',()=>discard(x))))
    list.append(c)
   }
  }
 },[project,which])
}
function notebooks(){
 const {items,add,saveAll,discard}=collection('workNotes')
 function editor(x){
  subview(x?'Edit note':'Write a note',()=>{
   const title=input('Title',x?.title),folder=input('Notebook',x?.folder),text=area('Write here…',x?.text)
   const status=copyJ('');attach(status)
   text.oninput=()=>status.textContent=(text.value.match(/\S+/g)||[]).length+' words · '+Math.ceil((text.value.match(/\S+/g)||[]).length/200)+' min read'
   text.oninput()
   actions(btn('Insert timestamp',()=>{text.setRangeText(new Date().toLocaleString(),text.selectionStart,text.selectionEnd,'end');text.oninput()}),
    btn('Insert session',()=>{const s=session||historyList.at(-1);if(!s)return msg('No session available.');text.value+='\n'+s.tag+' · '+fmt(session?elapsed():s.seconds)+'\n'+(s.note||'');text.oninput()}),
    btn('Insert outline',()=>{text.value+='\nKey idea\n\nEvidence\n\nQuestions to revisit\n';text.oninput()}))
   actions(primary('Save note',()=>{
    if(!text.value.trim())return msg('Add note text first.')
    const data={title:title.value.trim()||text.value.trim().slice(0,45),folder:folder.value.trim()||'General',text:text.value,updated:Date.now()}
    if(x){x.previous=x.text;Object.assign(x,data);saveAll()}else add(data)
   }))
  })
 }
 actions(primary('New note',()=>editor()),btn('Export Markdown',()=>exportFile('Notes.md',items.map(x=>'# '+x.title+'\n\n'+x.text).join('\n\n---\n\n'),'text/markdown')))
 const folder=select('Notebook',['All',...distinct(items.map(x=>x.folder))]),q=input('Search notes')
 live(list=>{
  for(const x of items.slice().sort((a,b)=>(+!!b.pin)-(+!!a.pin)||b.updated-a.updated)){
   if(folder.selectedIndex&&x.folder!==folder.value||!(x.title+' '+x.text).toLowerCase().includes(q.value.toLowerCase()))continue
   const c=group(summary(x.title,x.folder+' · '+new Date(x.updated).toLocaleDateString()),el('div',x.text,'noteBody'))
   const links=actionsFor(btn('Edit',()=>editor(x)),btn(x.pin?'Unpin':'Pin',()=>{x.pin=!x.pin;saveAll()}),btn('Make flashcard',()=>{collection('reviewCards').add({front:x.title,back:x.text,deck:x.folder,due:day(),interval:0},false);msg('Card added to '+x.folder)}),btn('Remove',()=>discard(x)))
   if(x.previous!=null)links.append(btn('Swap previous text',()=>{[x.text,x.previous]=[x.previous,x.text];saveAll()}))
   c.append(links);list.append(c)
  }
 },[q,folder])
}
function flashcards(){
 const {items,add,saveAll,discard}=collection('reviewCards')
 const decks=distinct(items.map(x=>x.deck))
 function edit(x){
  subview(x?'Edit card':'Create flashcards',()=>{
   const name=input('Deck',x?.deck||decks.at(-1)||'General')
   const front=area('Question',x?.front),back=area('Answer',x?.back)
   actions(primary('Save card',()=>{
    if(!front.value.trim()||!back.value.trim())return msg('Enter a question and an answer.')
    const data={deck:name.value.trim()||'General',front:front.value.trim(),back:back.value.trim()}
    if(x){Object.assign(x,data);saveAll()}else add({...data,due:day(),interval:0})
   }))
   if(!x){
    sectionTitle('Bulk add');const rows=area('One question | answer per line')
    actions(btn('Import pairs',()=>{
     const pairs=splitLines(rows.value).map(s=>s.split('|').map(t=>t.trim()))
     if(!pairs.length||pairs.some(p=>p.length!==2||p.some(v=>!v)))return msg('Use one | per line with text on both sides.')
     for(const [front,back] of pairs)items.push({id:id(),deck:name.value.trim()||'General',front,back,due:day(),interval:0})
     saveAll()
    }))
   }
  })
 }
 actions(primary('New cards',()=>edit()))
 const deck=select('Study deck',['All decks',...decks]),mode=select('Study mode',['Due today','All cards','Difficult cards','Starred cards']),reverse=field('Reverse questions','checkbox',false),random=field('Shuffle cards','checkbox',true)
 function cards(){return items.filter(x=>(!deck.selectedIndex||deck.value===x.deck)&&[x.due<=day(),true,x.missed,x.star][mode.selectedIndex])}
 function study(){
  const set=cards();if(!set.length)return msg('No cards match this study mode.')
  if(random.checked)for(let i=set.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[set[i],set[j]]=[set[j],set[i]]}
  let index=0,right=0
  function next(){
   const x=set[index]
   if(!x)return subview('Review complete',()=>{attach(summary(right+' of '+index+' recalled',Math.round(100*right/index)+'% recall'));actions(btn('Return to decks',refreshTool))})
   subview('Card '+(index+1)+' / '+set.length,()=>{
    const answer=reverse.checked?x.front:x.back
    attach(group(el('div',reverse.checked?x.back:x.front,'noteBody')))
    const attempt=area('Optional · type what you remember')
    const reveal=primary('Reveal answer',()=>{
     reveal.remove()
     if(attempt.value.trim())attach(copyJ(attempt.value.trim().toLowerCase()===answer.trim().toLowerCase()?'Exact match':'Compare your answer below.'))
     attach(group(el('div',answer,'noteBody')))
     const grade=(missed,interval)=>{x.missed=missed;x.interval=interval;x.due=day()+interval;x.reviews=(x.reviews||0)+1;if(!missed)right++;index++;if(saveAll(false))next()}
     const normal=Math.max(1,x.interval*2),easy=Math.max(4,x.interval*3)
     actions(btn('Again today',()=>grade(true,0)),btn('Good · '+normal+'d',()=>grade(false,Math.min(365,normal))),btn('Easy · '+easy+'d',()=>grade(false,Math.min(365,easy))))
    });actions(reveal)
   })
  }
  next()
 }
 actions(primary('Study',study))
 live(list=>{
  const set=cards();list.append(summary(set.length+' cards selected',items.filter(x=>x.due<=day()).length+' due across all decks'))
  for(const x of set)list.append(group(summary(x.front.slice(0,150),x.deck+' · due '+dayDate(x.due)+' · '+(x.reviews||0)+' reviews'),actionsFor(btn(x.star?'Unstar':'Star',()=>{x.star=!x.star;saveAll()}),btn('Edit',()=>edit(x)),btn('Remove',()=>discard(x)))))
 },[deck,mode])
}
function countRuns(days,now){
 const unique=[...new Set(days)].sort((a,b)=>a-b)
 let current=0,best=0,last
 for(const d of unique){current=last===d-1?current+1:1;best=Math.max(best,current);last=d}
 return {current:last>=now-1?current:0,best}
}
function habits(){
 const {items,add,saveAll,discard}=collection('workHabits')
 const title=input('New habit'),target=num('Days per week',5,1,7)
 actions(primary('Add habit',()=>{if(!title.value.trim())return msg('Name a habit.');if(valid(target))add({title:title.value.trim(),target:+target.value,days:[]})}),btn('Export check-ins',()=>file('Habits',items.map(x=>x.title+' · '+x.days.map(dateKey).join(', ')))))
 const offset=num('Weeks back',0,0,52),filter=select('View',['Current','Archived'])
 live(list=>{
  const today=day(),first=today-(new Date().getDay()+6)%7-7*Number(offset.value||0)
  list.append(copyJ(dayDate(first)+' – '+dayDate(first+6)))
  for(const x of items.filter(x=>!!x.archive===!!filter.selectedIndex)){
   const runs=countRuns(x.days,today),hits=x.days.filter(d=>d>=first&&d<first+7).length
   const c=group(summary(x.title,hits+' / '+x.target+' this week · streak '+runs.current+' · best '+runs.best),meter(hits*100/x.target))
   const week=el('div','','workWeek')
   for(let i=0;i<7;i++){
    const d=first+i,done=x.days.includes(d)
    const b=btn(['M','T','W','T','F','S','S'][i],()=>{if(done)x.days=x.days.filter(n=>n!==d);else x.days.push(d);if(saveAll(false))offset.dispatchEvent(new Event('input'))})
    b.disabled=d>today;b.title=dayDate(d);b.setAttribute('aria-pressed',done);week.append(b)
   }
   c.append(week,copyJ(x.days.filter(d=>d>today-30).length+' check-ins in the last 30 days'),actionsFor(btn('Edit goal',()=>subview('Habit goal',()=>{
    const name=input('Name',x.title),goal=num('Days per week',x.target,1,7)
    actions(primary('Save',()=>{if(valid(goal)){x.title=name.value.trim()||x.title;x.target=+goal.value;saveAll()}}))
   })),btn(x.archive?'Restore':'Archive',()=>{x.archive=!x.archive;saveAll()}),btn('Remove',()=>discard(x))))
   list.append(c)
  }
 },[offset,filter])
}
function goals(){
 const {items,add,saveAll,discard}=collection('workGoals')
 function edit(x){
  subview('Study target',()=>{
   const title=input('Name',x?.title),tag=input('Exact activity · blank for all',x?.tag)
   const unit=select('Measure',['Minutes','Sessions','Active days','Completed timers','Rated 4 or higher'],x?.unit||'Minutes')
   const amount=num('Target',x?.amount||300,1,100000),start=date('Start',x?.start||localDate()),end=date('Finish',x?.end||dateKey(day()+6))
   actions(primary('Save target',()=>{
    if(!title.value.trim()||!valid(amount)||!start.value||!end.value||start.value>end.value)return msg('Choose a name and valid date range.')
    const data={title:title.value.trim(),tag:tag.value.trim(),unit:unit.value,amount:+amount.value,start:start.value,end:end.value}
    if(x){Object.assign(x,data);saveAll()}else add(data)
   }))
  })
 }
 actions(primary('New target',()=>edit()))
 const filter=select('Status',['All','In progress','Reached','Expired'])
 live(list=>{
  for(const x of items){
   const start=fromDate(x.start),end=fromDate(x.end),today=day()
   const a=historyList.filter(v=>dayNum(v)>=start&&dayNum(v)<=end&&(!x.tag||v.tag.toLowerCase()===x.tag.toLowerCase()))
   const days=new Map()
   for(const v of a)days.set(dayNum(v),(days.get(dayNum(v))||0)+v.seconds)
   const amount={'Minutes':Math.floor(sum(a)/60),'Sessions':a.length,'Active days':[...days.values()].filter(s=>s>=600).length,'Completed timers':a.filter(t=>t.planned&&t.seconds>=t.planned).length,'Rated 4 or higher':a.filter(t=>t.rating>=4).length}[x.unit]
   const remaining=Math.max(0,x.amount-amount),status=!remaining?'Reached':end<today?'Expired':'In progress'
   if(filter.selectedIndex&&filter.value!==status)continue
   const daysLeft=Math.max(1,end-Math.max(start,today)+1),pace=Math.ceil(remaining/daysLeft)
   const c=group(summary(x.title+' · '+status,x.start+' → '+x.end+' · '+(x.tag||'All activities')),meter(100*amount/x.amount),copyJ(amount+' / '+x.amount+' '+x.unit.toLowerCase()))
   if(status==='In progress'){
    const elapsedDays=Math.min(end-start+1,Math.max(0,today-start+1))
    const projected=elapsedDays?Math.round(amount*(end-start+1)/elapsedDays):0
    c.append(copyJ(pace+' per day needed · '+remaining+' remaining'+(elapsedDays?' · projected total '+projected:'')))
    if(x.unit==='Minutes')c.append(btn('Queue daily share',()=>enqueue(x.tag||x.title,Math.min(1439,pace))))
   }
   c.append(actionsFor(btn('Edit',()=>edit(x)),btn('Repeat next period',()=>add({...x,id:id(),start:dateKey(end+1),end:dateKey(end+end-start+1)})),btn('Remove',()=>discard(x))))
   list.append(c)
  }
 },[filter])
}
function exams(){
 const past=collection('workScores')
 const active=readState('workExam',null)
 if(!active){
  const title=input('Paper name'),mins=num('Exam minutes',60,1,720),count=num('Questions',30,1,500),reserve=num('Reserve for review',5,0,719)
  const plus=num('Marks per correct',4,0,100),minus=num('Penalty per wrong',1,0,100)
  plus.step=minus.step='.01'
  const pace=copyJ('');attach(pace)
  function update(){pace.textContent=+mins.value>+reserve.value&&+count.value>0?fmt((mins.value-reserve.value)*60/count.value)+' per question':'Reserve less than the exam duration.'}
  for(const x of [mins,count,reserve])x.oninput=update
  update()
  actions(primary('Start practice exam',()=>{
   if(session)return msg('Finish the running session first.')
   if(!valid(mins,count,reserve,plus,minus)||+reserve.value>=+mins.value)return msg('Check the duration and review reserve.')
   const name=title.value.trim()||'Practice exam'
   if(!startNamed(name,+mins.value))return
   db.workExam=JSON.stringify({began:session.began,title:name,mins:+mins.value,reserve:+reserve.value,count:+count.value,plus:+plus.value,minus:+minus.value,answers:{},flags:[]})
   openTools('Exams')
  }))
 }else{
  const a=active,isLive=()=>session?.began===a.began
  const saveExam=()=>db.workExam=JSON.stringify(a)
  const status=summary(a.title),pace=copyJ(''),clock=el('strong','','examClock')
  attach(group(status,clock,pace))
  function tickExam(){
   const s=isLive()?elapsed():historyList.find(x=>x.started===a.began)?.seconds||0
   const limit=(a.mins-a.reserve)*60,answered=Object.keys(a.answers).length
   clock.textContent=isLive()?fmt(Math.ceil(left()))+(session.paused?' · paused':' left'):'Session ended'
   pace.textContent=answered+' of '+a.count+' marked · '+(s>=limit?'Review period':'Aim for question '+Math.min(a.count,1+Math.floor(s*a.count/limit)))+' · '+a.flags.length+' flagged'
  }
  tickExam();const timer=setInterval(()=>{if(!clock.isConnected||!studio.open)clearInterval(timer);else tickExam()},500)
  const mode=select('Show questions',['All questions','Unanswered','Flagged','Wrong answers'])
  const output=el('div');attach(output)
  function draw(){
   output.replaceChildren()
   for(let i=1;i<=a.count;i++){
    const v=a.answers[i],flag=a.flags.includes(i)
    if(![true,!v,flag,v==='Wrong'][mode.selectedIndex])continue
    const r=actionsFor(el('b',String(i)))
    for(const label of ['Correct','Wrong','Skip']){
     const b=btn(label,()=>{if(v===label)delete a.answers[i];else a.answers[i]=label;saveExam();draw()})
     b.setAttribute('aria-pressed',v===label);r.append(b)
    }
    const f=btn(flag?'★':'☆',()=>{if(flag)a.flags=a.flags.filter(n=>n!==i);else a.flags.push(i);saveExam();draw()})
    f.title='Flag question '+i;r.append(f);output.append(r)
   }
   tickExam()
  }
  mode.oninput=draw;draw()
  const review=btn('Review score',()=>{
   subview('Review score',()=>{
    const answers=Object.values(a.answers),good=answers.filter(v=>v==='Correct').length,bad=answers.filter(v=>v==='Wrong').length
    const score=+(good*a.plus-bad*a.minus).toFixed(2),maximum=+(a.count*a.plus).toFixed(2)
    attach(group(summary(a.title+' · '+score+' / '+maximum,good+' correct · '+bad+' wrong · '+(a.count-good-bad)+' skipped'),copyJ(Math.round(good*100/Math.max(1,good+bad))+'% accuracy on attempted questions')))
    const wrong=Object.keys(a.answers).filter(k=>a.answers[k]==='Wrong')
    if(wrong.length)actions(btn('Queue mistakes for review',()=>{for(const i of wrong)addTask(a.title+' · Q'+i,5);msg('Queued '+wrong.length+' questions.')}))
    actions(primary('Save score and finish',()=>{
     if(!past.add({title:a.title,score,maximum,good,bad,when:localDate(),wrong,flags:a.flags},false))return
     delete db.workExam
     if(isLive()){studio.close();finish()}else refreshTool()
    }))
   })
  })
  output.before(review)
 }
 if(past.items.length)sectionTitle('Score history')
 for(const x of [...past.items].reverse())attach(group(summary(x.title+' · '+x.score+' / '+x.maximum,x.when+' · wrong questions '+(x.wrong.join(', ')||'none')+' · flagged '+(x.flags.join(', ')||'none')),actionsFor(btn('Remove',()=>past.discard(x)))))
}
function parseStages(raw){
 return splitLines(raw).map(line=>{
  const [label,dur,...extra]=line.split('|').map(x=>x.trim())
  if(!label||!dur||extra.length||!/^\d{1,4}(:[0-5]\d)?$/.test(dur))throw Error('Use one name | minutes:seconds per line.')
  const [m,s]=dur.split(':').map(Number),seconds=m*60+(s||0)
  if(!seconds||seconds>86399)throw Error('Stages must be between 1 second and 23:59:59.')
  return {name:label.replace(/^~/,'').trim().slice(0,80)||'Break',seconds,rest:label.startsWith('~')}
 })
}
function enterStage(s,i,at,paused){
 const stage=s.intervalPlan[i]
 Object.assign(s,{index:i,tag:stage.name,rest:stage.rest,saved:0,duration:stage.seconds,start:at,began:at,paused})
 for(const key of ['laps','note','pauses','interruptions'])delete s[key]
}
window.advanceIntervals=function(){
 chime()
 while(session?.intervalPlan&&left()<=0){
  const end=session.start+(session.duration-session.saved)*1000
  if(session.index===session.intervalPlan.length-1)return finish(end)
  record(end)
  enterStage(session,session.index+1,end,session.waitNext)
 }
 save();controls();notify((session.paused?'Ready · ':'Next · ')+session.tag)
 if(studio.open&&page.dataset.tool==='Intervals')refreshTool()
}
function intervals(){
 const library=collection('workIntervals')
 if(session?.intervalPlan){
  const s=session
  attach(summary(s.tag,'Stage '+(s.index+1)+' of '+s.intervalPlan.length))
  for(const [i,x] of s.intervalPlan.entries())attach(copyJ((i===s.index?'▶ ':i<s.index?'✓ ':'')+x.name+' · '+fmt(x.seconds)+(x.rest?' break':'')))
  const wait=field('Wait between stages','checkbox',s.waitNext)
  wait.onchange=()=>{if(s===session){s.waitNext=wait.checked;save()}}
  actions(btn('End this stage',()=>{
   if(s!==session)return refreshTool()
   if(s.index===s.intervalPlan.length-1){studio.close();finish();return}
   record();enterStage(s,s.index+1,Date.now(),s.waitNext);save();controls();refreshTool()
  }))
  return
 }
 const title=input('Routine name','Study cycle'),text=area('Stage | minutes:seconds','Read | 15:00\n~Stretch | 02:00\nRecall | 08:00')
 attach(copyJ('Prefix a break with ~. Break time is excluded from focus history.'))
 const repeat=num('Cycles',1,1,20),reverse=field('Reverse alternate cycles','checkbox',false),wait=field('Wait for resume between stages','checkbox',false),omit=field('Skip closing breaks','checkbox',true)
 const report=copyJ('');attach(report)
 function create(){
  const stages=parseStages(text.value)
  if(!stages.some(x=>!x.rest)||stages.length*Number(repeat.value)>200||!repeat.checkValidity())throw Error('Include focus time and use at most 200 stages in total.')
  const all=Array.from({length:+repeat.value},(_,i)=>i%2&&reverse.checked?[...stages].reverse():stages).flat()
  while(omit.checked&&all.at(-1)?.rest)all.pop()
  return all
 }
 function preview(){
  try{
   const a=create(),total=sum(a),work=sum(a.filter(x=>!x.rest))
   report.textContent=a.length+' stages · '+fmt(work)+' focus · '+fmt(total-work)+' break · earliest finish '+clockLabel(Date.now()+total*1000)
   return a
  }catch(e){report.textContent=e.message}
 }
 for(const x of [text,repeat,reverse,wait,omit])x.oninput=preview
 preview()
 actions(primary('Start intervals',()=>{
  const all=preview()
  if(!all)return
  if(session)return msg('Finish your current session first.')
  if(!startNamed(all[0].name,all[0].seconds/60))return
  session.intervalPlan=all;session.waitNext=wait.checked;enterStage(session,0,session.start,false);save();controls()
 }),btn('Save routine',()=>{if(preview())library.add({title:title.value||'Routine',text:text.value,cycles:+repeat.value,reverse:reverse.checked,wait:wait.checked,omit:omit.checked})}),btn('Use pending queue',()=>{
  if(!tasks.length)return msg('Your queue is empty.')
  text.value=tasks.map(x=>x.name.replaceAll('|','/')+' | '+x.minutes).join('\n');preview()
 }))
 for(const x of library.items)attach(group(summary(x.title,x.cycles+' cycles'),actionsFor(btn('Load',()=>{title.value=x.title;text.value=x.text;repeat.value=x.cycles;reverse.checked=x.reverse;wait.checked=x.wait;omit.checked=x.omit;preview();page.scrollTop=0}),btn('Remove',()=>library.discard(x)))))
}
function occurrences(blocks,start,end){
 const rows=[]
 for(const b of blocks){
  let t=new Date(b.at)
  while(+t<end){
   if(+t+b.mins*60000>start)rows.push({b,at:+t,end:+t+b.mins*60000})
   if(!['Daily','Weekly','Weekdays'].includes(b.repeat))break
   do{t.setDate(t.getDate()+(b.repeat==='Weekly'?7:1))}while(b.repeat==='Weekdays'&&[0,6].includes(t.getDay()))
  }
 }
 return rows.sort((a,b)=>a.at-b.at)
}
function windowsBetween(rows,start,end){
 let at=start;const slots=[]
 for(const x of rows){
  if(x.at>=end)break
  if(x.at>at)slots.push([at,x.at])
  at=Math.max(at,x.end)
 }
 if(at<end)slots.push([at,end])
 return slots
}
function calendarFile(rows){
 const stamp=n=>new Date(n).toISOString().replaceAll(/[-:]/g,'').slice(0,15)+'Z'
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Offline Focus Clock//Agenda//EN']
 for(const {b,at,end} of rows){
  const subject=b.tag.replaceAll('\\','\\\\').replaceAll(/[,;]/g,s=>'\\'+s).replaceAll(/[\r\n]/g,' ')
  lines.push('BEGIN:VEVENT','UID:'+id()+'@focus.local','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(at),'DTEND:'+stamp(end),'SUMMARY:'+subject,'END:VEVENT')
 }
 lines.push('END:VCALENDAR','')
 exportFile('Focus-agenda.ics',lines.join('\r\n'),'text/calendar')
}
function agenda(){
 const blocks=readList('blocks')
 actions(primary('Schedule block',()=>openSettings('Plan')))
 const first=date('From',localDate()),range=select('View',['Day','Week','Month'],'Week'),start=field('Available from','time','09:00'),end=field('Until','time','18:00'),minimum=num('Minimum gap in minutes',25,1,720)
 const result=el('div');attach(result)
 function render(){
  result.replaceChildren()
  if(!first.value||!start.value||!end.value||!minimum.checkValidity()||start.value>=end.value){result.append(copyJ('Choose a valid date and a same-day time range.'));return}
  const since=fromDate(first.value),n=[1,7,30][range.selectedIndex]
  const boundary=(d,time)=>+new Date(dateKey(d)+'T'+time)
  const all=occurrences(blocks,boundary(since,'00:00'),boundary(since+n,'00:00'))
  const conflicts=all.filter((x,i)=>all.some((other,j)=>j!==i&&other.at<x.end&&other.end>x.at))
  result.append(summary(all.length+' blocks · '+all.reduce((s,x)=>s+x.b.mins,0)+' min',conflicts.length+' blocks overlap another event.'))
  if(all.length)result.append(btn('Export this view to calendar',()=>calendarFile(all)))
  function update(b,at,duplicate){
   const a=readList('blocks'),pos=a.findIndex(x=>x.at===b.at&&x.tag===b.tag&&x.mins===b.mins)
   if(pos<0||at<=Date.now())return msg('This block has passed. Reopen Agenda for the current schedule.')
   const data={...a[pos],at,warned:false}
   if(duplicate)a.push({...data,repeat:'Once'})
   else a[pos]=data
   writeList('blocks',a);refreshTool()
  }
  for(let d=since;d<since+n;d++){
   const lo=boundary(d,'00:00'),hi=boundary(d+1,'00:00')
   const relevant=all.filter(x=>x.end>lo&&x.at<hi)
   const gaps=windowsBetween(relevant,Math.max(Date.now(),boundary(d,start.value)),boundary(d,end.value)).filter(([a,b])=>b-a>=+minimum.value*60000)
   const card=group(summary(dayDate(d),relevant.length+' booked · '+gaps.length+' available gaps'))
   for(const item of relevant){
    const {b,at,end:finish}=item
    card.append(copyJ((conflicts.includes(item)?'Overlap · ':'')+clockLabel(at)+' – '+clockLabel(finish)+' · '+b.tag+' · '+b.repeat))
    const next=new Date(at);next.setDate(next.getDate()+1)
    const ops=actionsFor(btn('Copy to next day',()=>update(b,+next,true)),btn('Copy to queue',()=>enqueue(b.tag,b.mins)))
    if(b.repeat==='Once')ops.append(btn('Move 15m later',()=>update(b,at+900000,false)))
    card.append(ops)
   }
   for(const [a,b] of gaps){
    const at=Math.ceil(Math.max(a,Date.now()+60000)/60000)*60000
    if(at+minimum.value*60000>b)continue
    card.append(actionsFor(el('span',clockLabel(at)+' – '+clockLabel(b)),btn('Book '+minimum.value+'m',()=>{
     const latest=readList('blocks')
     if(at<=Date.now()||occurrences(latest,at,at+minimum.value*60000).length)return msg('That time is no longer available.')
     latest.push({at,tag:'Focus',mins:+minimum.value,repeat:'Once',remind:true});writeList('blocks',latest);refreshTool()
    })))
   }
   result.append(card)
  }
 }
 for(const x of [first,range,start,end,minimum])x.oninput=render
 render()
}
const zoneFormats=Object.create(null)
function timeAt(t,zone){
 const f=zoneFormats[zone]??=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',weekday:'short'})
 const p=Object.fromEntries(f.formatToParts(t).map(x=>[x.type,x.value]))
 return {label:p.hour+':'+p.minute,date:p.weekday+' '+p.day+'/'+p.month,minutes:+p.hour*60+Number(p.minute),weekend:['Sat','Sun'].includes(p.weekday),day:Date.UTC(+p.year,p.month-1,+p.day)/86400000}
}
function world(){
 const {items,add,discard}=collection('worldBoard')
 const local=Intl.DateTimeFormat().resolvedOptions().timeZone
 const list=['UTC',...Intl.supportedValuesOf('timeZone')]
 const city=select('City or zone',list,'UTC')
 actions(primary('Pin city',()=>{
  if(items.some(x=>x.zone===city.value)||city.value===local)return msg('Already displayed.')
  if(items.length>=8)return msg('You can compare eight other cities.')
  add({zone:city.value})
 }))
 const when=field('Your local date and time','datetime-local',localDate()+'T'+new Date().toTimeString().slice(0,5))
 const from=num('Workday begins · hour',9,0,23),to=num('Workday ends · hour',18,1,24),duration=num('Meeting minutes',30,1,240),weekdays=field('Exclude weekends','checkbox',true)
 const result=el('div')
 function move(by){const d=new Date(+new Date(when.value)+by*60000);if(!Number.isFinite(+d))return;when.value=localDate(d)+'T'+d.toTimeString().slice(0,5);render()}
 actions(btn('−1 hour',()=>move(-60)),btn('Now',()=>{const d=new Date();when.value=localDate(d)+'T'+d.toTimeString().slice(0,5);render()}),btn('+1 hour',()=>move(60)))
 attach(result)
 function render(){
  result.replaceChildren()
  if(!when.value||![from,to,duration].every(x=>x.checkValidity())||+from.value>=+to.value)return result.append(copyJ('Choose a time and valid daytime working hours.'))
  const at=+new Date(when.value),zones=[{zone:local},...items],origin=timeAt(at,local),lines=[]
  function fits(t,z){const p=timeAt(t,z);return (!weekdays.checked||!p.weekend)&&p.minutes>=from.value*60&&p.minutes+Number(duration.value)<=to.value*60}
  for(const x of zones){
   const p=timeAt(at,x.zone),delta=(p.day-origin.day)*1440+p.minutes-origin.minutes
   const c=group(summary(p.label+' · '+x.zone,p.date+' · '+(delta>=0?'+':'')+delta+' min · '+(fits(at,x.zone)?'Within hours':'Outside hours')))
   lines.push(x.zone+' · '+p.date+' '+p.label)
   if(x.id)c.append(actionsFor(btn('Show on clock',()=>{db.zone=x.zone;extraLabel();msg('Clock updated.')}),btn('Unpin',()=>discard(x))))
   result.append(c)
  }
  result.append(actionsFor(btn('Save comparison',()=>file('Time comparison',lines)),btn('Find shared time',()=>{
   let t=Math.ceil(at/1800000)*1800000
   for(let i=0;i<336;i++,t+=1800000){
    if(zones.every(x=>fits(t,x.zone))){const d=new Date(t);when.value=localDate(d)+'T'+d.toTimeString().slice(0,5);render();msg('First shared half-hour start · '+d.toLocaleString());return}
   }
   msg('No shared start in the following seven days.')
  })))
 }
 for(const x of [when,from,to,duration,weekdays])x.onchange=render
 render()
}
function patterns(){
 const period=select('Window',['7 days','30 days','90 days','365 days'],'30 days'),tag=select('Activity',['All activities',...distinct(historyList.map(x=>x.tag))])
 const pane=el('div');attach(pane)
 function draw(){
  pane.replaceChildren()
  const n=parseInt(period.value),start=day()-n+1,days=Array(n).fill(0)
  const matches=historyList.filter(x=>dayNum(x)>=start&&dayNum(x)<=day()&&(!tag.selectedIndex||x.tag===tag.value))
  for(const x of matches)days[dayNum(x)-start]+=x.seconds
  const totals=sum(matches),hours=totals/3600
  if(!matches.length){pane.append(copyJ('Save a focus session in this period to see personal patterns.'));return}
  const active=days.filter(s=>s>0),sorted=matches.map(x=>x.seconds).sort((a,b)=>a-b)
  const timed=matches.filter(x=>x.started&&x.ended).sort((a,b)=>a.started-b.started)
  const breaks=timed.slice(1).map((x,i)=>dayNum(x)===dayNum(timed[i])?(x.started-timed[i].ended)/1000:-1).filter(x=>x>=0)
  const planned=matches.filter(x=>x.planned)
  const byDay=days.map((s,i)=>({s,d:new Date((start+i)*86400000).getUTCDay()}))
  const average=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0
  const weekday=byDay.filter(x=>x.d>0&&x.d<6),weekend=byDay.filter(x=>!weekday.includes(x))
  const metrics=[
   ['Days with any focus',active.length+' / '+n],['Average on focus days',fmt(average(active))],
   ['Weekday vs weekend average',fmt(average(weekday.map(x=>x.s)))+' / '+fmt(average(weekend.map(x=>x.s)))],
   ['90th percentile session',fmt(sorted[Math.ceil(.9*sorted.length)-1])],
   ['Time in sessions of 45+ minutes',Math.round(100*sum(matches.filter(x=>x.seconds>=2700))/totals)+'%'],
   ['Interruptions per focused hour',(matches.reduce((s,x)=>s+(x.interruptions||0),0)/hours).toFixed(2)],
   ['Sessions without pauses',matches.filter(x=>!x.pauses).length+' / '+matches.length],
   ['Average gap within a day',breaks.length?fmt(average(breaks)):'Need two sessions on one day'],
   ['Unused planned time',fmt(planned.reduce((s,x)=>s+Math.max(0,x.planned-x.seconds),0))],
   ['Time over goal',fmt(planned.reduce((s,x)=>s+Math.max(0,x.seconds-x.planned),0))],
   ['Average first start',timed.length?new Date(Math.round(average(timed.filter((x,i)=>!i||dayNum(x)!==dayNum(timed[i-1])).map(x=>{const d=new Date(x.started);return d.getHours()*3600+d.getMinutes()*60})))*1000).toISOString().slice(11,16):'No timed sessions']
  ]
  const previous=days.map((x,i)=>days.slice(Math.max(i-6,0),i+1).reduce((s,v)=>s+v,0))
  const best=Math.max(...previous),last=previous.lastIndexOf(best)
  metrics.push(['Best seven-day total',fmt(best)+' · ending '+dayDate(start+last)])
  for(const [label,value] of metrics)pane.append(row(el('span',label,'expand'),el('strong',value)))
  pane.append(btn('Export patterns',()=>file('Patterns',[period.value+' · '+tag.value,...metrics.map(pair=>pair.join(' · '))])))
 }
 period.oninput=draw;tag.oninput=draw;draw()
}
// Today is a view over existing local collections. It never copies session history.
function dailyPick(board,log,pins,today,budget,skip){
 const spent=new Map()
 for(const x of log)if(x.boardId)spent.set(x.boardId,(spent.get(x.boardId)||0)+x.seconds)
 const priority={High:0,Normal:1,Low:2}
 const choices=board.filter(x=>x.status!=='Done'&&x.defer!==today).map(task=>{
  const due=task.due?fromDate(task.due):Infinity
  const used=spent.get(task.id)||0
  const remaining=Math.max(0,task.mins*60-used)
  const rank=pins.includes(task.id)?pins.indexOf(task.id):due<today?3:due===today?4:task.status==='Doing'?5:6
  const minutes=Math.min(budget,remaining?Math.ceil(remaining/60):5)
  const reason=['First priority','Second priority','Third priority','Overdue','Due today','In progress','Next on your board'][rank]
  return {task,minutes,used,remaining,reason,rank,due}
 })
 choices.sort((a,b)=>a.rank-b.rank||priority[a.task.priority]-priority[b.task.priority]||Number(a.remaining>budget*60)-Number(b.remaining>budget*60)||a.due-b.due||a.remaining-b.remaining)
 return choices.length?choices[skip%choices.length]:null
}
function todayPage(){
 const today=day(),key=dateKey(today),now=Date.now()
 const state=readState('dailyDesk',{}),record=state[key]??={pins:[],minutes:25}
 const persist=()=>{db.dailyDesk=JSON.stringify(state)}
 const list=readList('workBoard'),open=list.filter(x=>x.status!=='Done')
 const byId=k=>list.find(x=>x.id===k)
 record.pins=record.pins.filter(k=>byId(k))
 const daily=historyList.filter(x=>dayNum(x)===today),seconds=sum(daily),goal=(Number(db.goal)||120)*60
 const tomorrow=new Date();tomorrow.setHours(24,0,0,0)
 const blocks=occurrences(readList('blocks'),now,+tomorrow)
 const next=blocks.find(x=>x.at>now)
 const free=()=>next?Math.max(0,Math.floor((next.at-Date.now())/60000)):Infinity
 const hero=el('div','','todayHero')
 const clock=el('strong',fmt(seconds)),caption=el('span','Saved focus · '+Math.floor(goal/60)+' min goal')
 const progress=meter(100*seconds/goal)
 const ring=el('div',Math.floor(100*seconds/goal)+'%','todayRing')
 ring.style.setProperty('--amount',Math.min(100,100*seconds/goal)+'%')
 const heroLeft=el('div')
 heroLeft.append(el('small',new Date().toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})),clock,caption,progress)
 hero.append(heroLeft,ring);attach(hero)
 const streakGap=Math.ceil(Math.max(0,600-seconds)/60)
 const streakLabel=streakGap?streakGap+' min to an active day':'Active day earned'
 const lastWeek=historyList.filter(x=>dayNum(x)>=today-7&&dayNum(x)<today)
 const diff=Math.round((seconds-sum(lastWeek)/7)/60)
 attach(copyJ(streakLabel+'  ·  '+(diff>0?'+':'')+diff+' min vs your last 7 days’ daily average'))
 const intention=input('Today’s intention',record.intent||'')
 intention.placeholder='One thing that matters'
 intention.oninput=()=>{record.intent=intention.value;persist()}
 function startFocus(label,min,task){
  if(!min||day()!==today)return refreshTool()
  if(!startNamed(label,min))return
  if(task){
   session.boardId=task.id
   const current=readList('workBoard'),t=current.find(x=>x.id===task.id)
   if(t){t.status='Doing';writeList('workBoard',current)}
  }
  session.intention=record.intent||'';save()
 }
 if(session){
  const live=summary(session.tag,session.paused?'Paused':'Session running')
  const wrap=group(live,actionsFor(btn('Session tools',()=>go('Session')),btn('Return to clock',()=>studio.close())))
  attach(wrap)
 }else if(streakGap){
  actions(btn('Focus for '+streakGap+' min',()=>startFocus(record.intent||'Daily focus',streakGap)))
 }
 sectionTitle('Top three')
 function savePins(){persist();refreshTool()}
 const old=state[dateKey(today-1)]
 const carry=(old?.pins||[]).filter(k=>byId(k)&&byId(k).status!=='Done'&&!record.pins.includes(k))
 if(carry.length&&record.pins.length<3)actions(btn('Carry over unfinished priorities',()=>{record.pins.push(...carry.slice(0,3-record.pins.length));savePins()}))
 record.pins.forEach((k,i)=>{
  const t=byId(k),done=t.status==='Done'
  const check=btn(done?'✓':String(i+1),()=>{t.status=done?'Backlog':'Done';writeList('workBoard',list);refreshTool()})
  check.setAttribute('aria-label',(done?'Reopen ':'Complete ')+t.title)
  check.setAttribute('aria-pressed',done)
  const line=actionsFor(check,el('span',t.title,'expand'))
  if(i)line.append(btn('↑',()=>{record.pins.splice(i,1);record.pins.splice(i-1,0,k);savePins()}))
  line.append(btn('Unpin',()=>{record.pins.splice(i,1);savePins()}))
  attach(line)
 })
 if(record.pins.length<3){
  const available=open.filter(t=>!record.pins.includes(t.id))
  if(available.length){
   const pick=field('From your board','select',available[0].id,available.map(x=>[x.id,x.title]))
   actions(btn('Pin task',()=>{const x=byId(pick.value);delete x.defer;writeList('workBoard',list);record.pins.push(x.id);savePins()}))
  }
  const quick=el('input');quick.placeholder='Add a priority';quick.maxLength=80
  const form=el('form','','entry'),minutes=el('input')
  minutes.type='number';minutes.min=1;minutes.max=720;minutes.value=25;minutes.required=true;minutes.setAttribute('aria-label','Task minutes')
  quick.required=true
  form.append(quick,minutes,el('button','Add','primary'))
  form.onsubmit=e=>{e.preventDefault();if(!quick.value.trim())return
   const t={id:id(),title:quick.value.trim(),mins:+minutes.value,priority:'High',status:'Backlog',project:'',due:key,checks:[]}
   list.push(t);writeList('workBoard',list);record.pins.push(t.id);savePins()
  }
  attach(form)
 }
 sectionTitle('What fits now?')
 if(next)attach(copyJ('Next · '+next.b.tag+' at '+clockLabel(next.at)+'. Suggestions stop before this block.'))
 const budget=num('Available minutes',record.minutes,1,720)
 const suggestion=el('div');attach(suggestion)
 let skip=0
 function suggest(){
  suggestion.replaceChildren()
  if(!budget.checkValidity())return
  const available=Math.min(+budget.value,free())
  if(available<1){suggestion.append(copyJ('Your next block is starting. Refresh Today to update availability.'));return}
  const pick=dailyPick(list,historyList,record.pins,today,available,skip)
  if(!pick){
   suggestion.append(copyJ('No available tasks. Add a priority or choose a board task.'))
   if(open.some(x=>x.defer===today))suggestion.append(btn('Bring back deferred tasks',()=>{for(const x of open)delete x.defer;writeList('workBoard',list);refreshTool()}))
   return
  }
  const {task,reason,minutes,used,remaining}=pick
  const c=group(summary(task.title,reason+' · '+(remaining?fmt(remaining)+' of budget left':'Budget reached · 5 min review')+' · '+fmt(used)+' logged'))
  c.append(meter(used*100/(task.mins*60)))
  const step=task.checks.find(x=>!x.done)
  if(step)c.append(copyJ('Next step · '+step.label))
  const options=actionsFor()
  if(!session)options.append(primary('Start '+minutes+' min',()=>{if(minutes>free())return suggest();startFocus(task.title,minutes,task)}))
  options.append(btn('Another',()=>{skip++;suggest()}),btn('Defer today',()=>{task.defer=today;writeList('workBoard',list);skip=0;suggest()}))
  c.append(options);suggestion.append(c)
 }
 budget.oninput=()=>{if(budget.checkValidity()){record.minutes=+budget.value;persist();skip=0}suggest()}
 suggest()
 sectionTitle('Study check-in')
 const due=readList('reviewCards').filter(x=>x.due<=today)
 const habits=readList('workHabits').filter(x=>!x.archive)
 const targets=readList('workGoals').filter(x=>x.start<=key&&x.end>=key)
 const tiles=el('div','','toolGrid')
 for(const [label,value,name] of [['Cards due',due.length,'Flashcards'],['Habits left',habits.filter(x=>!x.days.includes(today)).length,'Habits'],['Current targets',targets.length,'Targets'],['Blocks left',blocks.length,'Agenda']]){
  const b=btn(String(value),()=>go(name));b.append(el('small',label));tiles.append(b)
 }
 attach(tiles)
 if(blocks.length)for(const x of blocks.slice(0,4))attach(copyJ(clockLabel(x.at)+' – '+clockLabel(x.end)+' · '+x.b.tag))
 sectionTitle('End of day')
 const win=input('One win',record.win||''),tom=input('Start tomorrow with',record.tom||'')
 win.oninput=()=>{record.win=win.value;persist()}
 tom.oninput=()=>{record.tom=tom.value;persist()}
 const recap=()=>[dayDate(today),record.intent||'',fmt(seconds)+' focused · '+daily.length+' sessions',...record.pins.map(k=>(byId(k).status==='Done'?'[x] ':'[ ] ')+byId(k).title),...daily.map(x=>x.tag+' · '+fmt(x.seconds)), 'Win · '+(record.win||'—'),'Tomorrow · '+(record.tom||'—')]
 actions(btn('Save recap',()=>file('Focus '+key,recap())),btn('Add to journal',()=>{
  const j=readState('journal',{}),text=recap().join('\n')
  if(!j[key]?.includes(text)){j[key]=[j[key],text].filter(Boolean).join('\n\n');db.journal=JSON.stringify(j)}
  msg('Saved in today’s journal.')
 }),btn('Refresh today',refreshTool))
 if(old?.tom)intention.parentElement.after(copyJ('Yesterday’s note · '+old.tom))
}
window.onBoardFinish=boardId=>{
 if(!boardId)return
 const list=readList('workBoard'),task=list.find(t=>t.id===boardId)
 if(!task||task.status==='Done')return
 const card=group(summary(task.title,'Logged against your task · '+fmt(sum(historyList.filter(x=>x.boardId===boardId)))))
 card.append(actionsFor(btn('Mark done',()=>{task.status='Done';writeList('workBoard',list);card.replaceChildren(summary('Task completed'))}),btn('Back to Today',()=>openTools('Today'))))
 dialog.querySelector('h3').after(card)
}

window.showToday=todayPage
const additions={
 Board:['Projects, due dates, priorities and checklists',board],
 Notebooks:['Organize, search and reuse study notes',notebooks],
 Flashcards:['Decks, spaced reviews and recall practice',flashcards],
 Habits:['Weekly check-ins and independent streaks',habits],
 Targets:['Measure progress against study goals',goals],
 Exams:['Practice papers, pacing, marks and review',exams],
 Intervals:['Custom stages, breaks and repeated cycles',intervals],
 Agenda:['Calendar blocks, free time and export',agenda],
 'World time':['Compare cities and find shared hours',world],
 Patterns:['Analyze focus quality and consistency',patterns]
}
Object.assign(toolsIndex,additions)
})()

// Searchable offline reference. The two feature lists are embedded at build time.
;(()=>{
const catalog={"Display":["Adjust the idle delay or keep controls visible.","Switch the dial between Arabic, Roman, quarter-hour, minute and unnumbered styles.","Resize the dial.","Hide minute marks.","Hide the second hand.","Hide the draggable marker.","Hide the progress ring.","Turn off the quote.","Keep digital separators steady.","Increase contrast on the minute marks and hands.","Make the dial transparent.","Hide digital seconds while showing the current time.","Lock timer adjustments.","Add a weekday and date.","Show a second time zone.","Display daily goal progress on the clock.","Show timer completion as a percentage."],"Timers":["Save named timer presets.","Add a preset to the queue.","Pick an exact finish time.","Fill the remaining time on your daily goal.","End on the next quarter hour.","Schedule a delayed start. Keep the clock open and close menus before the scheduled start."],"Session":["Rename a running session with R.","Save notes with the session.","Continue into overtime automatically.","Convert a standalone countdown to a stopwatch.","Convert a stopwatch to a countdown without losing elapsed time.","Add or subtract a custom number of minutes.","Press L to mark laps and see splits.","Press I to log an interruption."],"Records":["Track pause counts in Records.","Search tasks and notes.","Filter history by date, sound and minimum duration.","Bookmark sessions.","Edit session names and add focus ratings.","Export filtered CSV or the full session history as JSON."],"Planner":["Add multiple tasks at once, one per line. End a line with / 30 to set 30 minutes.","Copy all inbox notes into the queue.","See the queue’s estimated finish time.","Sort shorter tasks first.","Shuffle pending tasks.","Reverse the order.","Duplicate a task.","Split a task in two.","Move a task to the front.","Fit pending tasks into a time budget.","Save reusable routines and append them to a future queue."],"Queue":["Edit the name or duration of a pending task."],"Inbox":["Edit a captured thought."],"Audio":["Change the completion bell pitch.","Set a separate bell volume.","Schedule an audio sleep timer.","Fade the sound out before sleep.","Mute audio while paused.","Mute ambience during Pomodoro breaks.","Save and replay custom sound mixes.","Star favorite sounds.","Choose a random favorite."],"Reminders":["Set a halfway cue.","Get a one-minute warning.","Celebrate daily goal completion.","Enter Zen automatically on start.","Get a reminder after a long pause.","Schedule water, eye and stretch prompts independently.","Create a custom repeating message.","Set a daily reminder."],"Reports":["Compare focus time against the previous period.","See task, sound and weekday charts with completion rates."],"Journal":["Write and export a dated reflection journal."],"Board":["Organize tasks into Backlog, Doing and Done.","Filter the board by project.","Assign task priorities and isolate high-priority work.","Sort tasks by due date.","Find overdue work automatically.","View only tasks due today.","Turn a task into a checklist with individual check-offs.","Total the estimated minutes for the filtered board.","Send a task to the timer queue with its time budget.","Export your board with checklist status."],"Notebooks":["Organize notes into named notebooks.","Search across note titles and bodies.","Pin important notes to the top.","Insert the current timestamp at your cursor.","Pull in the current or last session, including its notes.","Insert a study outline with prompts.","Check estimated reading time as you type.","Swap between the latest and previous saved text.","Convert a note into a flashcard with the notebook as its deck.","Export your notes as Markdown."],"Flashcards":["Build question-and-answer decks.","Import multiple pairs by pasting one question | answer per line.","Schedule reviews according to your recall rating.","Practice only cards previously marked difficult.","Collect starred cards for a separate review.","Reverse questions and answers.","Shuffle a study session.","Type an answer and compare it with the saved text.","Track how many times you reviewed each card.","See your self-rated recall percentage at the end."],"Habits":["Set a weekly frequency goal for each habit.","Record check-ins using a seven-day grid.","Backfill missed entries up to 52 weeks ago.","See progress against the selected week’s target.","Track a separate current streak for each habit.","Track your longest run for each habit.","See a rolling 30-day check-in total.","Change a target while keeping previous check-ins.","Archive and restore habits.","Export dated habit records."],"Targets":["Create targets with custom start and finish dates.","Limit a target to an exact activity.","Count saved minutes or sessions toward a target.","Set a target for days with at least ten minutes of focus.","Count only timers finished at or beyond the planned duration.","Set a quality goal for sessions rated four or five.","Calculate the pace required for each remaining day.","Project your end-of-period total from current progress.","Send today’s share of a minute target to the focus queue.","Repeat a goal in the next equal-length period."],"Exams":["Time a practice paper that you provide.","Set a question count and calculate time per question.","Reserve part of the exam for review.","Follow the suggested question number as time advances.","Self-mark questions as correct, wrong or skipped.","Flag specific questions for review.","Filter to unanswered, flagged or wrong questions.","Score with configurable positive and negative marks.","Track attempted-question accuracy and saved scores.","Turn wrong answers into individual five-minute review tasks."],"Intervals":["Compose named stages with second-level precision.","Mix different focus durations within one routine.","Prefix a stage with ~ to exclude it from focus time.","Repeat the entire sequence for up to 20 cycles.","Reverse the order on alternating cycles.","Skip trailing rest stages.","Require manual resume between stages.","Preview total focus, break time and earliest finish.","Convert the pending queue into editable stages.","End a stage early and continue to the next one."],"Agenda":["View upcoming blocks on a chosen date.","Expand repeating blocks into a seven-day schedule.","Preview a rolling 30-day schedule.","Identify overlapping bookings.","Calculate open windows inside your preferred hours.","Filter free gaps by minimum length.","Book an available gap in one click.","Copy an occurrence to the next day.","Move a one-time block 15 minutes later.","Export visible occurrences as an ICS calendar file."],"World time":["Pin up to eight additional cities.","Convert any chosen local date and time across all pinned locations.","Compare calendar dates and weekdays across the date line.","See offsets in minutes, including half-hour and quarter-hour zones.","Step through possible times an hour at a time.","Define working hours in each city’s local time.","Check whether a meeting fits entirely within those hours.","Exclude local weekends from the comparison.","Find a shared half-hour start within the next seven days.","Save the time comparison to a text file."],"Patterns":["Compare a selected activity across 7, 30, 90 or 365 days.","See average focus time on days with any saved work.","Compare weekday and weekend averages.","Find the 90th percentile session length.","Measure how much focus came from sessions of at least 45 minutes.","Calculate logged interruptions per focused hour.","Count sessions with no recorded pauses.","Measure the average time between sessions on the same day.","Compare unused planned time and overtime separately.","Find the best rolling seven-day total and its ending date."]}
const keys=[
 ['Focus sessions', [['T','Set a countdown','When no session is active'],['Space','Pause or resume','During a session, from the clock'],['R','Session controls','Notes, laps and timer adjustments'],['L','Mark a lap','During a session'],['I','Log an interruption','During a session']]],
 ['Planning and progress',[['Y','Today','Priorities and daily check-in'],['K','All tools','Search the toolbox'],['S','Focus Studio','Reopen your last Studio tab'],['N','Distraction inbox','Capture a thought'],['J','Journal','Write a daily reflection'],['P','Progress','Goal, history and session controls']]],
 ['Clock and sound',[['D','Switch clock','Analog or digital'],['F','Toggle fullscreen'],['M','Open ambient sounds'],['Z','Toggle Zen mode','Hide controls until you exit'],['Esc','Go back','Close a panel, leave Zen or cancel mode selection'],['?','Open this guide']]]
]
const how=[
 ['Clock','Clock face',null,[
 'Move the pointer or press a key to show controls. After three seconds of inactivity, they fade. Change the delay in Tools → Display.',
 'Choose analog or digital in the lower left. Digital mode adds 12-hour and 24-hour controls.',
 'Click the red dot to open a timer, or drag along the dial to set minutes. A quarter turn equals 15 minutes. During a countdown the dot shows the remaining minutes within the hour.',
 'Use the sun or moon to switch themes. The upper-right controls toggle fullscreen and create a PNG of today’s focus.',
 'Open the mini clock beside the guide for a compact view of the time and timer.',
 'Join Focus Hour to run a local timer until the next hour.'
 ]],
 ['Start Focus','Clock → Start Focus',null,[
 'Now starts a stopwatch after you choose an activity or custom tag.',
 'Timer includes presets from 15 minutes to 4 hours, a custom hours, minutes and seconds field, a session name and an end-time preview.',
 'Choose a background sound, keep the current mix or start in silence. Optionally stop sound at the end.',
 'Pomodoro alternates work and rest. Choose 25 / 5, 50 / 10 or set your own minutes and rounds.',
 'Pause, resume, extend a countdown by five minutes, skip a break or finish early. Breaks stay out of your saved focus totals.'
 ]],
 ['Today','Tools → Today',()=>openTools('Today'),[
 'Compare today’s saved time with your goal and seven-day average. See the minutes needed for an active day.',
 'Write an intention, pin three priorities and carry over unfinished tasks from yesterday.',
 'Set available minutes for a suggestion that fits before your next scheduled block. Cycle through alternatives or defer a task.',
 'Start a linked timer, track time against the task budget and mark work done after saving.',
 'Check due cards, remaining habits, targets and scheduled blocks. Save a win, leave tomorrow a note and send your recap to the journal or a text file.'
 ]],
 ['Progress','Clock → Progress or your name',progress,[
 'Edit your local name and daily focus goal. See today’s total and a seven-day chart.',
 'Repeat a saved session, delete an entry or clear history after confirming. Undo is available while the same Progress panel stays open.'
 ]],
 ['Customize','Clock → Customize',()=>$('#colors').click(),[
 'Pick one font for the app. Inter is the default.',
 'Choose a clock part, move around the color wheel, adjust brightness or enter a hex code. Light and dark themes keep separate colors.',
 'Change the ring, background, edges, dial, hands, seconds, red dot, accent, text, panels and Focus Hour indicator.',
 'Reset one color or the theme. Switch between a smooth sweep and one tick per second.'
 ]],
 ['Ambient sounds','Clock → Music note',()=>$('#music').click(),[
 'Play white, pink or brown noise, stereo beats and a steady drone. Read the suggested use below each sound.',
 'Select the same sound again to stop it. Adjust volume or choose Mix sounds to combine tracks.'
 ]],
 ['Space','Studio → Space',()=>openStudio('Space'),['Choose Classic, Aurora, Dusk or Tide. Enter Zen mode or pause for a guided one-minute breathing reset.']],
 ['Mix','Studio → Mix',()=>openStudio('Mix'),['Blend three ambient tracks, adjust each volume, load a preset and use the mix with a timer.']],
 ['Focus queue','Studio → Plan',()=>openStudio('Plan'),['Add timed tasks, reorder or remove them and start the queue. Completed tasks advance automatically. Ending early keeps the current task.',...catalog.Queue]],
 ['Inbox','Studio → Inbox',()=>openStudio('Inbox'),['Capture distracting thoughts, convert a note to a 25-minute task or mark it done.',...catalog.Inbox]],
 ['Garden','Studio → Garden',()=>openStudio('Garden'),['Grow a tree for each 25 minutes of saved focus and track achievement milestones.']],
 ['Focus insights','Studio → Insights',()=>openStudio('Insights'),['Explore the 84-day heatmap, total time, longest session, streak and peak start hours.']]
]
const settingsInfo={
 Account:['Update your local profile, set a daily goal, show an exam countdown and export sessions.'],
 Plan:['Schedule a focus block with a date, time, duration and activity. Repeat once, daily, on weekdays or weekly. Enable a five-minute reminder.'],
 Stats:['Click the streak under Start Focus for a calendar covering 1, 3, 6 or 12 months. Select a date for that day’s sessions.'],
 Insights:['Check active days, peak hour and longest session. Open detailed reports or the hourly chart.'],
 Journey:['Click the level beside Progress to see XP, streaks, freezes, five tiers, 20 levels and 20 badges. Select a medal to flip it.', 'Earn 1 XP per saved minute, a 20 XP first-minute bonus and 20 XP per active day. An active day takes ten minutes of saved focus.', 'Seven consecutive active days earn one streak freeze, up to two. Freezes cover missed days when you have enough for the whole gap.', 'Save a monthly or yearly Focus Wrapped summary.'],
 Tags:['Create and remove custom activities alongside built-in tags.'],
 Sounds:['Preview the bell, choose a chime, soft tap or silence, reduce sounds and set drag ticks, milestone chimes and early-finish cues.', 'Choose whether switching windows tracks interruptions, pauses a running timer or does nothing.'],
 Notifications:['Set scheduled reminders, a daily goal nudge and a streak reminder. Keep the app open to receive them.'],
 Appearance:['Switch dark mode, background scene and font. Jump to the color wheel or display tools.'],
 Guide:['Read the quick walkthrough for the timer, red dot and progress.'],
 About:['Check how the offline app stores your sessions and notes. The Windows app and browser preview have separate histories.']
}
for(const [name,lines] of Object.entries(settingsInfo))how.push([name==='Plan'?'Scheduled blocks':name,'Level menu → '+name,()=>openSettings(name),lines])
for(const [name,lines] of Object.entries(catalog)){
 if(name==='Queue'||name==='Inbox')continue
 how.push([name,'Tools → '+name,()=>openTools(name),lines])
}
const guide=el('dialog'),launch=btn('',()=>showGuide(),'guideLaunch')
launch.id='guideButton';launch.title='Shortcuts and features (?)';launch.setAttribute('aria-label','Guide · Shortcuts and features');launch.setAttribute('aria-haspopup','dialog')
launch.append(createIcon('M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14'),el('span','Guide'))
$('#music').before(launch)
guide.id='clockGuide';guide.setAttribute('aria-labelledby','guideTitle')
const header=el('div','','helpHeader'),bar=el('div','','helpTitle'),title=el('h2','Shortcuts & features'),close=btn('×',()=>guide.close(),'helpClose')
title.id='guideTitle';close.setAttribute('aria-label','Close guide')
bar.append(title,close)
const search=el('input'),searchBox=el('div','','helpSearch')
search.type='search';search.placeholder='Search shortcuts, tools and settings';search.setAttribute('aria-label','Search shortcuts and features')
searchBox.append(createIcon(tagPaths[9]),search)
const filters=el('div','','helpFilters'),out=el('div','','helpResults'),count=el('small','','helpCount')
count.setAttribute('role','status')
let mode='Shortcuts'
const buttons=['Shortcuts','Features'].map(text=>btn(text,()=>{mode=text;search.value='';render()}))
filters.append(...buttons,count);header.append(bar,searchBox,filters);guide.append(header,out);body.append(guide)
const normalize=text=>text.toLowerCase().replace(/[-–’]/g,' ')
function render(){
 const q=normalize(search.value.trim()),words=q.split(/\s+/)
 const match=s=>words.every(w=>normalize(s).includes(w))
 for(const b of buttons)b.setAttribute('aria-pressed',!q&&mode===b.textContent)
 out.replaceChildren();out.scrollTop=0
 let hits=0
 if(q||mode==='Shortcuts'){
  if(!q)out.append(el('p','Use these keys on the clock with menus closed.','helpHint'))
  for(const [group,rows] of keys){
   const filtered=rows.filter(([key,label,hint])=>!q||match([group,key,label,hint,key==='Esc'?'escape':''].join(' ')))
   if(!filtered.length)continue
   out.append(el('h3',group))
   for(const [key,label,hint] of filtered){
    const line=el('div','','helpKey'),name=el('span',label)
    if(hint)name.append(el('small',hint))
    line.append(el('kbd',key),name);out.append(line);hits++
   }
  }
 }
 if(q||mode==='Features'){
  if(!q)out.append(el('p','Expand a topic for instructions. Choose Open to go there.','helpHint'))
  for(const [label,location,go,lines] of how){
   const filtered=q?lines.filter(line=>match([label,location,line].join(' '))):lines
   if(!filtered.length)continue
   const d=el('details'),s=el('summary'),n=el('span',label),list=el('ul')
   n.append(el('small',location));s.append(n,el('span',String(filtered.length),'helpNumber'));d.append(s,list)
   for(const line of filtered)list.append(el('li',line))
   if(go){
    const jump=btn('Open '+label+' →',e=>{e.stopPropagation();guide.close();go()},'helpJump')
    d.append(jump)
   }
   d.open=!!q;out.append(d);hits+=filtered.length
  }
 }
 count.textContent=hits+(q?(hits===1?' result':' results'):mode==='Shortcuts'?' shortcuts':' entries')
 if(!hits)out.append(el('p','No matches. Try “timer”, “streak” or “flashcards”.','helpHint'),btn('Clear search',()=>{search.value='';render();search.focus()}))
}
search.oninput=render
function showGuide(tab='Shortcuts'){
 wakeClock();if(studio.open)studio.close();if(panel.open)panel.close()
 if(!$('#palette').hidden)$('#done').click()
 mixer.hidden=true
 mode=tab;search.value='';render();guide.showModal();search.focus({preventScroll:true})
}
guide.addEventListener('click',e=>{
 if(e.target!==guide)return
 const r=guide.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)guide.close()
})
document.addEventListener('keydown',e=>{
 if(guide.open){
  if(e.key==='Escape'){e.preventDefault();guide.close()}
  e.stopImmediatePropagation();return
 }
 if(e.key==='?'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat&&!document.querySelector('dialog[open]')&&!e.target.closest('input,select,textarea,[contenteditable]')){
  e.preventDefault();e.stopImmediatePropagation();showGuide()
 }
},true)
window.showClockGuide=showGuide
})()


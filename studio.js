const studio=$('#studio'),page=$('#studioPage'),landscape=$('#landscape')
const tasks=readState('studioTasks',[]),inbox=readState('inbox',[])
const pages={Space:spacePage,Mix:mixPage,Plan:planPage,Inbox:inboxPage,Garden:gardenPage,Insights:insightsPage,Tools:()=>toolsHome()}
let current='Plan',breathTimer
const el=(tag,text,cls)=>{
 const n=document.createElement(tag);n.textContent=text||'';if(cls)n.className=cls;return n
}
function btn(text,fn,cls){const b=el('button',text,cls);b.type='button';b.onclick=fn;return b}
function row(...children){const r=el('div','','studioRow');r.append(...children);return r}
function heading(title,caption){page.append(el('h2',title),el('p',caption))}
function openStudio(name){
 clearInterval(breathTimer)
 page.removeAttribute('data-tool');current=name;page.replaceChildren()
 for(const b of $('#studioTabs').children)b.setAttribute('aria-pressed',b.textContent===name)
 pages[name]()
 if(dialog.open)dialog.close();if(!studio.open)studio.showModal()
 page.scrollTop=0
}
for(const name of Object.keys(pages))$('#studioTabs').append(btn(name,()=>openStudio(name)))
$('#studioClose').onclick=()=>studio.close()
studio.onclose=()=>clearInterval(breathTimer)
function setZen(on){
 document.body.classList.toggle('zen',on);$('#leaveZen').hidden=!on
 if(on){studio.close();$('#mixer').hidden=true}
}
$('#leaveZen').onclick=()=>setZen(false)
document.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||e.repeat||dialog.open||studio.open||!$('#palette').hidden||!$('#mixer').hidden)return
 const k=e.key.toLowerCase()
 if(k==='escape')setZen(false)
 if(k==='z')setZen(!document.body.classList.contains('zen'))
 if(k==='n'||k==='s')openStudio(k==='n'?'Inbox':current)
})
const scenes=['Classic','Aurora','Dusk','Tide']
function paintScene(name){
 landscape.className=name
 landscape.replaceChildren()
 if(name==='Classic')return
 const stars=el('div','','stars')
 for(let i=0;i<65;i++){
  const s=el('i');s.style.cssText='left:'+((i*79.37)%100)+'%;top:'+((i*13.73)%66)+'%;opacity:'+(.15+i%5*.16)
  stars.append(s)
 }
 landscape.append(stars,el('div','','veil'))
 // Layered mountain and water silhouettes. Only their parent transforms move.
 let layers=''
 for(let j=0;j<4;j++){
  let path='M0 900'
  for(let x=0;x<=1440;x+=8){
   const wave=name==='Tide'?16*Math.sin(x/100+j)+9*Math.cos(x/70+j):70*Math.sin(x/182+j)+30*Math.cos(x/61+j*3)+8*Math.sin(x/11+j)+4*Math.cos(x*.4)
   path+=' L'+x+' '+Math.round(623+j*69+wave)
  }
  layers+='<path d="'+path+' L1440 900Z" fill="currentColor" opacity="'+(.14+j*.12)+'"/>'
 }
 landscape.insertAdjacentHTML('beforeend','<svg viewBox="0 0 1440 900" preserveAspectRatio="none">'+layers+'</svg>')
}
paintScene(scenes.includes(db.scene)?db.scene:'Classic')
function spacePage(){
 heading('Set the scene','Choose a live backdrop. Your clock colors stay yours.')
 const grid=el('div','','scenes')
 for(const name of scenes){
  const b=btn(name,()=>{db.scene=name;paintScene(name);spaceSelection()},'scene')
  b.prepend(el('i','',name));grid.append(b)
 }
 function spaceSelection(){for(const b of grid.children)b.setAttribute('aria-pressed',b.textContent===(db.scene||'Classic'))}
 spaceSelection()
 page.append(grid,row(btn('Enter Zen  ·  Z',()=>setZen(true),'primary'),btn('One-minute reset',breathing)))
 page.append(el('p','Zen hides the controls. Press Esc to return. Press N to capture a thought or S to open Studio.'))
}
function breathing(){
 if(session&&!session.paused)$('#pause').click()
 page.replaceChildren()
 heading('One-minute reset',session?'Your timer is paused. Resume when ready.':'Follow the circle at a comfortable pace.')
 const orb=el('div','','orb'),label=el('strong'),seconds=el('span')
 orb.append(label,seconds)
 const start=Date.now()
 function step(){
  const t=(Date.now()-start)/1000
  if(t>=60){clearInterval(breathTimer);orb.style.animation='none';label.textContent='Ready';seconds.textContent='';return}
  label.textContent=t%10<4?'Breathe in':'Breathe out';seconds.textContent=Math.ceil(60-t)+'s'
 }
 step();breathTimer=setInterval(step,200)
 page.append(orb,row(btn('Back',()=>openStudio('Space')),btn(session?'Resume focus':'Done',()=>{
  studio.close();if(session?.paused)$('#pause').click()
 },'primary')))
}

const recipes={
 'Soft rumble':[['Brown Noise',55],['Pink Noise',12],['White Noise',3]],
 'Even hush':[['Pink Noise',50],['White Noise',15],['Brown Noise',20]],
 'Bright hiss':[['White Noise',35],['Pink Noise',18],['Brown Noise',8]]
}
const layers=new Map()
let blend=(readState('blend',[]).length===3?readState('blend',[]):null)||recipes['Soft rumble'].map(a=>a.slice())
function syncMix(){
 for(const [i,a] of layers)a.level.gain.value=blend[i][1]/200
}
function mixState(){
 if($('#mixPlay'))$('#mixPlay').textContent=layers.size?'Stop mix':'Play mix'
 $('#music').classList.toggle('mixing',!!layers.size)
}
function stopMix(){
 for(const a of layers.values()){a.source.stop();a.source.disconnect();a.level.disconnect()}
 layers.clear();mixState()
}
function playLayer(i){
 unlockAudio()
 const old=layers.get(i)
 if(old){old.source.stop();old.source.disconnect();old.level.disconnect()}
 const level=engine.createGain()
 level.gain.value=blend[i][1]/200
 level.connect(master)
 const kind=soundButtons.slice(0,3).findIndex(b=>b.title===blend[i][0])
 layers.set(i,{source:noise(Math.max(0,kind),level),level})
}
function startMix(){
 stopSound()
 for(let i=0;i<3;i++)playLayer(i)
 mixState()
}
function mixPage(){
 heading('Make a soundscape','Blend three noise layers. The music panel controls overall volume.')
 const chips=el('div','','chips')
 for(const [name,recipe] of Object.entries(recipes))chips.append(btn(name,()=>{
  const active=!!layers.size
  stopMix();blend=recipe.map(a=>a.slice());db.blend=JSON.stringify(blend)
  if(active)startMix()
  openStudio('Mix')
 }))
 page.append(chips)
 blend.forEach(([name,level],i)=>{
  const select=el('select'),range=el('input'),out=el('span',level+'%')
  select.setAttribute('aria-label','Sound '+(i+1));range.setAttribute('aria-label','Layer '+(i+1)+' volume')
  soundButtons.slice(0,3).forEach(b=>select.add(new Option(b.title,b.title)))
  select.value=name;range.type='range';range.value=level
  select.onchange=()=>{
   blend[i][0]=select.value;db.blend=JSON.stringify(blend)
   if(layers.size){playLayer(i)}
  }
  range.oninput=()=>{blend[i][1]=+range.value;out.textContent=range.value+'%';syncMix()}
  range.onchange=()=>db.blend=JSON.stringify(blend)
  page.append(row(select,range,out))
 })
 const play=btn('Play mix',()=>layers.size?stopMix():startMix(),'primary')
 play.id='mixPlay'
 const status=el('p','Your mix saves automatically. Selecting a single sound stops the mix.')
 status.id='mixStatus'
 page.append(row(play,btn('Use with timer',()=>{
  if(session)return
  if(!layers.size)startMix()
  studio.close();timerSetup()
 })),status)
 if(session)play.nextElementSibling.hidden=true
 mixState()
}
$('#music').insertAdjacentHTML('beforeend','<i></i>')
const mixerLink=btn('Mix sounds',()=>{$('#mixer').hidden=true;openStudio('Mix')},'mixerLink')
$('#mixer h3').append(mixerLink)

function storePlan(){db.studioTasks=JSON.stringify(tasks);db.inbox=JSON.stringify(inbox)}
function addTask(name,minutes){tasks.push({id:crypto.randomUUID(),name,minutes});storePlan()}
function planPage(){
 heading('Focus queue','Build a sequence of timed tasks. Finished tasks leave the queue. Ending early keeps the current task.')
 const form=el('form','','entry'),name=el('input'),mins=el('input')
 name.placeholder='Next task';name.required=true;name.maxLength=48
 mins.type='number';mins.value=25;mins.min=1;mins.max=720;mins.required=true;mins.title='Minutes';mins.setAttribute('aria-label','Minutes')
 form.append(name,mins,el('span','min'),el('button','Add'))
 form.onsubmit=e=>{e.preventDefault();if(name.value.trim()){addTask(name.value.trim(),+mins.value);openStudio('Plan');page.querySelector('input').focus()}}
 page.append(form,row(btn('Queue tools',()=>openStudio('Tools')||toolsHome('Planner'))))
 tasks.forEach((task,i)=>{
  const text=el('div',task.name,'expand');text.append(el('small',task.minutes+' min'+(task.id===session?.queueId?' · in progress':'')))
  const line=row(text)
  if(task.id!==session?.queueId){
   line.append(btn('Edit',()=>editTask(task)))
   if(i&&tasks[i-1].id!==session?.queueId)line.append(btn('↑',()=>{tasks.splice(i,1);tasks.splice(i-1,0,task);storePlan();openStudio('Plan')}))
   line.append(btn('Remove',()=>{tasks.splice(i,1);storePlan();openStudio('Plan')}))
  }
  page.append(line)
 })
 if(tasks.length){
  const run=btn('Start queue',()=>{
   if(session||!tasks.length)return
   studio.close();choice=tasks[0].name;begin(tasks[0].minutes);session.queueId=tasks[0].id;save()
  },'primary')
  run.disabled=!!session
  page.append(row(el('strong',tasks.reduce((n,t)=>n+t.minutes,0)+' min planned','expand'),run))
  if(session)page.append(el('small',session.queueId?'Queue active. New tasks join the end.':'Finish the current session before starting a queue.'))
 }
}
function finishQueueBlock(){
 chime()
 while(session?.queueId&&left()<=0){
  const end=session.start+(session.duration-session.saved)*1000
  const i=tasks.findIndex(t=>t.id===session.queueId)
  if(i>=0)tasks.splice(i,1)
  storePlan()
  if(i===-1||!tasks.length){finish(end);return}
  record(end)
  const next=tasks[0]
  session={start:end,began:end,tag:next.name,duration:next.minutes*60,saved:0,queueId:next.id,rounds:0}
 }
 save();controls();notify('Next · '+session.tag)
 if(studio.open&&current==='Plan')openStudio('Plan')
}
function inboxPage(){
 heading('Park a thought','Press N to jot down distractions without leaving the clock. Turn them into tasks later.')
 const form=el('form','','entry'),note=el('input')
 note.placeholder='Remember to…';note.maxLength=160;note.required=true
 form.append(note,el('button','Capture','primary'))
 form.onsubmit=e=>{e.preventDefault();if(note.value.trim()){inbox.unshift(note.value.trim());storePlan();openStudio('Inbox')}}
 page.append(form)
 inbox.forEach((item,i)=>page.append(row(el('span',item,'expand'),btn('Edit',()=>editThought(i)),btn('To plan',()=>{
  inbox.splice(i,1);addTask(item,25);openStudio('Plan')
 }),btn('Done',()=>{inbox.splice(i,1);storePlan();openStudio('Inbox')}))))
 queueMicrotask(()=>note.focus())
}
function stats(){
 const days=new Map(),hours=Array(24).fill(0)
 let seconds=0,record=0
 for(const x of historyList){
  seconds+=x.seconds;record=Math.max(record,x.seconds)
  days.set(x.date,(days.get(x.date)||0)+x.seconds)
  if(x.started)hours[new Date(x.started).getHours()]+=x.seconds
 }
 let streak=0,d=new Date()
 if(!days.has(d.toLocaleDateString()))d.setDate(d.getDate()-1)
 while(days.has(d.toLocaleDateString())){streak++;d.setDate(d.getDate()-1)}
 return {days,hours,seconds,record,streak:journey.streak}
}
function tree(x,y,scale,seed,colors){
 let art='<g transform="translate('+x+' '+y+') scale('+scale+')"><ellipse rx="41" ry="6" cy="1" fill="#153d38" opacity=".18"/><path d="M-6 0L-2 -84H2L6 0Z" fill="#644334"/>'
 for(let i=0;i<6;i++){
  const a=i*2.4+seed,dx=Math.round(27*Math.cos(a)),dy=Math.round(-80+31*Math.sin(a))
  art+='<path d="M0 -35L'+dx+' '+dy+'" stroke="#684432" stroke-width="4"/><circle cx="'+dx+'" cy="'+dy+'" r="'+(19+i*1.6)+'" fill="'+colors[i%3]+'"/>'
 }
 return art+'<circle cy="-85" r="26" fill="'+colors[1]+'"/></g>'
}
function gardenPage(){
 const {seconds,record,streak,days}=stats(),trees=Math.floor(seconds/1500),part=seconds%1500
 heading('Your focus grove','Every 25 minutes of saved focus grows a tree. The grove shows the latest 12 and your next sapling.')
 const view=el('div','','grove')
 const sets=[['#257269','#4a9980','#6cad86'],['#bd6744','#ed9255','#f1af6c'],['#2e6955','#498250','#96b959'],['#95526a','#c96f83','#eda48d']]
 let art='<svg viewBox="0 0 520 205" aria-label="Focus grove"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#95c8c9"/><stop offset="1" stop-color="#ffedb6"/></linearGradient></defs><rect width="520" height="205" fill="url(#sky)"/><circle cx="390" cy="62" r="36" fill="#fff4c0"/><path d="M0 94L68 42L170 110L261 55L364 116L473 61L520 84V205H0Z" fill="#8dac99"/><path d="M0 106Q94 74 270 122T520 100V205H0Z" fill="#5a9282"/><path d="M0 134Q185 80 520 148V205H0Z" fill="#b3c981"/>'
 for(let i=0;i<Math.min(12,trees);i++){
  const k=[3,1,5,2,4,0,6,9,7,11,8,10][i]
  art+=tree(k<7?45+k*72:42+(k-7)*86,k<7?137:183,k<7?.55:.84,i,sets[(i+Math.max(0,trees-12))%4])
 }
 art+='<path d="M0 181Q170 202 350 177T520 181V205H0Z" fill="#80ab6b"/>'
 art+=tree(trees?462:260,189,.18+.56*part/1500,1,sets[0])
 view.innerHTML=art+'</svg>'
 page.append(view,row(el('strong',trees+' trees grown','expand'),el('span',time(1500-part)+' to the next tree')))
 const meter=el('progress');meter.max=1500;meter.value=part;page.append(meter)
 page.append(el('h2','Achievements'))
 const badges=el('div','','badges')
 for(const [title,value,goal,unit] of [['First seed',trees,1,'trees'],['Momentum',streak,3,'days in a row'],['Deep dive',Math.floor(record/60),90,'min in one session'],['Regular',days.size,14,'focus days'],['Forest',trees,25,'trees'],['Centurion',Math.floor(seconds/3600),100,'hours']]){
  const b=el('div',title,value>=goal?'earned':'')
  b.append(el('small',value>=goal?'✓ Earned':value+' / '+goal+' '+unit));badges.append(b)
 }
 page.append(badges)
}
function insightsPage(){
 const {seconds,days,hours,streak,record}=stats()
 heading('Your rhythm','The last 84 days. Brighter blocks mean more focus time. Select a day for its total.')
 const summary=el('div','','badges')
 for(const [name,value] of [['Total focus',time(seconds)],['Current streak',streak+' days'],['Best session',time(record)]]){
  const metric=el('div',value);metric.append(el('small',name));summary.append(metric)
 }
 const chart=el('div','','heat'),detail=el('p')
 for(let i=83;i>=0;i--){
  const date=new Date();date.setDate(date.getDate()-i)
  const day=date.toLocaleDateString(),value=days.get(day)||0
  const title=day+' · '+time(value)+' focused'
  const cell=btn('',()=>detail.textContent=title)
  cell.title=title;cell.setAttribute('aria-label',title)
  if(value)cell.style.background='color-mix(in srgb,#24986e '+Math.min(100,30+value/75)+'%,var(--face))'
  chart.append(cell);if(!i)detail.textContent=title
 }
 page.append(summary,chart,detail,el('h2','Best starting hour'))
 const peak=Math.max(...hours),h=hours.indexOf(peak)
 const bars=el('div','','hours')
 hours.forEach((val,i)=>{
  const b=el('i');b.style.height=Math.max(2,52*val/(peak||1))+'px'
  b.title=pad(i)+':00 · '+time(val);bars.append(b)
 })
 page.append(bars,row(el('small','00:00'),el('small','06:00'),el('small','12:00'),el('small','18:00'),el('small','24:00')))
 page.append(el('p',peak?'Sessions started between '+pad(h)+':00 and '+pad(h)+':59 account for the most focus time ('+time(peak)+').':'Finish a session to see which start times add up to the most focus.'))
 page.append(el('small','Only sessions with a recorded start time count toward this chart. Earlier sessions still count toward your totals.'))
}

function applyFont(){
 document.body.dataset.type=$('#type').value
 db.typeface=$('#type').value
 queuePaint()
}
$('#type').value=db.typeface||'classic'
$('#type').onchange=applyFont
applyFont()



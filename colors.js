(()=>{
const palette=$('#palette'),part=$('#part'),wheel=$('#disc'),hex=$('#hex'),brightness=$('#brightness')
const parts={timer:'Timer ring',bg:'Background',edge:'Background edges',face:'Clock face',hands:'Hour & minute hands',seconds:'Seconds',marker:'Clock dot',red:'Accent',ink:'Numbers & text',surface:'Buttons & panels',dot:'Focus Hour dot'}
for(const [key,label] of Object.entries(parts))part.add(new Option(label,key))
let hue,sat,val,custom
const key=()=>db.dark==='1'?'nightColors':'dayColors'
const color=k=>getComputedStyle(document.body).getPropertyValue('--'+k).trim()
function preview(){
 const show=!palette.hidden&&!session&&part.value==='timer'
 ring.toggleAttribute('hidden',!show&&!session)
 ring.style.pointerEvents=show?'none':''
 ring.querySelector('.progressArc').style.strokeDasharray=show?'100 100':''
}
let persist,frame,bounds,dirty=false,loadedKey
function scheduleSave(){
 clearTimeout(persist)
 dirty=true; const storageKey=loadedKey,value=custom
 persist=setTimeout(()=>{db[storageKey]=JSON.stringify(value);dirty=false},160)
}
function flush(){if(!dirty)return;clearTimeout(persist);db[loadedKey]=JSON.stringify(custom);dirty=false}
window.addEventListener('pagehide',flush)
function render(save=true){
 for(const k in parts)document.body.style.setProperty('--'+k,custom[k]||'')
 if(save)scheduleSave()
 preview()
}
function sync(){
 const angle=hue*Math.PI/180
 $('#marker').style.left=50+50*sat*Math.sin(angle)+'%'
 $('#marker').style.top=50-50*sat*Math.cos(angle)+'%'
 $('#shade').style.opacity=1-val
 brightness.value=Math.round(val*100)
 $('#percent').textContent=brightness.value+'%'
 hex.value=custom[part.value]||color(part.value)
 $('#marker').style.background=$('#swatch').style.background=hex.value
}
function read(){
 let [r,g,b]=color(part.value).match(/[\da-f]{2}/gi).map(x=>parseInt(x,16)/255)
 val=Math.max(r,g,b)
 let d=val-Math.min(r,g,b)
 sat=val?d/val:0
 hue=d?(360+60*(val===r?(g-b)/d:val===g?2+(b-r)/d:4+(r-g)/d))%360:0
 sync();preview()
}
function update(){
 custom[part.value]='#'+[5,3,1].map(n=>{
 const k=(n+hue/60)%6
 return Math.round(255*val*(1-sat*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,'0')
 }).join('')
 document.body.style.setProperty('--'+part.value,custom[part.value])
 scheduleSave();sync()
}
function pick(e){
 let rect=bounds,x=(e.clientX-rect.left)*2/rect.width-1,y=(e.clientY-rect.top)*2/rect.height-1
 hue=(Math.atan2(x,-y)*180/Math.PI+360)%360
 sat=Math.min(1,Math.hypot(x,y))
 if(!val)val=1
 if(!frame)frame=requestAnimationFrame(()=>{frame=0;update()})
}
wheel.onpointerdown=e=>{bounds=wheel.getBoundingClientRect();wheel.setPointerCapture(e.pointerId);pick(e)}
wheel.onpointermove=e=>{if(wheel.hasPointerCapture(e.pointerId))pick(e)}
wheel.onpointerup=e=>{if(frame){cancelAnimationFrame(frame);frame=0;update()}flush()}
brightness.oninput=()=>{val=+brightness.value/100;update()}
hex.oninput=()=>{if(/^#?[a-f0-9]{6}$/i.test(hex.value)){custom[part.value]='#'+hex.value.replace('#','');render();read()}}
hex.onfocus=()=>hex.select()
hex.onblur=read
part.onchange=read
$('#resetOne').onclick=()=>{delete custom[part.value];render();read()}
$('#resetAll').onclick=()=>{custom={};render();read()}
function toggle(open){
 palette.hidden=!open
 $('#colors').setAttribute('aria-expanded',open)
 if(open){$('#mixer').hidden=true;read()}
 preview()
}
$('#colors').onclick=()=>toggle(palette.hidden)
$('#done').onclick=()=>toggle(false)
document.addEventListener('click',e=>{if(!palette.hidden&&!e.target.closest('#palette,#colors'))toggle(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)})
function loadTheme(){flush();loadedKey=key();custom=readState(loadedKey,{});render(false);read()}
$('#theme').addEventListener('pointerdown',flush)
window.loadClockTheme=loadTheme
loadTheme()
})()





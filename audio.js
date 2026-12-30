let engine,playing,master
const slider=$('#volume'),mixer=$('#mixer')
function unlockAudio(){
 if(!engine){engine=new AudioContext();master=engine.createGain();master.connect(engine.destination);volume()}
 engine.resume()
}
function volume(){
 if(typeof window.syncMix==='function')window.syncMix()
 $('output').textContent=slider.value+'%'
 if(master)master.gain.value=slider.value/100*(window.gainFactor?.()??1)
 if(playing?.audio)playing.audio.volume=slider.value/100*(window.gainFactor?.()??1)
}
slider.value=db.level??60;slider.oninput=volume;slider.onchange=()=>db.level=slider.value;volume()
function chime(tickOnly=false){
 if(db.timbre==='Silent')return
 if(db.quietBell==='1')return
 if(!engine||+db.bellLevel===0)return
 let osc=engine.createOscillator(),env=engine.createGain()
 const length=tickOnly ? .04 : db.timbre==='Soft tok' ? .14 : 1.2;osc.frequency.value=tickOnly?520:db.timbre==='Soft tok'?360:Number(db.pitch)||720;env.gain.value=(tickOnly ? .035 : .14)*(db.softBell==='1' ? .35 : 1)*Number(db.bellLevel??100)/100||.0001;env.gain.exponentialRampToValueAtTime(.0001,engine.currentTime+length)
 osc.connect(env).connect(master);osc.start();osc.stop(engine.currentTime+1.2)
}
const buffers=[]
function noise(kind,destination=master){
 if(!buffers[kind]){
 const buffer=engine.createBuffer(1,engine.sampleRate*2,engine.sampleRate),out=buffer.getChannelData(0)
 const decay=[.99886,.99332,.969,.8665,.55,-.7616],scale=[.0555179,.0750759,.153852,.3104856,.5329522,-.016898],states=Array(6).fill(0)
 let last=0
 for(let i=0;i<out.length;i++){
  const white=Math.random()*2-1
  if(kind===0)out[i]=white
  if(kind===2){last=(last+.02*white)/1.02;out[i]=last*3.5}
  if(kind===1){
   let sum=last+white*.5362
   for(let j=0;j<6;j++){states[j]=states[j]*decay[j]+white*scale[j];sum+=states[j]}
   out[i]=sum*.11;last=white*.115926
  }
 }
 buffers[kind]=buffer
 }
 let source=engine.createBufferSource();source.buffer=buffers[kind];source.loop=true;source.connect(destination);source.start();return source
}
function selectSound(i,button){
 if(typeof window.stopMix==='function')window.stopMix()
 unlockAudio()
 let old=playing
 if(old){old.button.classList.remove('active');old.button.setAttribute('aria-checked','false');if(old.audio){old.audio.pause();old.audio.removeAttribute("src");old.audio.load()}old.stereo?.disconnect();old.nodes.forEach(n=>{n.stop();n.disconnect()});playing=null}
 $('#music').style.color=''
 if(old?.button===button)return
 playing={button,nodes:[]};button.classList.add('active');button.setAttribute('aria-checked','true');$('#music').style.color='var(--red)'
 if(i<3)playing.nodes.push(noise(i))
 else if(i<8){
  let stereo=playing.stereo=engine.createChannelMerger(2);stereo.connect(master)
  let tones=i===7?[432]:[200,200+[6,10,20,40][i-3]]
  tones.forEach((hz,j)=>{let o=engine.createOscillator();o.frequency.value=hz
   if(i===7)o.connect(master)
   else{let g=engine.createGain();g.gain.value=.35;o.connect(g);g.connect(stereo,0,j)}
   o.start();playing.nodes.push(o)})
 }
}
const groups={'NOISE':'White Noise|Pink Noise|Brown Noise','BINAURAL BEATS':'Theta 6 Hz|Alpha 10 Hz|Beta 20 Hz|Gamma 40 Hz|432 Hz Drone'}
const paths=['M2 10q3-6 6 0t6 0 6 0M2 15q3-6 6 0t6 0 6 0','M2 13q3-7 6 0t6 0 6 0','M2 14q4-13 9-3t10 0',...Array(4).fill('M1 12q2-7 5 0t5 0 5 0 5 0')]
const soundNotes=[
 'Mask conversations','Soft, even hiss','Deep, low rumble',
 'Quiet breaks','Relaxed reading','Active problem solving','Try for deep focus','Steady single tone'
]
const soundButtons=[]
function pickSound(name){
 const i=soundButtons.findIndex(b=>b.title===name)
 if(i>=0&&playing?.button!==soundButtons[i])selectSound(i,soundButtons[i])
}
function stopSound(){if(playing)selectSound(soundButtons.indexOf(playing.button),playing.button);else window.stopMix?.()}
let index=0
for(const [group,names] of Object.entries(groups)){
 let heading=document.createElement('small'),section=document.createElement('section');heading.textContent=group;$('#sounds').append(heading,section)
 if(group==='BINAURAL BEATS'){
  let note=document.createElement('div')
  note.className='soundNote'
  note.textContent='Use stereo headphones for the four beats. Focus effects vary. The drone is a single tone.'
  heading.after(note)
 }
 for(let name of names.split('|')){
  let i=index++,b=document.createElement('button');b.title=name;b.setAttribute('role','checkbox');b.setAttribute('aria-label',name);b.setAttribute('aria-checked','false')
  b.innerHTML=icon(paths[i])+'<b>'+name+'</b><small id="hint'+i+'">'+soundNotes[i]+'</small>'
  b.setAttribute('aria-describedby','hint'+i)
  b.onclick=()=>selectSound(i,b);section.append(b);soundButtons.push(b)
 }
}
$('#music').onclick=()=>mixer.hidden=!mixer.hidden
$('.close').onclick=()=>mixer.hidden=true
document.addEventListener('pointerdown',()=>{if(session&&(!engine||engine.state!=='running'))unlockAudio()},{passive:true})





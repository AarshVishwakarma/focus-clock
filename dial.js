// Draw the static dial once. Only the three hand layers rotate.
const dial = document.querySelector('#dial')
const handElements = Array.from(dial.querySelectorAll('.hand'))
const markerArm = dial.querySelector('.pin')
const hours = []
const clockFace = dial.querySelector('.face')
let faceMarkup = '<circle class="paper" r="222"/>'
for (let i=0; i<60; i++) {
 const major = i % 5 === 0
 faceMarkup += '<path transform="rotate('+i*6+')" d="M0 -209v'+(major?18:8)+'" class="'+(major?'major':'minor')+'"/>'
 if (major) {
  const a=i*Math.PI/30
  faceMarkup += '<text x="'+173*Math.sin(a)+'" y="'+(173*-Math.cos(a)+1)+'">'+(i/5||12)+'</text>'
 }
}
clockFace.innerHTML = faceMarkup+'<circle class="minuteTrack" r="235" pathLength="160" stroke-dasharray=".01 .99"/>'
hours.push(...clockFace.querySelectorAll('text'))
let highlighted, lastSync=0, lastPin
const sweeps = []
const stepControl = document.querySelector('#tickStyle')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
stepControl.checked = localStorage.tickStyle == null ? reducedMotion.matches : localStorage.tickStyle === '1'
stepControl.onchange = () => {
 localStorage.tickStyle = stepControl.checked ? '1' : '0'
 for (const motion of sweeps) motion.cancel()
 sweeps.length = 0
 document.body.classList.toggle('stepped',stepControl.checked)
 syncHands(new Date(),true)
}
document.body.classList.toggle('stepped',stepControl.checked)
function syncHands(d,force=false) {
 const hour = d.getHours()%12
 if (highlighted !== hour) {
  if (highlighted!=null) hours[highlighted].classList.remove('current')
  hours[hour].classList.add('current')
  highlighted=hour
 }
 const ms = ((hour*60+d.getMinutes())*60+d.getSeconds())*1000+d.getMilliseconds()
 const periods = [43200000,3600000,60000]
 if (!sweeps.length) {
  for (const [i,hand] of handElements.entries()) {
   const spin=hand.animate([{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],
     {duration:periods[i],iterations:Infinity,easing:stepControl.checked?'steps('+(periods[i]/1000)+', end)':'linear'})
   sweeps.push(spin)
  }
 }
 if (force || Math.abs(+d-lastSync)>=29000) {
  sweeps.forEach((motion,i)=>{const delta=Math.abs(motion.currentTime%periods[i]-ms%periods[i]);if(force||!lastSync||delta>65)motion.currentTime=ms%periods[i]})
  lastSync=+d
 }
}
function setPin(minutes) {
 const angle=minutes*6
 if (angle===lastPin) return
 markerArm.style.transform='rotate('+angle+'deg)'
 lastPin=angle
}
function renderDigits(value,meridiem) {
 const fields=value.split(':')
 const digital=document.querySelector('#digital')
 if (digital.dataset.count!==String(fields.length)) {
  digital.dataset.count=fields.length
  digital.innerHTML=fields.map((_,i)=>i===fields.length-1?'<em></em>':'<span></span>').join('<b>:</b>')+'<sup></sup>'
 }
 digital.querySelectorAll('span,em').forEach((pair,i)=>{
  if (pair.textContent!==fields[i]) pair.textContent=fields[i]
 })
 const suffix=digital.lastElementChild
 if(suffix.textContent!==meridiem)suffix.textContent=meridiem
}

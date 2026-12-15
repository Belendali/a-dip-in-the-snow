'use strict';
const byId=id=>document.getElementById(id);
const film=byId('film'), stage=document.querySelector('.post'), action=byId('tap'), label=byId('label'), sound=byId('sound');
const STOP=85/24;
let phase='loading', soundChoice=null, pointer=null, hold=null, wasKey=false, restoreSound=false, resumePhase='enter', watch, firstBegin=true;
const title={ready:'Hold to dip',boot:'Play',again:'Play again',resume:'Resume',enter:'The family walks in',out:'Dipping the marshmallow',loading:'Loading'};
function setPhase(p){
 phase=p;stage.dataset.phase=p;
 const takes=['ready','again','boot','resume'].includes(p);
 action.disabled=!takes;
 if(takes){label.textContent=title[p];byId('live').textContent=title[p]}
 action.setAttribute('aria-label',title[p]);
}
function audio(on){
 film.muted=!on;
 sound.setAttribute('aria-pressed',String(on));
 sound.setAttribute('aria-label',on?'Mute':'Sound on');
 sound.title=sound.getAttribute('aria-label');
}
function play(p,user){
 setPhase(p);
 if(user)audio(soundChoice!==false);
 const handle=film.play();
 if(handle) handle.catch(err=>{
  if(phase!==p||err.name==='AbortError')return;
  if(err.name==='NotAllowedError'&&!film.muted){
    restoreSound=true;audio(false);play(p,false);return
  }
  if(p==='enter'&&film.currentTime<.2&&!user)setPhase('boot');
  else {resumePhase=p;setPhase('resume')}
 });
}
function waitHere(){
 if(phase!=='enter')return;
 setPhase('ready'); film.pause();
 if(Math.abs(film.currentTime-STOP)>.064)film.currentTime=STOP;
}
function check(){
 if(phase==='enter'&&film.currentTime>=STOP-.008)waitHere();
}
function watchFrame(){
 check();
 if(phase==='enter')watch=requestAnimationFrame(watchFrame);
}
function begin(user){
 if(!firstBegin)film.currentTime=0;
 firstBegin=false;
 cancelAnimationFrame(watch);
 play('enter',user);watchFrame();
}
function go(){
 resetPress();
 if(phase==='ready'){play('out',true)}
 else if(phase==='again'||phase==='boot')begin(true);
 else if(phase==='resume'){play(resumePhase,true);if(resumePhase==='enter')watchFrame()}
}
function resetPress(){
 clearTimeout(hold);hold=null;pointer=null;wasKey=false;action.classList.remove('pressing');
}
function press(){
 if(phase!=='ready'){go();return}
 action.classList.add('pressing');
 // iOS permits unmuting from a direct touch while the film is paused.
 hold=setTimeout(go,210);
}
action.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||pointer!==null||action.disabled)return;
 e.preventDefault();
 pointer=e.pointerId;
 try{action.setPointerCapture(pointer)}catch{}
 press();
});
function lift(e){
 if(pointer!==e.pointerId)return;
 resetPress()
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])action.addEventListener(ev,lift);
action.addEventListener('contextmenu',e=>e.preventDefault());
action.addEventListener('click',e=>{if(e.detail===0&&!action.disabled&&!wasKey)go()});
window.addEventListener('keydown',e=>{
 if(e.target===sound||e.altKey||e.ctrlKey||e.metaKey||![' ','Enter'].includes(e.key))return;
 e.preventDefault();if(action.disabled||e.repeat||pointer!==null||wasKey)return;
 wasKey=true;if(e.key==='Enter')go();else press()
});
window.addEventListener('keyup',e=>{if(e.key===' '&&wasKey)resetPress()});
window.addEventListener('blur',resetPress);
window.addEventListener('pointerup',()=>{
 if(restoreSound&&soundChoice!==false&&phase!=='ready'){
   restoreSound=false;audio(true);
 }
});

sound.addEventListener('click',()=>{restoreSound=false;soundChoice=film.muted;audio(soundChoice)});
film.addEventListener('ended',()=>setPhase('again'));
film.addEventListener('timeupdate',check);
film.addEventListener('pause',()=>{
 if((phase==='enter'||phase==='out')&&!film.ended&&film.paused&&film.duration-film.currentTime>.06){
   if(phase==='enter'&&film.currentTime>=STOP-.01){waitHere();return}
   resumePhase=phase;setPhase('resume');
 }
});
film.addEventListener('error',()=>{setPhase('boot');label.textContent='Reload';action.onclick=()=>location.reload()});
film.muted=true;
begin(false);
const snow=byId('snow'),ctx=snow.getContext('2d');
snow.width=805;snow.height=1005;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const flakes=Array.from({length:109},()=>({x:815*Math.random(),y:1010*Math.random(),v:10+Math.random()*41,r:.55+Math.random()*1.68,w:Math.random()*Math.PI*2}));
const lights=[[.708,.217],[.734,.273],[.696,.283],[.714,.254],[.778,.289],[.93,.293],[.24,.281],[.652,.039],[.143,.283],[.673,.309]];
function snowFrame(t){
 if(reduced.matches||document.hidden)return;
 t/=1000;ctx.clearRect(0,0,805,1005);
 ctx.fillStyle='#fffdf4';
 for(let f of flakes){
   let y=(f.y+t*f.v)%1010,x=(f.x+t*4.5+10*Math.sin(t*.65+f.w)+815)%815;
   ctx.globalAlpha=(.52+.24*Math.sin(t*1.18+f.w))*(y>285&&y<810?.65:1);
   ctx.beginPath();ctx.arc(x,y,f.r,0,6.29);ctx.fill();
 }
 for(let i=0;i<lights.length;i++){
   let a=Math.pow(Math.max(0,Math.cos(t*1.9+i*3.4)),9);
   if(a<.02)continue;
   let [x,y]=lights[i];ctx.save();ctx.translate(x*805,y*1005);
   ctx.globalAlpha=a*.94;ctx.shadowBlur=10;ctx.shadowColor='#ffba37';ctx.fillStyle='#fff2b5';
   ctx.beginPath();ctx.moveTo(0,-8);ctx.quadraticCurveTo(.8,-.9,6,0);ctx.quadraticCurveTo(.8,.9,0,8);ctx.quadraticCurveTo(-.8,.9,-6,0);ctx.quadraticCurveTo(-.8,-.9,0,-8);ctx.fill();ctx.restore()
 }
}
setInterval(()=>snowFrame(performance.now()),1000/25);
reduced.addEventListener?.('change',()=>ctx.clearRect(0,0,805,1005));

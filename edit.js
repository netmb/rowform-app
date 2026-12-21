import {tr,decimalMark} from './language.js'
import {adjustPoints} from './tracking.js'
import {edges} from './highlight.js'
import {hiddenLeg,hiddenArm} from './timing.js'
import {$} from './view.js'

export function editPoints(video,frame,onSave){
 const dialog=$('legEdit'),canvas=$('editCanvas'),ctx=canvas.getContext('2d')
 const w=video.videoWidth,h=video.videoHeight
 const scale=Math.min(canvas.width/w,canvas.height/h)
 const x0=(canvas.width-w*scale)/2,y0=(canvas.height-h*scale)/2
 const project=([x,y])=>[x0+x*scale,y0+y*scale]
 const base=frame.original??frame
 const buttons=Array.from($('jointPicker').querySelectorAll('button'))
 const edited=new Set(frame.edited)
 let points=frame.points.slice(),selected=5,dragging=null,updated
 function paint(){
  updated=edited.size?adjustPoints(base,points,[...edited]):base
  $('accept').disabled=!updated
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(selected===i)))
  const angle=v=>Math.round(Math.abs(v))+'°'
  $('editSummary').textContent=!updated?tr('Bitte prüfe die Positionen.'):[
   (updated.body>=0?tr('Vorlage '):tr('Rücklage '))+angle(updated.body),
   hiddenArm(updated)?tr('Ellenbogen verdeckt'):'Arm '+angle(updated.arm),
   updated.uncertain||hiddenLeg(updated)?tr('Bein unsicher'):tr('Knie ')+angle(updated.knee)+tr(' · Schienbein ')+angle(updated.shin)
  ].join(' · ')
  ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(video,x0,y0,w*scale,h*scale)
  ctx.lineJoin='round'
  ctx.beginPath()
  for(const [a,b] of edges){ctx.moveTo(...project(points[a]));ctx.lineTo(...project(points[b]))}
  ctx.strokeStyle='#0009';ctx.lineWidth=9;ctx.stroke()
  ctx.strokeStyle='#c0fc55';ctx.lineWidth=4;ctx.stroke()
  for(const n of points.keys()){
   const [x,y]=project(points[n])
   ctx.beginPath();ctx.arc(x,y,n===selected?23:16,0,Math.PI*2)
   ctx.strokeStyle='#0c1012';ctx.lineWidth=9;ctx.stroke()
   ctx.strokeStyle=n===selected?'#c0fc55':'white';ctx.lineWidth=5;ctx.stroke()
   ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fillStyle='white';ctx.fill()
  }
 }
 function update(e,first){
  const rect=canvas.getBoundingClientRect()
  const x=(e.clientX-rect.left)*canvas.width/rect.width,y=(e.clientY-rect.top)*canvas.height/rect.height
  if(first){
   const distances=points.map(p=>{const [u,v]=project(p);return Math.hypot(u-x,v-y)})
   const nearest=Math.min(...distances)
   const hit=Math.min(60,22*canvas.width/rect.width)
   if(nearest<hit&&distances[selected]>hit)selected=distances.indexOf(nearest)
  }
  points[selected]=[Math.max(0,Math.min(w,(x-x0)/scale)),Math.max(0,Math.min(h,(y-y0)/scale))]
  edited.add(selected);paint()
 }
 $('editTime').textContent=frame.t.toFixed(1).replace('.',decimalMark)+' s'
 $('editClose').onclick=()=>dialog.close()
 buttons.forEach((b,i)=>b.onclick=()=>{selected=i;paint()})
 $('original').onclick=()=>{points=base.points.slice();edited.clear();paint()}
 canvas.onpointerdown=e=>{dragging=e.pointerId;canvas.setPointerCapture(dragging);update(e,true)}
 canvas.onpointermove=e=>{if(dragging===e.pointerId)update(e,false)}
 canvas.onlostpointercapture=()=>{dragging=null}
 $('accept').onclick=()=>{if(updated){dialog.close();onSave(edited.size?{...updated,original:base}:base)}}
 dialog.showModal();paint()
}

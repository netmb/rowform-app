import {tr,decimalMark} from './language.js'
import {kneeOrder} from './knees.js'
// Signed hip travel is a proxy for the seat on a stationary ergometer.
// Thresholds are coaching heuristics, not Concept2 scoring rules.
export const recoveryCues={
 earlyKnees:[3,'Knie kommen zu früh hoch','Hände an den Knien vorbei, dann anrollen.'],
 shortRecovery:[3,'Vorrollzeit zu kurz','Mehr Zeit fürs Vorrollen nehmen.'],
 rush:[3,'Rolltempo steigt','Gleichmäßig in die Auslage rollen.']
}
export const decimal=n=>n.toFixed(2).replace('.',decimalMark)
export const ratioText=r=>'1 : '+decimal(r.ratio)
export const speedText=r=>r.speed==null?tr('Rolltempo unklar'):decimal(r.speed)+'×'
export function rhythmText(r){
 return tr('Durchzug ')+decimal(r.drive)+tr(' s · Vorrollen ')+decimal(r.duration)+' s'
}

// Compare equal distances, excluding the initial body pivot and turnaround.
// Interpolate crossing times so this also works with variable live frame rates.
function slide(frames){
 const start=frames[0],end=frames.at(-1),scale=start.size
 if(frames.length<7||!scale||frames.some(f=>!f.points||f.sideIndex!==start.sideIndex||
   f.dir!==start.dir||(f.hipConfidence<.6&&!f.edited?.includes(4))))return null
 const x=frames.map(f=>f.points[4][0]*start.dir)
 const travel=x.at(-1)-x[0]
 if(!(travel>.45*scale&&travel<2.1*scale))return null
 for(let i=1;i<x.length;i++){
  const dt=frames[i].t-frames[i-1].t
  if(dt<=0||dt>.21||x[i]-x[i-1]<-.1*travel||x[i]-x[i-1]>.33*travel)return null
 }
 function crossing(fraction){
  const pos=x[0]+fraction*travel
  const i=x.findIndex(v=>v>=pos)
  const a=frames[i-1],b=frames[i]
  return a.t+(pos-x[i-1])/(x[i]-x[i-1])*(b.t-a.t)
 }
 const a=crossing(.2),b=crossing(.55),c=crossing(.9)
 if(b-a<.1||c-b<.1||c-a<.31)return null
 const speed=(b-a)/(c-b)
 return {speed,lateAt:Math.min((b+c)/2,end.t-.12)}
}

export function recovery(catchFrame,finish,next,frames){
 if(!next||!finish||!catchFrame)return null
 const drive=finish.t-catchFrame.t,duration=next.t-finish.t,rate=60/(drive+duration)
 if(drive<.32||drive>3.5||duration<.4||duration>5||rate<12||rate>45)return null
 const path=frames.filter(f=>f.t>=finish.t&&f.t<=next.t)
 if(path[0]?.t!==finish.t||path.at(-1)?.t!==next.t||catchFrame.dir!==finish.dir||
    path.some((f,i)=>f.dir!==finish.dir||i&&f.t-path[i-1].t>.25))return null
 const ratio=duration/drive
 // Allow for sampling error around 1:2 and shorter recoveries at high rates.
 const minimum=Math.max(1,1.65-.05*Math.max(0,rate-24))
 const {speed=null,lateAt=null}=slide(path)??{}
 const shortRecovery=ratio<minimum-1e-6
 const rush=speed==null?null:speed>=1.45
 const order=kneeOrder(path)
 return {drive,duration,ratio,rate,minimum,shortRecovery,rush,speed,lateAt,
  earlyKnees:order?order.level>0:null,kneeAt:order?.t,kneeLevel:order?.level,kneeFrom:order?.from}
}
export function recoveryIssues(r){
 return Object.keys(recoveryCues).filter(k=>r?.[k])
}

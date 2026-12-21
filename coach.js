import {kneeOrder} from './knees.js'
import {checkSlide,slideCue} from './slide.js'
import {stabilize} from './tracking.js'
import {recovery,recoveryCues,recoveryIssues} from './recovery.js'
import {catchMargins,sustainedSwing,swingLevel} from './timing.js'
import {severity,region} from './highlight.js'
// Each cue describes one observable movement, followed by one action.
export const cues={
 ...recoveryCues,
 slide:slideCue,
 arms:[1,'Armzug zu früh','Arme beim Beinstoß lang lassen.'],
 swing:[1,'Oberkörper öffnet zu früh','Vorlage zu Beginn des Beinstoßes halten.'],
 over:[0,'Zu weit vorgerollt','Bei senkrechten Schienbeinen stoppen.'],
 bent:[0,'Arme in der Auslage gebeugt','Mit langen Armen in die Auslage kommen.'],
 legs:[2,'Knie noch gebeugt','Beinstoß abschließen.'],
 deep:[2,'Zu viel Rücklage','Rücklage im Endzug verringern.'],
 forward:[0,'Zu viel Vorlage','Vorlage in der Auslage verringern.'],
 upright:[0,'Zu wenig Vorlage','Aus der Hüfte in die Vorlage gehen.'],
 short:[0,'Auslage zu kurz','Bis zu senkrechten Schienbeinen vorrollen.'],
 layback:[2,'Zu wenig Rücklage','Im Endzug leicht in die Rücklage gehen.'],
 handle:[2,'Armzug zu kurz','Griff zu den unteren Rippen ziehen.']
}
function median(values){
 const sorted=[...values].sort((a,b)=>a-b)
 const i=Math.floor(sorted.length/2)
 return sorted.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2
}
function posture(frames){
 return Object.fromEntries(['body','knee','arm','shin'].map(k=>[k,median(frames.map(f=>f[k]))]))
}
export function assess(start,middle,end){
 const c=posture(start),f=posture(end),covered=start.some(v=>v.overlap)
 const margins=catchMargins(c,true)
 const repeated=predicate=>middle.some((v,i)=>i>0&&!v.uncertain&&!v.overlap&&!middle[i-1].overlap&&!middle[i-1].uncertain&&predicate(v)&&predicate(middle[i-1]))
 // Leave a margin around the review thresholds to avoid reacting to jitter.
 const errors={
  arms:!covered&&margins.bent<=0&&repeated(v=>v.knee<120&&v.arm<145),
  swing:sustainedSwing(middle,c.body),
  over:!covered&&margins.over>0,bent:!covered&&margins.bent>0,legs:f.knee<152,deep:f.body< -37,
  forward:c.body>38,upright:c.body<12,short:!covered&&margins.short>0,
  layback:f.body> -7,handle:f.arm>110
 }
 return Object.keys(cues).filter(key=>errors[key])
}
// Refine each confirmed reversal with the same three-sample average used
// in recorded video. Raw extrema can shift the ratio by a frame or two.
function turn(frames,peak,sign){
 let best=peak,score=-Infinity
 for(const [i,f] of frames.entries()){
  if(Math.abs(f.t-peak.t)>.21)continue
  const nearby=frames.slice(Math.max(0,i-1),i+2).filter(v=>Math.abs(v.t-f.t)<.22)
  if(nearby.length!==3)continue
  const value=sign*nearby.reduce((sum,v)=>sum+v.reach,0)/3
  if(value>score||value===score&&f.t===peak.t){best=f;score=value}
 }
 return best
}
// Confirm the end of the drive as soon as the hands start moving away.
// Positions are scaled by the athlete's apparent torso length, independent of camera side.
export function liveCoach(){
 let previousDrive,rhythm
 let high,low,last,driving=false,frames=[],badSince=null,lastResult=null,count=0,finishUntil=-1,finishPose
 function clear(){
  previousDrive=rhythm=null
  high=low=last=null;driving=false;frames=[];lastResult=null;finishUntil=-1
 }
 function preview(pose){
  if(!pose||pose.score<4.2||!high)return null
  if(previousDrive&&!driving&&last){
   const order=kneeOrder(frames.filter(v=>v.t>=previousDrive.e.t))
   if(order?.level&&last.t-order.t<=.11)return {...pose,phase:3,earlyKneeLevel:order.level}
  }
  if(last&&last.t<finishUntil&&pose.knee>118)return {...pose,phase:2,finishPose}
  let phase=null
  if(!driving&&pose.knee<100&&pose.reach>0&&high.reach-pose.reach<.17*pose.size)phase=0
  if(driving){
   phase=1
   // Do not grade the finish while the athlete is still pulling the handle.
   if(low&&low.knee>=120&&high.reach-low.reach>pose.size&&pose.reach>low.reach+.025*pose.size)phase=2
  }
  const slide=phase===1&&last.t-high.t<=.6?checkSlide(high,frames,1):null
  const slideLevel=slide?.hits.find(v=>v.t===last.t)?.level
  return {...pose,phase,startBody:high.body,slideLevel}
 }
 function push(pose,now){
  if(!pose||pose.score<4.2){
   badSince??=now
   if(now-badSince>.4)clear()
   return now-badSince>.65?{state:'lost'}:null
  }
  badSince=null
  if(last&&(now-last.t>.4||last.dir!==pose.dir))clear()
  const f={...pose,t:now}
  last=f
  frames.push(f)
  while(frames.length>1&&now-frames[0].t>6)frames.shift()
  if(!driving){
   if(!high||f.reach>=high.reach||now-high.t>3.5)high=f
   if(high.reach-f.reach>.4*f.size){
    if(high.knee<110){
     // The new catch completes the preceding recovery. Keep the two
     // landmarks from that same drive even if they left the sample buffer.
     rhythm=null
     if(previousDrive){
      // Stabilize a copy once per cycle so ankle jitter does not move the
      // handle reversal relative to recorded analysis. Keep live poses raw.
      const window=frames.map(v=>({...v}))
      if(high.legConfidence!=null)stabilize(window)
      const {c,e}=previousDrive
      rhythm=recovery(turn(window,c,1),turn(window,e,-1),turn(window,high,1),window)
      if(rhythm?.earlyKnees){
       const bad=window.find(v=>v.t===rhythm.kneeAt)
       rhythm.kneePose={points:bad.points,levels:severity({...bad,phase:3,earlyKneeLevel:rhythm.kneeLevel})}
      }
     }
     previousDrive=null
     driving=true;low=f
    }
    else high=f
   }
  }else{
   if(f.reach<=low.reach)low=f
   if(now-high.t>3.55){clear();return {state:'idle'}}
   if(f.reach-low.reach>.22*f.size){
    const c=high,e=low
    high=f;driving=false
    const dt=e.t-c.t
    if(e.knee<120||dt<.32||dt>3.5||c.reach-e.reach<1.05*f.size)return null
    previousDrive={c,e}
    const start=frames.filter(v=>Math.abs(v.t-c.t)<.125)
    const middle=frames.filter(v=>v.t>c.t+.1&&v.t<e.t-.1)
    const end=frames.filter(v=>Math.abs(v.t-e.t)<.125)
    if(start.length<2||end.length<2||middle.length<2)return {state:'unclear'}
    const limited=c.uncertain||e.uncertain||middle.filter(v=>!v.uncertain).length<2
    const initial=limited?start:start.filter(v=>!v.uncertain)
    const startBody=posture(initial).body
    const errors=limited?(sustainedSwing(middle,startBody)?['swing']:[]):assess(initial,middle,end.filter(v=>!v.uncertain))
    const slide=checkSlide(c,frames,dt)
    if(slide?.level)errors.unshift('slide')
    if(limited&&!errors.length&&!recoveryIssues(rhythm).length)return {state:'unclear'}
    lastResult=now;finishUntil=now+.16;finishPose={...posture(end),phase:2}
    const result={state:'result',count:++count,errors}
    if(start.some(v=>v.overlap))result.partial=true
    if(errors.length){
     const key=errors[0],phase=cues[key][0],part=region[key]
     const candidates=key==='slide'?frames.filter(v=>v.t===slide.t):[start,middle,end][phase].filter(v=>key==='swing'?swingLevel(v,startBody)>0:!v.uncertain)
     const ranked=candidates.map(v=>({...v,phase,startBody,slideLevel:key==='slide'?slide.level:0}))
     const level=v=>severity(v,true)[part]
     const selected=ranked.sort((a,b)=>level(b)-level(a))[0]
     const levels=severity(selected,true)
     levels[part]=Math.max(1,levels[part])
     if(part==='knee')levels.shin=levels.knee
     result.snapshot={points:selected.points,levels,uncertain:selected.uncertain}
     if(limited||selected.uncertain)result.limited=true
    }
    if(rhythm){
     result.recovery=rhythm
     for(const key of recoveryIssues(rhythm)){
      if(key==='earlyKnees')errors.unshift(key)
      else errors.push(key)
     }
     if(limited)result.limited=true
    }
    return result
   }
  }
  return lastResult===null||now-lastResult>6?{state:'idle'}:null
 }
 return {push,preview}
}
export function speechPolicy(){
 let previous=[],last=-Infinity
 const spoken=new Map()
 return (errors,now,frequency=2)=>{
  // One instruction per stroke. Rotate recurring timing and form cues so
  // a persistent posture fault cannot permanently silence the recovery.
  const eligible=errors.filter(k=>frequency===1||previous.includes(k))
  previous=errors
  if(!frequency||!eligible.length||frequency!==1&&now-last<8)return null
  const form=eligible.find(k=>!recoveryCues[k]&&k!=='slide')
  const candidates=eligible.filter(k=>k===form||k==='slide'||recoveryCues[k])
  const key=candidates.sort((a,b)=>(spoken.get(a)??-Infinity)-(spoken.get(b)??-Infinity))[0]
  last=now;spoken.set(key,now)
  return key
 }
}

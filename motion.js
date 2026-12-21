import {tr,onLanguage} from './language.js'
import {handOffset} from './knees.js'
import {checkSlide} from './slide.js'
import {recovery} from './recovery.js'
import {catchMargins,swingLevel,hiddenArm,hiddenLeg} from './timing.js'
const labels=['Auslage','Durchzug','Endzug','Vorrollen']
export let phases=labels.map(tr)
onLanguage(()=>{phases=labels.map(tr)})
export const samples=[
 [[383,83],[405,143],[306,194],[210,229],[522,296],[388,231],[402,362]],
 [[613,59],[622,128],[519,178],[424,206],[611,299],[472,239],[377,357]],
 [[700,66],[723,136],[763,217],[667,220],[661,285],[518,306],[398,363]],
 [[538,86],[556,144],[449,185],[349,215],[664,286],[513,322],[431,366]]
]
const deg=180/Math.PI
const angle=(a,b,c)=>Math.abs(Math.acos(Math.max(-1,Math.min(1,((a[0]-b[0])*(c[0]-b[0])+(a[1]-b[1])*(c[1]-b[1]))/(Math.hypot(a[0]-b[0],a[1]-b[1])*Math.hypot(c[0]-b[0],c[1]-b[1])))))*deg)
const tilt=([x,y],[a,b])=>Math.atan2(x-a,b-y)*deg
export function measure(points){
 const [head,s,e,w,h,k,a]=points, dir=a[0]<h[0]?-1:1
 return {points,dir,body:dir*tilt(s,h),shin:dir*tilt(k,a),arm:angle(s,e,w),knee:angle(h,k,a),
  neck:angle(head,s,h), reach:dir*(w[0]-a[0]), size:Math.hypot(h[0]-s[0],h[1]-s[1])}
}
export function side(landmarks,width,height,previous){
 if(!landmarks)return null
 const options=[0,1].map(offset=>{
  const lm=[7,11,13,15,23,25,27].map(i=>landmarks[i+offset])
  const confidence=lm.map(p=>p.x<0||p.x>1||p.y<0||p.y>1?0:p.visibility??1)
  if(Math.min(...confidence)<.38)return null
  const result=measure(lm.map(p=>[p.x*width,p.y*height]))
  if(result.size<height*.07||!Number.isFinite(result.arm+result.knee+result.neck))return null
  const score=confidence.reduce((a,b)=>a+b,0)
  const legConfidence=Math.min(...confidence.slice(4))
  const continuity=previous?.sideIndex===offset ? .55 : 0
  return {...result,handOffset:handOffset(landmarks,offset,width,height,result),score,sideIndex:offset,shoulderConfidence:confidence[1],wristConfidence:confidence[3],hipConfidence:confidence[4],legConfidence,thighConfidence:Math.min(confidence[4],confidence[5]),rank:score+continuity+legConfidence}
 }).filter(Boolean)
 return options.sort((a,b)=>b.rank-a.rank)[0]??null
}
// Detect alternating extrema of handle travel using a torso-scaled hysteresis.
export function segment(frames){
 for(const f of frames){delete f.earlyKneeLevel;delete f.slideLevel;delete f.slideReference;delete f.stroke;delete f.startBody;delete f.phase}
 const valid=frames.filter(f=>f.points)
 if(valid.length<4)return []
 const peaks=[]
 let low,high,trend=0,previous,group=0
 for(const [i,f] of valid.entries()){
  const range=valid.slice(Math.max(0,i-1),i+2).filter(v=>Math.abs(v.t-f.t)<.22)
  f.x=range.reduce((a,b)=>a+b.reach,0)/range.length
  if(!previous||f.t-previous.t>.45){
   low=high=f;trend=0;group++
  }
  f.group=group
  previous=f
  if(f.x<low.x)low=f
  if(f.x>high.x)high=f
  const threshold=.55*f.size
  if(trend>=0 && high.x-f.x>threshold){
   if(high.knee<115)peaks.push({type:0,f:high})
   trend=-1;low=f
  }else if(trend<=0 && f.x-low.x>threshold){
   if(low.knee>118)peaks.push({type:2,f:low})
   trend=1;high=f
  }
  f.phase=null
 }
 const strokes=[]
 let first=0
 for(let i=0;i<peaks.length-1;i++){
  const {type,f:c}=peaks[i],end=peaks[i+1],next=peaks[i+2]
  if(type!==0||end.type!==2||end.f.group!==c.group)continue
  const finish=end.f,drive=finish.t-c.t
  if(drive<.32||drive>3.5)continue
  const n=next?.type===0&&next.f.group===c.group&&next.f.t-finish.t<6?next.f:null
  const stop=n?.t??Math.min(previous.t,finish.t+1.6)
  const stroke={times:[c.t,c.t+drive*.5,finish.t,stop>finish.t+.3?(finish.t+stop)/2:null],rate:n?Math.round(60/(stop-c.t)):null,drive}
  while(first<valid.length&&valid[first].t<c.t-.09)first++
  let last=first
  while(last<valid.length&&valid[last].t<=stop&&valid[last].group===c.group)last++
  const cycle=valid.slice(first,last)
  stroke.recovery=recovery(c,finish,n,cycle)
  stroke.slide=checkSlide(c,valid.slice(Math.max(0,first-5),last),drive)
  strokes.push(stroke)
  for(const f of cycle){
   f.stroke=strokes.length-1;f.startBody=c.body
   f.phase=f.t<=c.t+.1?0:Math.abs(f.t-finish.t)<=.11?2:f.t<finish.t?1:3
   if(f.phase===3&&stroke.recovery?.earlyKnees){
    const r=stroke.recovery
    if(f.t>=r.kneeFrom&&f.t<=r.kneeAt)f.earlyKneeLevel=r.kneeLevel
   }
   if(f.phase===1){
    const hit=stroke.slide?.hits.find(v=>v.t===f.t)
    if(hit){f.slideLevel=hit.level;f.slideReference=stroke.slide.reference}
   }
   if(f.phase===1&&swingLevel(f)){
    stroke.early=true
    if(!stroke.swingLevel||swingLevel(f)>stroke.swingLevel){
     stroke.swingLevel=swingLevel(f)
     stroke.swingTime=f.t
    }
   }
   if(!f.uncertain&&!hiddenLeg(f)&&f.phase===1&&!hiddenArm(f)&&f.knee<120&&f.arm<145)stroke.bend=true
  }
  if(stroke.recovery){
   // Snap links to a measured recovery frame, including at the clip boundary.
   const roll=cycle.filter(f=>f.phase===3&&f.t<stop)
   const nearest=t=>roll.reduce((a,f)=>!a||Math.abs(f.t-t)<Math.abs(a.t-t)?f:a,null)?.t
   stroke.times[3]=nearest(stroke.times[3])??null
   stroke.recovery.lateAt=nearest(stroke.recovery.lateAt??stroke.times[3])
  }
 }
 if(strokes.length)for(const p of peaks)p.f.phase=p.type
 return strokes
}
export function checks(f){
 const {phase:p,body,dir,shin,knee,arm}=f
 const forward=dir===-1?'11':'1',back=dir===-1?'1':'11'
 const between=(v,l,h)=>v>=l&&v<=h
 const tiltLabel=p===0?tr('Ziel ')+forward+tr(' Uhr · ')+(body>=0?tr('Vorlage'):tr('Rücklage')):p===2?tr('Ziel ')+back+tr(' Uhr · ')+(body>=0?tr('Vorlage'):tr('Rücklage')):body>=0?tr('Vorlage'):tr('Rücklage')
 const {short,over,bent}=catchMargins(f)
 const rows=[
 [tr('Oberkörper'),tiltLabel,Math.abs(body),p===0?between(body,15,35):p===2?between(body,-35,-10):null],
 [tr('Schienbein'),p===0?tr('Nahezu senkrecht'):shin>0?tr('Vor der Senkrechten'):tr('Zur Senkrechten'),Math.abs(shin),p===0?short<=0&&over<=0:null],
 [tr('Ellenbogenwinkel'),p===0?tr('Arme lang · ab 160°'):p===2?tr('Griff zum Körper'):tr('Am Ellenbogen'),arm,p===0?bent<=0:p===2?arm<105:null],
 [tr('Kniewinkel'),p===0?tr('Kniebeugung in der Auslage'):p===2?tr('Beine gestreckt'):tr('Am Kniegelenk'),knee,p===2?knee>=155:null]
 ]
 if(hiddenArm(f))rows[2].splice(1,3,tr('Ellenbogen verdeckt'),null,null)
 if(hiddenLeg(f))for(const i of [1,3]){
  rows[i][1]=tr('Schätzung · verdeckt');rows[i][3]=null
 }
 if(f.uncertain)for(const i of [1,3])rows[i].splice(1,3,tr('Punkt unsicher'),null,null)
 return rows
}

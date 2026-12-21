import {measure,side} from './motion.js'
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const median=list=>list.slice().sort((a,b)=>a-b)[Math.floor(list.length/2)]
function gap(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1]
 const r=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)))
 return distance(p,[a[0]+r*dx,a[1]+r*dy])
}
function lengths(f){
 const [,,,,h,k,a]=f.points
 return [distance(h,k),distance(k,a)]
}
function reference(frames,pose){
 const valid=frames.filter(f=>!f.uncertain&&f.points&&Math.abs(pose.knee-f.knee)<28)
 if(valid.length<5)return null
 const pairs=valid.map(lengths)
 return [0,1].map(i=>median(pairs.map(p=>p[i])))
}
export function uncertainLeg(f,ref){
 const [,s,e,w,h,k,a]=f.points
 const [upper,lower]=lengths(f)
 const close=Math.min(gap(k,s,e),gap(k,e,w))<.29*f.size
 if(f.legConfidence<.56||Math.min(upper,lower)<.44*f.size||Math.max(upper,lower)>1.85*f.size)return true
 if(a[1]<h[1]-.06*f.size||k[1]>a[1]+.09*f.size)return true
 if(close&&f.knee<80&&(f.legConfidence<.76||upper<.71*f.size||lower<.61*f.size))return true
 if(ref){
  const limit=close ? .16 : .23
  if(Math.abs(upper/ref[0]-1)>limit||Math.abs(lower/ref[1]-1)>limit)return true
 }
 return false
}
// One tracker per clip or camera session. Favour the same visible side while
// allowing a switch if joint visibility substantially improves.
export function tracker(){
 let history=[]
 return (lm,w,h,t)=>{
  const previous=history.at(-1)
  if(previous&&t-previous.t>.4)history=[]
  const f=side(lm,w,h,history.at(-1))
  if(!f)return null
  f.t=t
  f.overlap=f.knee<110&&distance(f.points[2],f.points[5])<.17*f.size
  if(history.length&&(previous.sideIndex!==f.sideIndex||previous.dir!==f.dir))history=[]
  f.uncertain=uncertainLeg(f,reference(history,f))
  if(history.length>=3){
   const tail=history.slice(-3)
   const ankle=[0,1].map(i=>median(tail.map(p=>p.points[6][i])))
   if(distance(f.points[6],ankle)>.2*f.size)f.uncertain=true
  }
  history.push(f)
  if(history.length>45)history.shift()
  return f
 }
}
// Two-sided filtering in recorded video. Never turn a reconstructed point
// into an observed angle. Ignore tracking gaps, cuts and changes of side.
export function stabilize(frames){
 const raw=frames.map(f=>({...f}))
 for(let i=0;i<frames.length;i++){
  const f=frames[i],a=raw[i-1],b=raw[i+1]
  if(!f.points)continue
  const nearby=v=>v?.points&&v.sideIndex===f.sideIndex&&v.dir===f.dir
  const ref=reference(raw.slice(Math.max(i-20,0),i+21).filter(nearby),f)
  f.uncertain||=uncertainLeg(f,ref)
  if(!nearby(a)||!nearby(b)||b.t-a.t>.25)continue
  const points=f.points.slice()
  for(const j of [5,6]){
   const before=a.points[j],after=b.points[j]
   const mid=before.map((v,k)=>(v+after[k])/2)
   const deviation=distance(mid,points[j])/f.size
   if(deviation>.115&&distance(before,after)<.32*f.size&&!a.uncertain&&!b.uncertain){
    points[j]=mid;f.uncertain=true
   }else if(deviation<.055&&!a.uncertain&&!b.uncertain&&!f.uncertain){
    points[j]=points[j].map((v,k)=>v*.7+mid[k]*.3)
   }
  }
  Object.assign(f,measure(points))
 }
}
export function correctedFrame(frame,knee,ankle){
 return adjustPoints(frame,[...frame.points.slice(0,5),knee,ankle],[5,6])
}
// Keep leg confirmation separate from edits to the torso or arm.
export function adjustPoints(frame,points,edited){
 const updated=measure(points)
 if(!Number.isFinite(updated.knee+updated.arm+updated.neck)||updated.dir!==frame.dir||updated.size<frame.size*.35)return null
 const manual=edited.includes(5)||edited.includes(6)
 if(manual&&Math.min(...lengths(updated))<.25*updated.size)return null
 return {...frame,...updated,edited:[...edited],manual,uncertain:manual?false:frame.uncertain}
}

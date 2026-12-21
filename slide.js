// The hip approximates the seat, the wrist approximates the handle.
// Express displacement in torso lengths, positive away from the flywheel.
export const slideCue=[1,'Sitz eilt voraus','Sitz und Schultern gemeinsam nach hinten bewegen.']
const joints=[[4,'hipConfidence'],[1,'shoulderConfidence'],[3,'wristConfidence']]
function visible(f){
 return f?.size>0&&Number.isFinite(f.body)&&joints.every(([i,key])=>Number.isFinite(f.points?.[i]?.[0])&&
  (f[key]==null||f[key]>=.6||f.edited?.includes(i)))
}

// A null result means insufficient evidence. Use the same rule for replay,
// camera preview and the final coach decision, without storing video frames.
export function checkSlide(c,frames,drive){
 if(!visible(c)||!c.dir)return null
 const until=c.t+Math.min(.6,drive*.6)
 const path=frames.filter(f=>f.t>=c.t-.3&&f.t<=until+1e-6)
 const index=path.findIndex(f=>f.t===c.t)
 if(index<0)return null
 const same=f=>visible(f)&&f.dir===c.dir&&f.sideIndex===c.sideIndex&&Math.abs(f.size/c.size-1)<.22
 const distance=(a,b,j)=>c.dir*(a.points[j][0]-b.points[j][0])/c.size
 // The wrist can remain still while the seat has already begun to move.
 // Look back to the frontmost hip near the hand reversal in that case.
 let start=c
 for(let i=index-1;i>=0;i--){
  const f=path[i]
  if(!same(f)||path[i+1].t-f.t>.18||Math.abs(distance(f,c,3))>.12)break
  if(distance(f,start,4)>0)start=f
 }
 // A single bad reference point could otherwise look like a lasting lead.
 const k=path.indexOf(start),before=path[k-1],after=path[k+1]
 if(before&&after&&same(before)&&same(after)&&after.t-before.t<.32){
  for(const [j] of joints){
   const a=distance(start,before,j),b=distance(start,after,j)
   if(a*b>0&&Math.min(Math.abs(a),Math.abs(b))>.12)return null
  }
 }
 const samples=[],hits=[]
 let previous=start,prior
 for(const f of path){
  if(f.t<=start.t)continue
  if(!same(f)||f.t-previous.t>.18)return null
  const step=distance(previous,f,4)
  if(step<-.09||step>.48)return null
  previous=f
  const hip=distance(start,f,4)
  if(f.t<=c.t||hip<.1)continue
  if(hip>1.05)break
  const shoulder=hip-distance(start,f,1),wrist=hip-distance(start,f,3)
  const lean=f.body-start.body
  const level=hip>=.16&&shoulder>=.13&&wrist>=.1&&lean>=7
   ?(shoulder>=.23&&wrist>=.18&&lean>=12?2:1):0
  const sample={t:f.t,hip,level}
  samples.push(sample)
  if(level&&prior?.level&&f.t-prior.t<=.18&&hip>prior.hip+.02){
   if(hits.at(-1)!==prior)hits.push(prior)
   hits.push(sample)
  }
  prior=sample
  if(hip>=.88)break
 }
 // Leave the catch marker intact. Link to a confirmed drive sample.
 const inDrive=s=>s.t>c.t+.1
 const peak=hits.filter(inDrive).sort((a,b)=>b.level-a.level||b.hip-a.hip)[0]
 if(peak)return {level:peak.level,t:peak.t,hits,reference:start.body}
 const observed=samples.filter(inDrive)
 if(samples.length<2||!observed.length||samples.at(-1).hip<.35||samples.some(s=>s.level))return null
 return {level:0,t:observed[0].t,hits:[]}
}

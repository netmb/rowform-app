import {hiddenLeg} from './timing.js'

// Approximate the grip with the two knuckles tracked on the camera side.
// Store the offset so a manual wrist correction moves the hand as well.
export function handOffset(landmarks,side,width,height,pose){
 const fingers=[17,19].map(i=>landmarks[i+side])
 if(fingers.some(p=>!p||(p.visibility??1)<.6||p.x<0||p.x>1||p.y<0||p.y>1))return null
 const [a,b]=fingers
 const dx=(a.x+b.x)*width/2-pose.points[3][0]
 const dy=(a.y+b.y)*height/2-pose.points[3][1]
 if(!Number.isFinite(dx+dy)||Math.hypot(dx,dy)>.38*pose.size)return null
 return [dx,dy]
}
function valid(f){
 return f?.points&&f.handOffset&&Number.isFinite(f.knee)&&!f.uncertain&&!hiddenLeg(f)&&
  (f.manual||!(f.legConfidence<.6))&&(!(f.wristConfidence<.6)||f.edited?.includes(3))
}

// Stop at the first hand crossing. Bending after it is expected, even when
// the moving knee later catches up with the hand in the side projection.
export function kneeOrder(path){
 const end=path[0]
 if(!valid(end)||!end.size||end.knee<150)return null
 const scale=end.size
 const elevation=f=>f.points[4][1]-f.points[5][1]
 let prev
 for(const f of path){
  if(!valid(f)||f.sideIndex!==end.sideIndex||f.dir!==end.dir||Math.abs(f.size/scale-1)>.25)return null
  const gap=f.dir*(f.points[3][0]+f.handOffset[0]-f.points[5][0])/scale
  const rise=(elevation(f)-elevation(end))/scale,bend=end.knee-f.knee
  const up=rise>=.06&&bend>=8
  const now={t:f.t,gap,rise,bend,up}
  if(!prev){
   if(gap>-.12)return null
   prev=now
   continue
  }
  const dt=f.t-prev.t
  if(dt<=0||dt>.18||Math.abs(gap-prev.gap)>.55||Math.abs(rise-prev.rise)>.28)return null
  // Confirm a rising knee over two samples. Allow for a near-simultaneous
  // crossing at 10 Hz by interpolating between the two measured hand gaps.
  if(prev.up&&up&&prev.gap<=-.05&&prev.t>end.t+.11){
   const lead=gap<0?dt:dt*(-prev.gap)/(gap-prev.gap)
   if(gap<-.025||lead>=.07){
    const peak=gap<-.04&&rise>prev.rise?now:prev
    const level=peak.bend>=18&&peak.rise>=.13&&peak.gap<=-.12?2:1
    return {level,t:peak.t,from:prev.t}
   }
  }
  if(gap>=0){
   if(up||prev.up||f.t<=end.t+.11)return null
   return {level:0,t:f.t}
  }
  prev=now
 }
 return null
}

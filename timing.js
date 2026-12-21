// Compare the projected catch angles at the same precision as the display.
// A positive margin indicates a miss. Preserve unrounded measurements for CSV.
export function catchMargins({shin,arm},live=false){
 const tilt=Math.sign(shin)*Math.round(Math.abs(shin))
 return {short:-10-tilt,over:tilt-(live?6:3),bent:160-Math.round(arm)}
}

// Signed trunk tilt is positive toward the flywheel. Early swing can be
// observed without an ankle if the knee is still clearly above the hip.
export const hiddenArm=f=>f.overlap&&!f.edited?.includes(2)
export const hiddenLeg=f=>f.overlap&&!f.manual
export function raisedThigh(f){
 if(!f.points||!f.size||hiddenLeg(f))return false
 if(!f.manual&&!(f.thighConfidence>=.7))return false
 const [,,,,hip,knee]=f.points
 const dx=(knee[0]-hip[0])*f.dir,dy=hip[1]-knee[1]
 const length=Math.hypot(dx,dy)
 return dx>.12*f.size&&dy>.3*f.size&&dy>.35*length&&length>.45*f.size&&length<1.45*f.size
}
export function swingLevel(f,startBody=f.startBody){
 if(!Number.isFinite(f.body)||hiddenLeg(f))return 0
 const opening=startBody-f.body
 if(f.uncertain){
  // Only a pronounced layback qualifies when the shin can't be measured.
  if(!raisedThigh(f)||f.body> -10||!(opening>15))return 0
  return f.body<= -17&&opening>=25?2:1
 }
 if(f.knee<115&&opening>15)return opening>=25?2:1
 if(f.knee<130&&f.body<= -10&&opening>15)return f.body<= -17?2:1
 return 0
}
export function sustainedSwing(frames,startBody){
 return frames.some((f,i)=>{
  if(!i)return false
  const prev=frames[i-1]
  return !(f.t-prev.t>.18)&&swingLevel(prev,startBody)>0&&swingLevel(f,startBody)>0
 })
}

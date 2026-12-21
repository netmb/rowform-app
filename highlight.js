import {catchMargins,swingLevel,hiddenArm,hiddenLeg} from './timing.js'
// The color levels are feedback bands, not an assessment of injury risk.
export const palette=['#58ff9b','#ffcf19','#ff3d4d']
export const edges=[[0,1,'head'],[1,2,'arm'],[2,3,'arm'],[1,4,'body'],[4,5,'knee'],[5,6,'shin']]
export const region={earlyKnees:'knee',shortRecovery:null,rush:null,arms:'arm',slide:'body',swing:'body',over:'shin',bent:'arm',legs:'knee',deep:'body',forward:'body',upright:'body',short:'shin',layback:'body',handle:'arm'}
const band=(miss,strong)=>miss>=strong?2:miss>0?1:0
export function severity(f,live=false){
 const r={head:0,body:0,arm:0,knee:0,shin:0}
 if(!f)return r
 const {phase,body,arm,shin,knee,startBody}=f.finishPose??f
 if(phase===0){
  r.body=band(Math.max((live?12:15)-body,body-(live?38:35)),9)
  const margins=catchMargins({shin,arm},live)
  r.shin=band(Math.max(margins.short,margins.over),6)
  r.arm=band(margins.bent,15)
 }else if(phase===1){
  if(!f.uncertain&&knee<120)r.arm=band(145-arm,15)
  r.body=f.slideLevel||swingLevel(f,startBody)
 }else if(phase===2){
  r.body=band(Math.max((live?-37:-35)-body,body+(live?7:10)),9)
  r.arm=!live&&arm===105?1:band(arm-(live?110:105),15)
  r.knee=band((live?152:155)-knee,15)
  r.shin=r.knee
 }else if(phase===3&&f.earlyKneeLevel){
  r.shin=r.knee=f.earlyKneeLevel
 }
 if(hiddenArm(f)||phase===1&&hiddenLeg(f))r.arm=0
 if(f.uncertain||hiddenLeg(f)){r.shin=0;r.knee=0}
 return r
}
export function jointLevels(levels){
 const joints=Array(7).fill(0)
 for(const [a,b,key] of edges){
  joints[a]=Math.max(joints[a],levels[key])
  joints[b]=Math.max(joints[b],levels[key])
 }
 return joints
}
// Draw only the pose at the flagged instant, without retaining video frames.
export function snapshot(points,levels,uncertain=false){
 if(!points)return ''
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
 const left=Math.min(...xs),top=Math.min(...ys)
 const w=Math.max(...xs)-left,h=Math.max(...ys)-top
 const u=Math.max(w,h)/100||1
 const joints=jointLevels(levels)
 const lines=edges.map(([a,b,key])=>'<line x1="'+xs[a]+'" y1="'+ys[a]+'" x2="'+xs[b]+'" y2="'+ys[b]+'" stroke="'+(uncertain&&b>=5?'#abb2bd':palette[levels[key]])+'" '+(uncertain&&b>=5?'stroke-dasharray="'+3*u+' '+3*u+'"':'')+' stroke-width="'+(levels[key]?4.6:2.2)*u+'"/>')
 const dots=points.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(i===0?5:2.4)*u+'" fill="'+(uncertain&&i>=5?'#abb2bd':joints[i]?palette[joints[i]]:'#fff')+'"/>')
 return '<svg viewBox="'+[left-7*u,top-7*u,w+14*u,h+14*u].join(' ')+'" stroke-linecap="round" aria-hidden="true">'+lines.join('')+dots.join('')+'</svg>'
}

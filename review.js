import {tr} from './language.js'
import {slideCue} from './slide.js'
import {recoveryCues,recoveryIssues} from './recovery.js'
import {hiddenArm,hiddenLeg} from './timing.js'
import {severity} from './highlight.js'
import {checks} from './motion.js'

// Same thresholds as the coloured lines. One instruction per deviation.
const hints={
 slide:[slideCue[1],'Schultern mitnehmen',slideCue[2]],
 upright:['Zu wenig Vorlage','Oberkörper weiter vor','Aus der Hüfte weiter nach vorn neigen.'],
 forward:['Zu viel Vorlage','Oberkörper aufrichten','In der Auslage aufrechter bleiben.'],
 deep:['Zu weit zurückgelehnt','Weniger zurücklehnen','Endzug aufrechter beenden.'],
 layback:['Zu wenig Rücklage','Leicht zurücklehnen','Im Endzug etwas weiter zurücklehnen.'],
 swing:['Rumpf zu früh offen','Erst die Beine','Vorlage beim Beindruck halten.'],
 arms:['Armzug zu früh','Arme länger strecken','Beim Beindruck die Arme lang lassen.'],
 over:['Zu weit vorgerollt','Früher stoppen','Mit senkrechten Schienbeinen stoppen.'],
 short:['Auslage zu kurz','Weiter vorrollen','Schienbeine bis zur Senkrechten bringen.'],
 bent:['Arme schon gebeugt','Arme strecken','Mit langen Armen beginnen.'],
 handle:['Armzug zu kurz','Griff näher heran','Griff zu den unteren Rippen ziehen.'],
 legs:['Knie noch gebeugt','Beine strecken','Beindruck zu Ende führen.']
}
export function findings(f,levels=severity(f)){
 if(!f?.points)return []
 const p=f.phase,items=[]
 function add(row,key,level){
  if(!level)return
  const [title,cue,action]=hints[key].map(tr)
  items.push({row,key,level,title,cue,action})
 }
 if(p===0){
  add(0,f.body<15?'upright':'forward',levels.body)
  add(1,f.shin>0?'over':'short',levels.shin)
  add(2,'bent',levels.arm)
 }else if(p===1){
  add(0,f.slideLevel?'slide':'swing',levels.body)
  add(2,'arms',levels.arm)
 }else if(p===2){
  add(0,f.body< -35?'deep':'layback',levels.body)
  add(3,'legs',levels.knee)
  add(2,'handle',levels.arm)
 }
 return items
}

export function recoveryFinding(key,r){
 const [,title,action]=recoveryCues[key].map(tr)
 if(key==='earlyKnees')return {key,title,action,level:r.kneeLevel,cue:tr('Erst Hände vor'),row:3}
 const level=key==='rush'?(r.speed>=1.9?2:1):(r.ratio<r.minimum-.35?2:1)
 return {key,title,action,level,cue:tr(key==='rush'?'Gleichmäßig anrollen':'Mehr Zeit zum Vorrollen')}
}
export function feedback(f,stroke,demo=false){
 const issues=findings(f),r=stroke?.recovery
 const rolling=f?.phase===3&&!demo
 const keys=rolling?recoveryIssues(r).filter(k=>k!=='earlyKnees'):[]
 const key=rolling&&f.earlyKneeLevel?'earlyKnees':keys.includes('rush')&&f.t>=r.lateAt?'rush':keys[0]
 const primary=key?recoveryFinding(key,r):issues[0]
 if(key==='earlyKnees')issues.push(primary)
 return {issues,r,rolling,key,primary}
}
const criteria=[
 [0,0,'Vorlage im Zielbereich'],[2,0,'Rücklage im Zielbereich'],
 [0,1,'Schienbeine fast senkrecht'],[2,3,'Beine gestreckt'],
 [0,2,'Arme lang'],[2,2,'Armwinkel im Zielbereich'],
 [1,'slide','Hüfte eilt nicht voraus'],[1,0,'Keine frühe Rumpföffnung'],[1,2,'Kein früher Armzug'],
 [3,'shortRecovery','Erholung lang genug'],[3,'rush','Kein Temposprung vor der Auslage'],
 [3,'earlyKnees','Hände zuerst vorbei']
]
// Sample the two reversals once. For timing, examine the whole drive,
// counting even a sustained deviation only once per stroke.
export function videoReport(frames,strokes){
 const rows=criteria.map(([phase,row,label])=>({phase,row,label:tr(label),good:[],misses:new Map(),total:0}))
 const byTime=new Map(frames.map(f=>[f.t,f]))
 const drives=strokes.map(()=>[])
 for(const f of frames)if(f.points&&f.phase===1)drives[f.stroke]?.push(f)
 const flags=strokes.map((s,i)=>{
  const phases=[byTime.get(s.times[0]),null,byTime.get(s.times[2])]
  const marks=[]
  const drive=drives[i].map(f=>({f,issues:findings(f)}))
  for(const entry of rows){
   const {phase,row}=entry
   let f=phases[phase],issue
   if(phase===3){
    const r=s.recovery
    if(r?.[row]==null)continue
    f=byTime.get(row==='earlyKnees'?r.kneeAt:row==='rush'?r.lateAt:s.times[3])
    if(f?.phase!==3)continue
    if(r[row])issue=recoveryFinding(row,r)
   }else if(row==='slide'){
    if(!s.slide)continue
    f=byTime.get(s.slide.t)
    if(f?.phase!==1)continue
    if(s.slide.level)issue=findings(f).find(a=>a.key==='slide')
   }else if(phase===1){
    const hit=drive.find(v=>v.issues.some(a=>a.row===row&&a.key!=='slide'))
    if(hit){
     f=hit.f
     issue=hit.issues.find(a=>a.row===row)
    }else{
     // Do not infer correct timing from a gap or an occluded leg.
     const observed=drive.filter(({f})=>!f.uncertain&&!hiddenLeg(f)&&(row===0||!hiddenArm(f))&&f.knee<120)
     if(observed.length<2||!observed.some((v,j)=>j&&v.f.t-observed[j-1].f.t<.15))continue
     f=observed[0].f
    }
   }else{
    if(!f?.points||f.phase!==phase||checks(f)[row][3]==null)continue
    issue=findings(f).find(a=>a.row===row)
   }
   entry.total++
   if(!issue){entry.good.push(f.t);continue}
   marks[phase]??={...issue,t:f.t}
   if(!entry.misses.has(issue.key))entry.misses.set(issue.key,{...issue,times:[]})
   entry.misses.get(issue.key).times.push(f.t)
  }
  return marks
 })
 const faults=[],strengths=[]
 for(const {phase,row,good,misses,total,label} of rows){
  for(const {title,times,action} of misses.values()){
   if(times.length>=2)faults.push({row,label:title,phase,times,total,action})
  }
  if(total>=3&&total>=strokes.length/2&&good.length/total>=.8)strengths.push({row,label,phase,times:good,total})
 }
 const rank=(a,b)=>b.times.length-a.times.length||a.total-b.total
 const ratios=strokes.map(s=>s.recovery?.ratio).filter(Number.isFinite).sort((a,b)=>a-b)
 const mid=Math.floor(ratios.length/2)
 const medianRatio=ratios.length?(ratios[mid]+ratios[Math.floor((ratios.length-1)/2)])/2:null
 return {rows,flags,medianRatio,faults:faults.sort(rank),strengths:strengths.sort(rank)}
}

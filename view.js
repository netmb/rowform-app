import {tr,decimalMark} from './language.js'
import {ratioText,rhythmText,speedText,decimal} from './recovery.js'
import {hiddenArm,hiddenLeg} from './timing.js'
import {feedback} from './review.js'
import {severity,palette,edges,jointLevels} from './highlight.js'
import {phases,checks} from './motion.js'
import {summary} from './pm.js'
export const $=id=>document.getElementById(id)
const shapes={
 bluetooth:'M6 6l12 12-6 5V1l6 5L6 18',
 camera:'M5 5h9q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 3-2ZM16 10l6-4v12l-6-4',
 upload:'M4 15v4q0 2 2 2h12q2 0 2-2v-4M12 16V3m-6 6 6-6 6 6',
 download:'M4 16v4h16v-4M12 3v13m-5-5 5 5 5-5',
 help:'M9 9a3 3 0 1 1 4.4 2.7Q12 12.5 12 14m0 3h.01',
 info:'M12 11v5m0-9v.4',
 close:'M6 6l12 12M6 18 18 6',
 pose:'M4 4h3M4 4v3m16-3h-3m3 0v3M4 20v-3m0 3h3m13 0h-3m3 0v-3M7 10h10m-5 0v4l-3 3m3-3 3 3M12 6v.8',
 play:'M6 4v16l13-8Z',pause:'M6 4h4v16H6zM15 4h4v16h-4z',
 prev:'M5 5v14M19 5 8 12l11 7z',next:'M19 5v14M5 5l11 7-11 7z',
 expand:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
 check:'M5 12l5 5L20 7',warn:'M12 5v9m0 4h.1',minus:'M6 12h12',
 bulb:'M9 18c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9ZM10 22h4',
 wave:'M1 14h5l4-11 4 18 4-11 2 4h3',
 shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6Z M8 12l3 3 5-6'
}
export const icon=k=>'<svg viewBox="0 0 24 24" fill="'+(['prev','next','play','pause'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(['info','help'].includes(k)?'<circle cx="12" cy="12" r="10"/>':'')+'<path d="'+shapes[k]+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(x=>x.outerHTML=icon(x.dataset.i))
const bodies=['M12 29 12 17 23 25 17 10 3 14','M12 29 19 20 30 25 27 9 10 13','M12 29 25 27 38 25 45 10 49 19 37 17','M12 29 24 24 36 25 29 10 12 14']
$('phases').innerHTML=phases.map((p,i)=>'<button><svg viewBox="0 0 56 38" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true"><path opacity=".6" stroke-width="1.5" d="M5 32h46M6 24l5 8"/><path d="'+bodies[i]+'"/><circle cx="'+[15,26,45,27][i]+'" cy="4.8" r="3.3" stroke="none" fill="currentColor"/></svg>'+p+'</button>').join('')
const diagrams=['M6 5 19 28h12M15 20a9 9 0 0 1 13 8','M11 30 14 6 29 18M13 16q5 1 8-4','M4 23 18 17 32 14M10 20q4-9 16-5','M29 23 8 9 12 31M16 14a9 9 0 0 1-6 5']
const art=diagrams.map((path,i)=>'<svg viewBox="0 0 36 36" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"><path stroke-dasharray="2 4" opacity=".6" d="'+['M19 28V4','M11 30V3','M4 23H32','M8 9v22'][i]+'"/><path d="'+path+'"/><circle cx="'+[19,14,18,8][i]+'" cy="'+[28,6,17,9][i]+'" r="3.2" fill="#191c1f"/></svg>')
const manual=[
 'Der obere Rücken wirkt gerundet. Prüfe, ob die Vorlage aus der Hüfte kommt. Der Oberkörperwinkel allein zeigt das nicht.',
 'Der Oberkörper ist schon aufrecht, die Knie sind noch gebeugt. Prüfe im Video, wann sich die Hüfte öffnet.',
 'Prüfe bei gestreckten Beinen die Rücklage. Bleiben die Schultern locker und die Handgelenke gerade?',
 'Die Vorlage wirkt stark. Führe erst die Hände vor, kippe dann aus der Hüfte und rolle anschließend an.'
]
export function showChecks(f,demo,stroke,marks=[]){
 const has=!!f?.points,p=f?.phase
 const {issues,r,rolling,key,primary}=feedback(f,stroke,demo)
 const rows=has?checks(f):[tr('Oberkörper'),tr('Schienbein'),tr('Ellenbogenwinkel'),tr('Kniewinkel')].map(k=>[k,tr('Keine Messung'),null,null])
 for(const {row,title} of issues){
  rows[row][1]=title
  rows[row][3]=false
 }
 $('rows').innerHTML=rows.map(([name,label,v,status],i)=>{
  const level=issues.find(a=>a.row===i)?.level
  const tone=level===2?'severe':level?'mild':''
  const state=status==null?'neutral':status?'ok':'warn '+tone
  return '<div class="metric '+tone+'">'+art[i]+'<div>'+name+'<small>'+label+'</small></div><b>'+(v==null?'–':Math.round(v)+'°')+'</b><span title="'+(status==null?tr('Ohne Bewertung'):status?tr('Im Richtbereich'):label)+'" class="'+state+'">'+icon(status==null?'minus':status?'check':'warn')+'</span></div>'
 }).join('')
 let title=tr('Technikhinweis'),advice=tr('Rücken lang halten.'),detail=''
 if(rolling){
  title=primary?.title??(r?tr('Schlagrhythmus'):tr('Vorrollen nicht auswertbar'))
  advice=primary?.action??(r?rhythmText(r):tr('Durchzug und nächste Auslage müssen sichtbar sein.'))
  if(r){
   const ratio=r.shortRecovery&&key!=='shortRecovery'?tr('Vorrollzeit zu kurz'):tr('Durchzug / Vorrollen')
   const speed=r.rush&&key!=='rush'?tr('Rolltempo steigt'):r.speed==null?tr('Rolltempo'):tr('Rolltempo vor der Auslage')
   detail='<span class="timingLine '+(r.shortRecovery?'miss':'')+'">'+ratio+'<b>'+ratioText(r)+'</b></span>'+
    '<span class="timingLine '+(r.rush?'miss':'')+'">'+speed+'<b>'+speedText(r)+'</b></span>'
   if(key==='earlyKnees')detail=tr('Die Hand ist noch hinter dem Knie.')+(r.shortRecovery?tr(' Auch die Vorrollzeit ist kurz.'):'')
   else{
    if(primary)detail+=rhythmText(r)+'<br>'
    detail+=tr('Hinweis unter 1 : ')+decimal(r.minimum)+tr(' bei ')+Math.round(r.rate)+tr(' S/min')
   }
  }
 }else if(primary){
  title=primary.title
  advice=primary.action
  if(primary.row===0&&p!==1){
   const angle=Math.abs(f.body)
   const value=Math.round(angle)
   const limit=p===0?'15–35°':'10–35°'
   const actual=f.body<0?tr('Rücklage'):tr('Vorlage')
   const goal=p===0?tr('Vorlage'):tr('Rücklage')
   const roundedBoundary=[10,15,35].includes(value)&&value!==angle
   detail=(roundedBoundary?angle.toFixed(1).replace('.',decimalMark):value)+'° '+actual+tr(' · Ziel ')+limit+(actual===goal?'':' '+goal)
  }else if(primary.key==='swing')detail=tr('Knie noch gebeugt')
  else if(primary.key==='slide')detail=tr('Der Sitz bewegt sich schneller nach hinten als Schultern und Griff.')
 }else if(!has)advice=tr('Gelenke nicht sichtbar. Kameraposition prüfen.')
 else if(p==null)advice=tr('Keine Schlagphase erkannt.')
 else if(f.uncertain||hiddenLeg(f))advice=tr('Beinpunkte prüfen oder korrigieren.')
 else if(demo){title=tr('Sichtprüfung');advice=tr(manual[p])}
 else if(p===3)advice=tr('Hände weg, in die Vorlage, dann anrollen.')
 else if(p===1)advice=tr('Beinstoß, Oberkörpereinsatz, Armzug.')
 else{title=phases[p];advice=tr('Bewertete Winkel im Zielbereich.')}
 $('tip').className=primary?(primary.level===2?'severe':'mild'):''
 $('tip').innerHTML='<strong>'+icon(primary?'warn':'bulb')+title+'</strong>'+advice+(detail?'<small>'+detail+'</small>':'')
 Array.from($('phases').children).forEach((el,i)=>{
  if(el.lastChild.nodeValue!==phases[i])el.lastChild.nodeValue=phases[i]
  el.classList.toggle('selected',p===i)
  el.setAttribute('aria-pressed',String(p===i))
  el.disabled=!demo&&stroke?.times[i]==null
  const mark=p===i?primary??(i===3?marks[i]:null):marks[i]
  el.classList.toggle('flagged',!!mark)
  el.title=mark?mark.title:phases[i]
  el.setAttribute('aria-label',phases[i]+(mark?' · '+mark.title:''))
 })
 return primary
}

export function showReport(report,count,jump){
 $('report').hidden=!count
 if(!count)return
 $('reportCount').textContent=count+tr(count===1?' Schlag':' Schläge')
 function link({label,times,total,phase,action,context=phases[phase]}){
  const button=document.createElement('button')
  button.className='result'
  button.innerHTML='<span>'+label+' <small>· '+context+'</small></span><b>'+times.length+tr(' von ')+total+'</b>'+icon('play')
  button.title=(action?action+' ':'')+tr('Zum Beispiel im Video')
  let pos=0
  button.onclick=()=>jump(times[pos++%times.length])
  return button
 }
 function fill(id,items,fallback){
  const container=$(id)
  container.replaceChildren(...items.slice(0,2).map(link))
  if(!items.length)container.textContent=fallback
 }
 const formFaults=report.faults.filter(a=>a.phase!==3&&a.row!=='slide'),formStrengths=report.strengths.filter(a=>a.phase!==3&&a.row!=='slide')
 fill('faults',formFaults,count<2?tr('Für Wiederholungen braucht es mehrere Schläge.'):tr('Keine weiteren wiederholten Fehler.'))
 fill('strengths',formStrengths,count<3?tr('Ab drei auswertbaren Schlägen.'):tr('Noch keine verlässliche Stärke im Ruderschlag.'))
 const slide=report.rows.find(e=>e.row==='slide')
 const hit=slide.misses.get('slide')
 if(slide.total){
  const button=link({...slide,label:hit?.title??slide.label,times:hit?.times??slide.good,
   context:phases[1],action:hit?.action})
  button.classList.toggle('miss',!!hit)
  $('slideReport').replaceChildren(button)
 }else $('slideReport').textContent=tr('Sitz und Schultern · nicht auswertbar')
 $('rhythmTitle').textContent=tr('Vorrollen')+(report.medianRatio==null?'':tr(' · Durchzug / Vorrollen im Median 1 : ')+decimal(report.medianRatio))
 const rhythm=$('rhythmReport')
 rhythm.replaceChildren()
 for(const {row,label,total,good,misses} of report.rows.filter(e=>e.phase===3)){
  const hit=misses.get(row)
  const name=row==='earlyKnees'?tr('Hände und Knie'):row==='rush'?tr('Rolltempo'):tr('Vorrollzeit')
  if(!total){
   const text=document.createElement('span')
   text.textContent=name+tr(' · nicht messbar')
   rhythm.append(text)
   continue
  }
  const context=row==='earlyKnees'&&total<count?(count-total)+tr(' unklar'):tr('Vorrollen')
  const button=link({label:hit?.title??(row==='rush'?tr('Gleichmäßiges Vorrollen'):label),phase:3,context,
   times:hit?.times??good,total,action:hit?.action})
  button.classList.toggle('miss',!!hit)
  if(row==='earlyKnees'){
   button.classList.add('kneeOrder')
   if(total<count)button.querySelector('b').textContent=(hit?.times??good).length+tr(' von ')+total+tr(' messbaren Schlägen')
  }
  rhythm.append(button)
 }
 $('more').querySelector('summary').textContent=tr('Alle Ergebnisse')+(formFaults.length>2?' · '+(formFaults.length-2)+tr(' weitere Fehlermuster'):'')
 const details=$('breakdown')
 details.innerHTML=`<p>${tr("Wähle eine Zeile für das nächste Videobeispiel. Pro Merkmal zählen nur auswertbare Schläge. Zwei Treffer gelten als Wiederholung. Eine Stärke erfordert 80 % im Zielbereich und Messwerte für mindestens drei und mindestens die Hälfte aller Schläge.")}</p>`
 for(const {phase,label,good,misses,total} of report.rows){
  const group=document.createElement('div')
  if(good.length)group.append(link({phase,label,times:good,total}))
  for(const {title,times,action} of misses.values()){
   const button=link({phase,label:title,times,total,action})
   button.classList.add('miss')
   group.append(button)
  }
  if(!total)group.textContent=phases[phase]+' · '+label+tr(' – nicht auswertbar')
  details.append(group)
 }
}
const lime='#bdff45'
export function draw(source,f,demo,visible,target=$('screen'),nativeSize){
 const ctx=target.getContext('2d')
 const p=f?.phase,w=demo?836:nativeSize?.[0]??source.videoWidth,h=demo?470:nativeSize?.[1]??source.videoHeight
 if(!w||!h)return
 ctx.setTransform(target.width/836,0,0,target.height/470,0,0)
 ctx.fillStyle='black';ctx.fillRect(0,0,836,470)
 const r=Math.min(836/w,470/h),dx=(836-w*r)/2,dy=(470-h*r)/2
 ctx.drawImage(source,demo?p%2*836:0,demo&&p>1?471:0,nativeSize?source.width:w,nativeSize?source.height:h,dx,dy,w*r,h*r)
 if(!visible||!f?.points)return
 const points=f.points.map(([x,y])=>[x*r+dx,y*r+dy])
 const [,s,,,hip,knee,ankle]=points
 const levels=severity(f,target===$('monitor')),joints=jointLevels(levels)
 const estimated=hiddenLeg(f)
 ctx.lineCap=ctx.lineJoin='round'
 function line(ps,color,width){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath()
  ps.forEach(([x,y])=>ctx.lineTo(x,y));ctx.stroke()
 }
 ctx.setLineDash([6,6])
 for(const [x,y] of (f.uncertain?[hip]:[hip,ankle]))line([[x,y],[x,y-f.size*r*1.22]],'#ffffffdf',1.8)
 ctx.setLineDash([])
 // Restore the catch angle if the hip outruns the shoulders in the drive.
 if(levels.body&&(p===0||p===2||f.slideLevel)&&target!==$('monitor')){
  const rad=(p===1?f.slideReference:p===0?25:-22.5)*Math.PI/180
  const goal=[hip[0]+f.dir*f.size*r*Math.sin(rad),hip[1]-f.size*r*Math.cos(rad)]
  const ink='#0b1c21',cyan='#79f4ff'
  ctx.setLineDash([7,6])
  line([hip,goal],ink,5);line([hip,goal],cyan,2.7)
  ctx.setLineDash([])
  const angle=Math.atan2(goal[1]-s[1],goal[0]-s[0])
  const at=(d,a=0)=>[goal[0]-d*Math.cos(angle+a),goal[1]-d*Math.sin(angle+a)]
  if(Math.hypot(s[0]-goal[0],s[1]-goal[1])>20){
   for(const [color,width] of [[ink,6],[cyan,3]]){
    line([s,goal],color,width)
    line([at(10,-.58),goal,at(10,.58)],color,width)
   }
  }
 }
 if(p===3&&f.earlyKneeLevel&&f.handOffset){
  const [x,y]=points[3].map((v,i)=>v+f.handOffset[i]*r)
  const goal=knee[0]+f.dir*22
  for(const [ink,width] of [['#0c1820',6],['#79f4ff',3]]){
   line([[x,y],[goal,y]],ink,width)
   line([[goal-f.dir*9,y-7],[goal,y],[goal-f.dir*9,y+7]],ink,width)
   ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.stroke()
  }
 }
 for(const [a,b,key] of edges){
  const level=levels[key],path=[points[a],points[b]]
  if((f.uncertain||estimated)&&b>=5||hiddenArm(f)&&(b===2||b===3)){
   ctx.setLineDash([6,6]);line(path,'#17191ccc',7);line(path,'#d7dce4',3.5);ctx.setLineDash([]);continue
  }
  line(path,'#08110dcc',level?10:6)
  line(path,palette[level],level?6.5:3.5)
 }
 for(const [i,[x,y]] of points.entries()){
  ctx.beginPath();ctx.arc(x,y,joints[i]?7:6,0,Math.PI*2);ctx.strokeStyle='#1b2415';ctx.lineWidth=5;ctx.stroke()
  ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle=i>=5&&(f.uncertain||estimated)||i===2&&hiddenArm(f)?'#aab2bc':palette[joints[i]];ctx.lineWidth=joints[i]?4:2.5;ctx.stroke()
 }
 for(const [a,b,v,offset,level] of [[hip,s,f.body,-f.dir,levels.body],[ankle,knee,f.shin,f.dir,levels.shin]]){
  if(f.uncertain&&a===ankle)continue
  const approximate=estimated&&a===ankle,color=approximate?'#d7dce4':palette[level]
  const rad=Math.min(55,f.size*r*.36),ang=Math.atan2(b[1]-a[1],b[0]-a[0])
  ctx.beginPath();ctx.arc(...a,rad,-Math.PI/2,ang,ang<-Math.PI/2);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke()
  const label=(approximate?'≈':'')+Math.round(Math.abs(v))+'°'
  ctx.font='650 16px Inter, sans-serif';ctx.textAlign='center'
  const width=ctx.measureText(label).width+18,x=Math.max(32,Math.min(804,(a[0]+b[0])/2+offset*(width/2+Math.abs(a[0]-b[0])/2+15))),y=(a[1]+b[1])/2
  ctx.beginPath();ctx.roundRect(x-width/2,y-14,width,28,6);ctx.fillStyle='#101410ed';ctx.fill()
  ctx.fillStyle=color;ctx.fillText(label,x,y+5.5)
 }
}
export const demoStats={curve:[0,2,7,17,29,44,56,65,72,78,84,89,93,96,98,100,99,97,96,93,88,83,79,75,71,68,61,55,49,41,31,21,13,6,2,0],rate:24,pace:118.4,watts:211,peak:521,length:1.34,drive:.92}
export function graph(data,label){
 $('pmSource').textContent=label
 const {curve,rate,pace,watts,peak,length,drive}=data
 const max=curve?.length?Math.max(...curve):0
 if(max){
  const points=curve.map((v,i)=>[40+530*i/(curve.length-1),128-v/max*116])
  const path='M'+points.map(pair=>pair.join(',')).join(' L')
  const [x,y]=points[curve.indexOf(max)]
  $('graph').innerHTML='<svg viewBox="0 0 590 160" font-size="13" fill="#a4a9af"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#baff48" stop-opacity=".28"/><stop offset="1" stop-color="#baff48" stop-opacity=".01"/></linearGradient></defs>'+[0,50,100].map(v=>'<text x="0" y="'+(132-v*1.16)+'">'+v+'%</text><path d="M40 '+(128-v*1.16)+'h530" stroke="#42474b" stroke-dasharray="4 5"/>').join('')+'<path fill="url(#fade)" d="'+path+' L570 128H40Z"/><path d="'+path+'" stroke="'+lime+'" stroke-width="3" stroke-linejoin="round" fill="none"/><circle cx="'+x+'" cy="'+y+'" r="5" stroke="#151a10" stroke-width="2" fill="'+lime+`"/><text x="40" y="152">${tr("Durchzugsbeginn")}</text><text x="570" y="152" text-anchor="end">${tr("Durchzugsende")}</text></svg>`
 }else $('graph').textContent=label==='Video'?tr('Für eine Kraftkurve verbinde den PM5 vor der Kameraaufnahme.'):label.includes(tr('ohne Kurve'))?tr('Dieser PM5 liefert keine Kraftkurve.'):tr('Noch keine Kraftkurve empfangen.')
 $('insight').textContent=max?summary(curve):''
 const split=pace?Math.floor(pace/60)+':'+(pace%60).toFixed(1).padStart(4,'0').replace('.',decimalMark):null
 $('stats').innerHTML=[[tr('Schlagfrequenz'),rate,tr('S/min')],['Pace',split,'/500 m'],[tr('Leistung'),watts,'W'],[tr('Spitzenkraft'),peak,'N'],[tr('Durchzugslänge'),length?.toFixed(2),'m'],[tr('Durchzug'),drive?.toFixed(2),'s']].map(([name,value,unit])=>'<div><small>'+name+'</small><b>'+(value==null?'–':String(value).replace('.',decimalMark))+' <em>'+unit+'</em></b></div>').join('')
}

// Burn the same primary instruction as the player into the video, without controls.
export function drawMovie(canvas,source,f,stroke,t){
 draw(source,f,false,true,canvas)
 const ctx=canvas.getContext('2d')
 const issue=feedback(f,stroke).primary
 const label=issue?.cue??(!f?tr('Nicht analysiert'):!f.points?tr('Keine Messung'):f.uncertain?tr('Kniewinkel unsicher'):f.overlap?tr('Knie verdeckt'):null)
 function badge(text,y,color,size){
  ctx.textAlign='left'
  ctx.font='700 '+size+'px Inter, sans-serif'
  const w=ctx.measureText(text).width+28,h=size+18
  ctx.fillStyle='#0b0d0ff2'
  ctx.beginPath();ctx.roundRect(18,y,w,h,8);ctx.fill()
  ctx.fillStyle=color
  if(size>16)ctx.fillRect(18,y+5,4,h-10)
  ctx.fillText(text,32,y+size+5)
 }
 if(label)badge(label,18,issue?(issue.level===2?'#ff8089':'#ffcf32'):'#fff',22)
 badge((stroke?tr('Schlag ')+(f.stroke+1)+' · '+phases[f.phase]+' · ':'')+t,417,'#fff',14)
}

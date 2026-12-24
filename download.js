import {tr,decimalMark,language} from './language.js'
import {phases} from './motion.js'
import {decimal} from './recovery.js'

export function precise(t){
 const ticks=Math.round(t*10),seconds=Math.floor(ticks/10)
 const pad=n=>String(n).padStart(2,'0')
 return (seconds>=3600?Math.floor(seconds/3600)+':'+pad(Math.floor(seconds/60)%60):Math.floor(seconds/60))+':'+pad(seconds%60)+decimalMark+ticks%10
}

const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
export function reportHTML({name,duration,ranges,strokes,byTick,report}){
 const {faults,strengths,rows,medianRatio}=report
 const sections=ranges.map(([a,b])=>precise(a/10)+' – '+precise(Math.min(duration,b/10))).join(' · ')
 const notes=strokes.map(()=>[])
 const measured=strokes.map(()=>0)
 function log(t,title){
  const i=byTick.get(Math.round(t*10))?.stroke
  if(!notes[i])return
  measured[i]++
  if(title)notes[i].push({t,title})
 }
 for(const row of rows){
  for(const t of row.good)log(t)
  for(const {title,times} of row.misses.values())for(const t of times)log(t,title)
 }
 const list=(items,empty)=>items.length?'<ul>'+items.map(({label,times,total,phase,action})=>
  '<li><b>'+label+' · '+times.length+tr(' von ')+total+'</b> · '+phases[phase]+(action?'<br>'+action:'')+'</li>').join('')+'</ul>':empty
 const checks=rows.map(({phase,label,total,good,misses})=>'<tr><td>'+phases[phase]+'</td><td>'+label+'</td><td>'+
  (total?good.length+tr(' von ')+total:'–')+'</td><td>'+([...misses.values()].map(({title,times,action})=>title+' ('+times.length+') · '+action).join('<br>')||(total?'–':tr('Nicht messbar')))+'</td></tr>').join('')
 const details=strokes.map((s,i)=>'<tr><td>'+(i+1)+'</td><td>'+precise(s.times[0])+'</td><td>'+measured[i]+' / '+rows.length+'</td><td>'+
  (notes[i].sort((a,b)=>a.t-b.t).map(({title,t})=>precise(t)+' · '+title).join('<br>')||(measured[i]?tr('Keine Auffälligkeit gemessen'):tr('Keine Messung')))+'</td></tr>').join('')
 return `<!doctype html><html lang="${language}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="referrer" content="no-referrer">
<title>${tr("RowForm · Analysebericht")}</title><style>
body{max-width:900px;margin:auto;padding:4%;font:16px/1.5 system-ui;color:#192329;overflow-wrap:anywhere}
header{border-top:6px solid #89bc31}h1{margin:.5em 0 0;letter-spacing:-.04em}h2{font-size:1.2em;margin-bottom:.3em;break-after:avoid}
p,small{color:#49565b}ul{padding-left:1.2em;margin:0}li{margin:.4em 0;break-inside:avoid}
table{width:100%;text-align:left;border-collapse:collapse;font-size:.92em;font-variant-numeric:tabular-nums}
td,th{border-bottom:1px solid #cdd6d8;vertical-align:top;padding:.45em}tr{break-inside:avoid}th{background:#edf3e6}
@media(max-width:600px){table{font-size:.77em}td,th{padding:.3em}}@media print{body{padding:0;font-size:10pt}}</style>
<header><h1>${tr("RowForm · Technikanalyse")}</h1><b>${escape(name)} · ${precise(duration)} · ${strokes.length} ${strokes.length===1?tr('Schlag'):tr('Schläge')}</b></header>
<p>${tr("Analysierte Abschnitte")}<br>${sections}</p>
${medianRatio==null?'':`<p>${tr("Durchzug zu Vorrollen im Median")} <b>${tr("1 zu")} `+decimal(medianRatio)+'</b></p>'}
<h2 style="color:#964000">${tr("Wiederkehrende Fehler")}</h2>${list(faults,strokes.length<2?tr('Zu wenige Schläge für Wiederholungen.'):tr('Keine wiederkehrenden Fehler gemessen.'))}
<h2 style="color:#367017">${tr("Das läuft gut")}</h2>${list(strengths,tr('Keine ausreichend belegte Stärke.'))}
<h2>${tr("Alle Technikmerkmale")}</h2><p>${tr("Gezählt werden nur auswertbare Schläge. Ein Fehler gilt ab zwei Schlägen als wiederkehrend. Eine Stärke setzt mindestens 80 % im Zielbereich und Messwerte für mindestens drei und mindestens die Hälfte der Schläge voraus.")}</p>
<table><thead><tr><th>Phase</th><th>${tr("Merkmal")}</th><th>${tr("Im Ziel")}</th><th>${tr("Abweichungen und Hinweise")}</th></tr></thead><tbody>${checks}</tbody></table>
<h2>${tr("Schläge im Originalvideo")}</h2>${details?`<table><thead><tr><th>${tr("Nr.")}</th><th>${tr("Auslage")}</th><th>${tr("Messbar")}</th><th>${tr("Zeit und Befund")}</th></tr></thead><tbody>`+details+'</tbody></table>':tr('Kein vollständiger Schlag erkannt.')}
<p>${tr("Alle Zeitmarken beziehen sich auf das Original. Winkel und Gelenkpositionen sind Schätzungen aus der Seitenansicht.")}</p></html>`
}

export const canRenderFrames=()=>!!(globalThis.VideoEncoder&&globalThis.VideoFrame)
export function movieFormat(){
 if(canRenderFrames())return 'video/mp4'
 if(!globalThis.MediaRecorder||!globalThis.HTMLCanvasElement?.prototype.captureStream)return
 return ['video/mp4','video/mp4;codecs=avc1.42E01F','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
}

// Splice only on the output clock. All overlays stay on the original timeline.
export function moviePlan(duration,ranges){
 let length=0
 const sections=(ranges??[[0,duration*10]]).map(([a,b])=>{
  const offset=length
  length+=Math.min(duration,b/10)-a/10
  return {start:a/10,offset}
 })
 return {length,sourceTime(t){
  const part=sections.findLast(s=>s.offset<=t+1e-8)
  return part.start+Math.max(0,t-part.offset)
 }}
}
// Feed the encoder explicit timestamps. Safari can suspend canvas capture
// while the muted player clock continues to run.
async function exportMP4({url,canvas,signal,paint,plan}){
 const {Output,Mp4OutputFormat,BufferTarget,CanvasSource}=await import('./lib/mediabunny.min.mjs')
 const movie=new Output({format:new Mp4OutputFormat(),target:new BufferTarget()})
 const track=new CanvasSource(canvas,{codec:'avc',bitrate:4000000})
 const {length:duration,sourceTime}=plan
 const fps=25
 movie.addVideoTrack(track,{frameRate:fps})
 const input=document.createElement('video')
 input.preload='auto'
 input.muted=true
 input.playsInline=true
 const wait=(event,run)=>new Promise((resolve,reject)=>{
  signal.throwIfAborted()
  const finish=err=>{
   clearTimeout(timeout)
   input['on'+event]=input.onerror=signal.onabort=null
   if(err)reject(err)
   else resolve()
  }
  const fail=()=>finish(Error(tr('Videobild fehlt')))
  const timeout=setTimeout(fail,15000)
  input['on'+event]=()=>finish()
  input.onerror=fail
  signal.onabort=()=>finish(signal.reason)
  run()
 })
 try{
  await wait('loadeddata',()=>{input.src=url})
  await movie.start()
  for(let i=0;i<Math.ceil(duration*fps-1e-8);i++){
   const t=i/fps
   signal.throwIfAborted()
   const original=sourceTime(t)
   if(original>0)await wait('seeked',()=>{input.currentTime=original})
   paint(input,original,t)
   await track.add(t,Math.min(1/fps,duration-t))
  }
  await movie.finalize()
  return new Blob([movie.target.buffer],{type:'video/mp4'})
 }finally{
  input.removeAttribute('src')
  input.load()
  if(movie.state==='started')await movie.cancel()
 }
}
export async function encodeMovie(options){
 const {url,canvas,format,signal,paint}=options
 if(canRenderFrames())return exportMP4(options)
 const input=document.createElement('video')
 input.muted=true
 input.playsInline=true
 const stream=canvas.captureStream(30)
 let recorder,timer,watchdog
 const pieces=[]
 try{
  // Keep the muted source in the visible preview area. WebKit can suspend
  // a detached video immediately after its first decoded picture.
  canvas.before(input)
  recorder=new MediaRecorder(stream,{mimeType:format,videoBitsPerSecond:4000000})
  await new Promise((resolve,reject)=>{
   const fail=()=>reject(Error(tr('Videoexport fehlgeschlagen. Bitte erneut versuchen.')))
   signal.onabort=()=>reject(signal.reason)
   input.onerror=recorder.onerror=fail
   recorder.ondataavailable=e=>{if(e.data.size)pieces.push(e.data)}
   recorder.onstop=()=>input.ended&&pieces.length?resolve():fail()
   input.onended=()=>{if(recorder.state==='recording')recorder.stop()}
   let last=-1
   const timeout=()=>{clearTimeout(watchdog);watchdog=setTimeout(fail,20000)}
   function update(){
    if(input.ended||signal.aborted)return
    if(input.readyState>=2&&input.currentTime!==last){
     last=input.currentTime
     timeout()
     try{paint(input,last)}catch(e){reject(e);return}
    }
    // Safari can stop requestAnimationFrame while continuing media playback.
    timer=setTimeout(update,1000/30)
   }
   input.onplaying=()=>{
    if(recorder.state!=='inactive'||input.ended)return
    try{recorder.start(1000);update()}catch(e){reject(e)}
   }
   timeout()
   input.src=url
   input.play().catch(fail)
  })
  return new Blob(pieces,{type:recorder.mimeType||format})
 }finally{
  clearTimeout(timer)
  clearTimeout(watchdog)
  signal.onabort=null
  input.onerror=input.onended=input.onplaying=null
  if(recorder){
   recorder.ondataavailable=recorder.onstop=recorder.onerror=null
   if(recorder.state!=='inactive')recorder.stop()
  }
  stream.getTracks().forEach(track=>track.stop())
  input.pause()
  input.remove()
  input.removeAttribute('src')
  input.load()
 }
}

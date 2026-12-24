import {tr,decimalMark,language,onLanguage} from './language.js'
import {precise,reportHTML,movieFormat,encodeMovie,moviePlan,canRenderFrames} from './download.js'
import {recall,remember,rememberPosition,forget,matches} from './session.js'
import {plan,around,missing,ticks,indexFrames,atTime} from './windows.js'
import {useDecoder,openDecoder,scanGuard,scanWarning,StalledScan} from './video.js'
import {recoveryCues,ratioText,speedText} from './recovery.js'
import {hiddenArm,hiddenLeg} from './timing.js'
import {videoReport,instruction} from './review.js'
import {snapshot,region,severity} from './highlight.js'
import {tracker,stabilize} from './tracking.js'
import {editPoints} from './edit.js'
import {measure,samples,phases} from './motion.js'
import {liveCoach,cues,speechPolicy} from './coach.js'
import {coachAudio,voices} from './voice.js'
import {connect} from './pm.js'
import {$,icon,showChecks,showReport,draw,drawMovie,graph,demoStats} from './view.js'
const video=$('video'),photo=new Image(),time=$('time'),modal=$('modal'),rec=$('rec'),live=$('live')
const demoFrames=samples.map((pts,phase)=>({...measure(pts),phase,startBody:measure(samples[0]).body}))
let restored=null,requestedTime=null
let clipFile,sampled=false,ranges=[],byTick=new Map()
let lastGraph, lastStroke, flags=[]
let demo=true,index=0,visible=true,active=false,timer,rate=1,frames=[],strokes=[],duration=0,clipURL,recorded,job=0
let showDemoCurve=false
let pm=null,latest={},history=[],capture=null,model,stream,recorder,recTimer
const message=text=>{$('message').hidden=!text;$('message').textContent=text}
function popup(title,html){
 $('modalTitle').textContent=title;$('content').innerHTML=html
 if(!modal.open)modal.showModal()
}
$('close').onclick=()=>modal.close()
$('help').onclick=$('guide').onclick=()=>popup(tr('Aufnahmehilfe'),`
<p><strong>${tr("1 · Kamera aufstellen")}</strong><br>${tr("Seitlich im rechten Winkel zum RowErg, ungefähr auf Hüfthöhe und waagerecht. Filme im Querformat. Kopf, Hände und Füße müssen den ganzen Schlag über sichtbar bleiben.")}</p>
<p><strong>${tr("2 · Aufnehmen")}</strong><br>${tr("Wähle „Live-Kamera“ oder öffne ein vorhandenes Video. Im Live-Coach kannst du die Kamera auswählen und dich auch ohne Aufnahme kontrollieren. Nach dem ersten erkannten Schlag erscheint automatisch die Fokusansicht. Mit „Kamerabild“ kommst du zurück. Filme bei gutem Licht mehrere vollständige Schläge. Für die Kraftkurve zuerst einen kompatiblen PM5 verbinden.")}</p>
<p><strong>${tr("Sprachhinweise")}</strong><br>${tr("Der Coach gibt nach dem Endzug ein kurzes Kommando. Das Vorrollen gehört zum vorherigen Durchzug und wird mit der nächsten Auslage vollständig messbar. Bei mehreren Fehlern wechseln sich Hinweise zu Haltung und Rhythmus ab. Standardmäßig hörst du ihn beim zweiten gleichen Fehler in Folge, danach frühestens nach acht Sekunden. Du kannst jeden auffälligen Schlag ansagen lassen oder den Ton abschalten. „Probehören“ spielt den sichtbaren Hinweis auch bei ausgeschaltetem Ton ab. Die Live-Auswertung lässt bei den Winkeln etwas Spielraum für Messrauschen. „Im Zielbereich“ bezieht sich nur auf die erkannten Merkmale.")}</p>
<p><strong>${tr("Stimmen")}</strong><br>${tr("Die deutschen Ansagen wurden mit")} <a href="https://hades32sbot.github.io/tiny-kartoffel/" target="_blank" rel="noopener noreferrer">Tiny Kartoffel</a> ${tr("vorab erzeugt. Modell Kartoffel-TinyVoca-v0.1 von Sebastian Bodza,")} <a href="audio/NOTICE.txt" target="_blank" rel="noopener noreferrer">${tr("CC BY 4.0 und Details")}</a>. ${tr('Englische Ansagen mit')} <a href="https://huggingface.co/hexgrad/Kokoro-82M" target="_blank" rel="noopener noreferrer">Kokoro-82M</a> (Heart, Emma, Michael).</p>
<p><strong>${tr("EXR auf dem Apple TV")}</strong><br>${tr("Lass den PM5 mit EXR verbunden und nutze RowForm für das Kamerabild. Auf einem kompatiblen Mac kannst du das seitlich aufgestellte iPhone als")} <a href="https://support.apple.com/de-de/102546" target="_blank" rel="noopener noreferrer">${tr("Integrationskamera")}</a> ${tr("wählen. Deaktiviere den Folgemodus, damit deine Perspektive gleich bleibt. Die Kraftkurve erfordert eine eigene PM5-Verbindung.")}</p>
<p><strong>${tr("Lange Videos")}</strong><br>${tr("Bis zwei Minuten prüft RowForm das ganze Video. Bei längeren Aufnahmen analysiert es automatisch 3 bis 12 gleichmäßig verteilte Stichproben von je 15 Sekunden. Die grünen Stellen auf der Zeitleiste sind analysiert. Bewege den Regler und wähle „30 s analysieren“, um rund um die aktuelle Stelle weitere Schläge zu prüfen. Übersicht und CSV enthalten nur geprüfte Abschnitte. Das Video bleibt auf deinem Gerät.")}</p>
<p><strong>${tr("3 · Schläge vergleichen")}</strong><br>${tr("Die Videoanalyse oben zeigt wiederkehrende Fehler und Stärken. Wähle eine Zeile, um bei jedem Klick zum nächsten Beispiel zu springen. Unter „Alle Ergebnisse“ findest du auch einzelne Abweichungen. Bei voreilendem Sitz oder zu frühem Oberkörpereinsatz springt „Durchzug“ zur auffälligen Stelle. Nutze die Einzelschritte oder Zeitlupe, um den Ablauf zu prüfen. Der Tab merkt sich die Messwerte des zuletzt geöffneten Videos, soweit der Browser es erlaubt. Nach dem Neuladen bleiben die Ergebnisse verfügbar. Ziehe die Originaldatei auf den Hinweis oder wähle „Video verbinden“, um an derselben Stelle weiterzumachen. „Zur Demo“ löscht die Sicherung.")}</p>
<p><strong>4 · Downloads</strong><br>${tr("Sichere Kameraaufnahmen vor dem Verlassen der Seite. Unter „Downloads“ findest du das Original, die Messwerte als CSV und einen druckbaren HTML-Bericht. Für ein Video mit eingeblendeten Hinweisen starte die Erstellung und lass den Tab geöffnet. Speichere die fertige Kopie mit „Video mit Overlay herunterladen“.")}</p>
<p>${tr("Die Videoanalyse läuft lokal im Browser.")} <a href="lib/LICENSE-Mediabunny.txt" target="_blank" rel="noopener noreferrer">Mediabunny 1.66.8 · MPL 2.0</a> · <a href="https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz" target="_blank" rel="noopener noreferrer">${tr("Quellcode")}</a></p>
<p>${tr("Die vier KI-Bilder zeigen mögliche Fehler. Die Punkte stammen aus der automatischen Einzelbilderkennung mit MediaPipe. Zu diesen Bildern gehören keine echten Kraftmessungen.")}</p>
<p><a target="_blank" rel="noopener noreferrer" href="https://www.concept2.com/training/rowing-technique">${tr("Technikvideo von Concept2")}</a></p>`)
$('explain').onclick=()=>popup(tr('Winkel und Richtwerte'),`
<p>${tr("Am Körper zeigen gelbe Linien eine leichte, rote eine deutliche Abweichung. Grün bedeutet, dass gerade keine Abweichung markiert ist. Die Linien reagieren auf die erkannte Phase. Der türkise Pfeil zeigt die Korrekturrichtung, die gestrichelte türkise Linie eine mögliche Haltung im Zielbereich. Die farbige Skizze im Fokus zeigt den auffälligen Moment des letzten Schlags.")}</p>
<p>${tr("Grau gestrichelte Beine sind unsicher. Du kannst im eigenen Video mit „Punkte korrigieren“ alle sieben Körperpunkte für das aktuelle Bild verschieben. „Automatik“ stellt den ursprünglichen Wert wieder her. Im Durchzug prüft die App, ob sich der Oberkörper bei noch stark gebeugten Knien zu früh öffnet. Bei unsicherem Knöchel nutzt sie eine deutliche Rücklage und ein klar erkennbares, hoch stehendes Knie. Ein Haken zeigt den groben Richtbereich der App, ein Ausrufezeichen eine Abweichung. Ein Strich steht für einen Messwert ohne Bewertung. Die Grenzen sind Faustregeln der App. Je nach Körperbau können andere Winkel passen.")}</p>
<p><strong>${tr("Oberkörper")}</strong><br>${tr("Hüfte bis Schulter gegen die Senkrechte. Bei Blick nach links entspricht die Vorlage etwa 11 Uhr (hier 15–35°), die Rücklage etwa 1 Uhr (10–35°). Bei Blick nach rechts ist es umgekehrt. Die Uhr dient als Merkhilfe.")}</p>
<p><strong>${tr("Schienbein")}</strong><br>${tr("Die Linie vom Knöchel zum Knie sollte in der Auslage möglichst senkrecht stehen. RowForm toleriert bis zu 10° Neigung zum Rollsitz. Zum Schwungrad sind es 3° im Video und 6° im Live-Coach. Für Schienbein und Arm in der Auslage gelten die angezeigten, gerundeten Gradwerte.")}</p>
<p><strong>${tr("Arme und Beine")}</strong><br>${tr("In der Auslage gelten die Arme ab 160° als lang. Je nach Perspektive und erkannter Ellenbogenposition kann der Messwert auch bei gestrecktem Arm unter 180° liegen. Im Endzug prüft die App auf gebeugte Arme und gestreckte Beine.")}</p>
<p><strong>${tr("Sitz eilt voraus · Shooting the slide")}</strong><br>${tr("Beim Beinstoß eilt der Sitz den Schultern und dem Griff voraus. Die Vorlage nimmt dadurch zu. RowForm vergleicht dazu Hüfte, Schulter und Handgelenk in mindestens zwei aufeinanderfolgenden Bildern. Der Pfeil zeigt, wo die Schulter bei gleichbleibender Vorlage wäre.")}</p>
<p><strong>${tr("Knie kommen zu früh hoch")}</strong><br>${tr("Beim Vorrollen sollen die Hände erst über die Knie hinaus. Die App schätzt die Griffposition anhand von Zeigefinger und kleinem Finger auf der Kameraseite. Steigt das Knie, während die Hand noch dahinter ist, zeigen die farbigen Beinlinien die Stelle. Der türkise Pfeil zeigt den Weg der Hand. Bei Verdeckungen oder fast gleichzeitiger Bewegung bleibt die Reihenfolge unbewertet.")}</p>
<p><strong>${tr("Vorrollen")}</strong><br>${tr("Das Zeitverhältnis vergleicht Durchzug und Vorrollen bis zur nächsten Auslage. 1 zu 2 ist ein Richtwert. Bis 24 Schläge pro Minute markiert die App Werte unter 1 zu 1,65. Für jeden weiteren Schlag pro Minute sinkt die Grenze um 0,05 bis auf 1 zu 1.")}</p>
<p><strong>${tr("Rolltempo")}</strong><br>${tr("Steigt das Rolltempo zur Auslage hin stark an, spricht man von „Rushing the slide“. RowForm vergleicht die Geschwindigkeit der Hüfte bei 55–90 % des Rollwegs mit der bei 20–55 %. Ab dem 1,45-Fachen erscheint ein Hinweis. 1,00× bedeutet gleiches Rolltempo. Die Vorrollzeit wird davon getrennt bewertet.")}</p>
<p><strong>${tr("Grenzen der Messung")}</strong><br>${tr("Die 2D-Punkte zeigen keine Wirbelsäulenkontur. Prüfe Rückenrundung und Haltung selbst im Bild. Verdeckungen und eine schiefe Kamera verfälschen die Messung. Die Schlagphasen werden aus der Handbewegung geschätzt.")}</p>`)
$('pmHelp').onclick=()=>popup(tr('Kraftkurve und PM5'),`
<p>${tr("Die Kurve zeigt, wie die Kraft im Durchzug ansteigt und abfällt. Die Höhe ist relativ zum größten empfangenen Wert, die Breite entspricht der Reihenfolge der Messpunkte. Die Spitzenkraft in Newton kommt separat vom Monitor.")}</p>
<p>${tr("Ein breiter, gleichmäßiger Bogen ist ein hilfreicher Anhaltspunkt. Bei einem Abfall und erneutem Anstieg von jeweils mehr als 12 % der Spitzenhöhe markiert die App eine mögliche Unterbrechung.")}</p>
<p>${tr("Bei verbundenem PM5 erscheinen Live-Daten. Eine Beispielkurve kannst du unter „PM5 verbinden“ einblenden. Bei einer Kameraaufnahme werden die PM5-Meldungen nach ihrer Empfangszeit dem nahen Endzug zugeordnet. Bluetooth-Verzögerungen können zu Abweichungen führen. Ein importiertes Video enthält keine PM5-Messungen.")}</p>
<p><a href="https://www.concept2.com/blog/ergdata-feature-enhanced-force-curve" target="_blank" rel="noopener noreferrer">${tr("Mehr zur Kraftkurve bei Concept2")}</a></p>`)
function monitorUI(){
 lastGraph=null
 if(pm)showDemoCurve=false
 $('connect').classList.toggle('on',!!pm)
 $('connect').querySelector('span').textContent=pm?tr('PM5 verbunden'):tr('PM5 verbinden')
 render()
}
$('connect').onclick=()=>{
 if(pm){
  popup(tr('PM5 verbunden'),'<p>'+(pm.curve?tr('Die Kraftkurve ist abonniert.'):tr('Dieser Monitor sendet keine Kraftkurve.'))+` ${tr('Starte eine Kameraaufnahme, um empfangene Schlagdaten mit dem Video zu vergleichen.')}</p><button class="primary" id="disconnect">${tr("Verbindung trennen")}</button>`)
  $('disconnect').onclick=()=>{pm.device.gatt.disconnect();modal.close()}
  return
 }
 const available=!!navigator.bluetooth?.requestDevice
 popup(tr('Concept2 PM5 verbinden'),`
 <p>${tr("Wähle am PM5 „Verbinden“ und trenne andere Trainings-Apps. Wähle anschließend im Bluetooth-Dialog deinen PM5 aus.")}</p>
 <p>${tr("Für die Kraftkurve brauchst du einen kompatiblen PM5 ab der zweiten Hardwaregeneration mit aktueller Firmware.")}</p>
 <p id="bleStatus">${available?'':tr('Web Bluetooth ist hier nicht verfügbar. Öffne die Seite direkt in Chrome oder Edge auf einem geeigneten Computer mit Bluetooth.')}</p>
 ${available?`<button id="pair" class="primary">${tr("PM5 suchen")}</button>`:''}`)
 if(demo){
  const button=document.createElement('button')
  button.textContent=tr(showDemoCurve?'Beispielkurve ausblenden':'Beispielkurve anzeigen')
  button.onclick=()=>{
   showDemoCurve=!showDemoCurve
   lastGraph=null;render();modal.close()
   if(showDemoCurve)$('performance').scrollIntoView({block:'nearest'})
  }
  $('content').append(button)
 }
 if(available)$('pair').onclick=async()=>{
  $('pair').disabled=true;$('bleStatus').textContent=tr('Verbindung wird aufgebaut …');latest={}
  try{
   pm=await connect(update=>{
    latest={...latest,...update}
    if(capture&&capture.events.length<20000)capture.events.push({t:(performance.now()-capture.start)/1000,update})
    if(pm&&(!history.length||demo))graph(latest,pm.curve?'PM5 · Live':tr('PM5 · ohne Kurve'))
   },()=>{pm=null;monitorUI();message(tr('PM5 getrennt.'))})
   modal.close();message('');monitorUI()
  }catch(e){if($('pair')){$('pair').disabled=false;$('bleStatus').textContent=e.name==='NotFoundError'?tr('Kein Gerät ausgewählt.'):tr('Verbindung fehlgeschlagen. Prüfe Bluetooth, PM5 und andere aktive Verbindungen.')}}
 }
}
function statsAt(stroke){
 if(!stroke)return {}
 const end=stroke.times[2],data={}
 const events=history.filter(e=>e.t>=end-.65&&e.t<end+1.15).sort((a,b)=>Math.abs(b.t-end-.2)-Math.abs(a.t-end-.2))
 for(const e of events)Object.assign(data,e.update)
 return data
}
function stamp(t){
 const pad=n=>String(Math.floor(n)).padStart(2,'0')
 return (t>=3600?Math.floor(t/3600)+':'+pad(t/60%60):Math.floor(t/60))+':'+pad(t%60)
}
function coverage(){
 const total=Math.ceil(duration*10)
 const seconds=Math.min(frames.length/10,duration)
 const label=stamp(seconds)+tr(' von ')+stamp(duration)+tr(' analysiert')
 $('coverage').textContent=label
 $('stage').classList.add('sampled')
 $('windows').hidden=false
 $('bands').replaceChildren(...ranges.map(([a,b])=>{
  const bar=document.createElement('i')
  bar.style.left=(100*a/total)+'%'
  bar.style.width=(100*(b-a)/total)+'%'
  return bar
 }))
 $('nextSample').disabled=ranges.length===0
 $('interval').textContent=''
 return label
}
function preview(){
 if(!sampled||demo)return
 const span=around(+time.value,duration)
 const label=stamp(span[0]/10)+' – '+stamp(Math.min(duration,span[1]/10))
 if($('interval').textContent===label)return
 $('interval').textContent=label
 const covered=!missing(span,ranges).length
 $('detail').disabled=covered
 $('detail').textContent=covered?tr('Bereits analysiert'):tr('30 s analysieren')
}
$('nextSample').onclick=()=>{
 playing(false)
 const next=ranges.find(([a])=>a/10>+time.value+.1)??ranges[0]
 if(!next)return
 const hit=strokes.find(s=>s.times[0]>=next[0]/10&&s.times[0]<next[1]/10)
 seek(hit?.times[0]??next[0]/10)
}
let detailPosition=null
function finishDetail(){
 const pos=detailPosition
 detailPosition=null
 $('busy').hidden=true
 $('camera').disabled=$('coachDemo').disabled=false
 $('controls').inert=$('review').inert=$('report').inert=$('windows').inert=false
 $('interval').textContent=''
 seek(pos)
 preview()
}
$('detail').onclick=async()=>{
 if(!sampled||!$('busy').hidden)return
 const spans=missing(around(+time.value,duration),ranges)
 if(!spans.length)return
 playing(false)
 const id=++job
 detailPosition=+time.value
 $('camera').disabled=$('coachDemo').disabled=true
 $('controls').inert=$('review').inert=$('report').inert=$('windows').inert=true
 $('busy').hidden=false
 $('progress').textContent=tr('Detailanalyse · ')+$('interval').textContent
 document.querySelector('progress').removeAttribute('value')
 try{
  model??=await loadModel()
  if(id!==job)return
  const scan=await readClip(clipFile,id,spans,true)
  if(job!==id)return
  frames=frames.concat(scan.result).sort((a,b)=>a.t-b.t)
  remember(clipFile,video,frames)
  rescan()
  if(scan.failed.length){message(failureText(scan.failed));$('message').scrollIntoView({block:'nearest'})}
  if(strokes.length)$('retry').hidden=true
 }catch(e){
  if(job===id)message(tr('Detailanalyse fehlgeschlagen. Die bisherigen Ergebnisse bleiben erhalten.'))
 }finally{
  if(job===id)finishDetail()
 }
}
function current(pos=Number(time.value)){
 if(demo)return demoFrames[index]
 const frame=atTime(byTick,pos,duration)
 const i=Math.floor(pos*10),a=byTick.get(i),b=byTick.get(i+1)
 if(!a?.points||!b?.points||pos*10===i||a.dir!==b.dir||a.sideIndex!==b.sideIndex||a.uncertain||b.uncertain||a.overlap||b.overlap||a.edited||b.edited)return frame
 const ratio=pos*10-i
 const points=a.points.map((xy,n)=>xy.map((v,k)=>v+(b.points[n][k]-v)*ratio))
 return {...frame,...measure(points)}
}
function render(){
 if(restored||!$('busy').hidden||!demo&&video.seeking)return
 if(demo)time.value=index
 const f=current(),stroke=strokes[f?.stroke]
 if(demo&&photo.naturalWidth||!demo&&video.readyState>=2)draw(demo?photo:video,f,demo,visible)
 const issue=showChecks(f,demo,stroke,flags[f?.stroke])
 const gap=sampled&&!demo&&!f
 if(gap)$('tip').textContent=tr('Diese Stelle liegt außerhalb der Analyse. Mit „30 s analysieren“ kannst du sie prüfen.')
 else if(!demo&&!frames.length)$('tip').textContent=tr('Keine verlässliche Messung. Starte die Analyse erneut.')
 $('strokeBadge').hidden=demo||!stroke
 if(stroke)$('strokeBadge').textContent=tr('Schlag ')+(f.stroke+1)+' / '+strokes.length
 const cue=!demo&&visible&&issue
 $('source').className=cue?(issue.level===2?'cue severe':'cue mild'):''
 $('source').textContent=gap?tr('Nicht analysiert'):cue?issue.cue:demo?tr('KI-Fehlerbeispiel'):f?.edited?tr('Manuell korrigiert'):f?.uncertain?tr('Kniewinkel unsicher'):f?.overlap?tr('Knie verdeckt'):recorded?tr('Aufnahme'):tr('Eigenes Video')
 if(!demo){
  $('correct').disabled=!f?.points
  $('correct').textContent=f?.edited?tr('Punkte angepasst'):tr('Punkte korrigieren')
 }
 time.style.setProperty('--pct',(100*Number(time.value)/Number(time.max))+'%')
 $('clock').textContent=demo?(index+1)+' / 4':precise(+time.value)+' / '+precise(duration)
 if(!demo){
  $('stroke').value=f?.stroke??''
  time.setAttribute('aria-valuetext',precise(+time.value)+(gap?tr(' · Nicht analysiert'):''))
 }else time.removeAttribute('aria-valuetext')
 preview()
 const graphKey=demo?'demo':history.length?'pm':'video'
 if(graphKey===lastGraph&&stroke===lastStroke)return
 lastGraph=graphKey;lastStroke=stroke
 $('performance').hidden=demo&&!pm&&!showDemoCurve
 if($('performance').hidden)return
 if(pm&&demo)graph(latest,pm.curve?'PM5 · Live':tr('PM5 · ohne Kurve'))
 else if(demo)graph(demoStats,tr('Demodaten'))
 else graph({rate:stroke?.rate,drive:stroke?.drive,...statsAt(stroke)},history.length?tr('PM5 · Aufnahme'):'Video')
}
let playback=0
function playing(value){
 playback++
 active=value;clearInterval(timer)
 $('play').innerHTML=icon(active?'pause':'play');$('play').ariaLabel=active?tr('Pausieren'):tr('Abspielen')
 if(!active)video.pause()
}
function seek(t){
 if(t==null||!$('busy').hidden)return
 if(demo){index=Math.max(0,Math.min(3,t));time.value=index;render()}
 else{time.value=Math.min(duration,Math.max(0,t));video.currentTime=+time.value}
}
function saveCursor(){
 if(!demo&&!restored&&clipFile?.name&&frames.length&&$('busy').hidden)rememberPosition(+time.value)
}
video.onseeked=()=>{if(!$('busy').hidden||demo)return;render();saveCursor()}
video.onpause=saveCursor
window.addEventListener('pagehide',saveCursor)
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveCursor()})
function play(){
 if(!$('busy').hidden)return
 playing(!active)
 if(!active)return
 if(demo){timer=setInterval(()=>seek((index+1)%4),1550/rate)}
 else{
  if(+time.value>=duration-.03)seek(0)
  video.playbackRate=rate
  const run=playback
  video.play().catch(()=>{if(run===playback)playing(false)})
  // Use the time of the presented picture, including slow motion. Some
  // browsers suspend video frame callbacks for hidden video elements.
  let presented=-Infinity
  function picture(now,metadata){
   if(run!==playback)return
   if(!video.seeking&&Math.abs(metadata.mediaTime-video.currentTime)<.2){
    presented=now;time.value=metadata.mediaTime;render()
   }
   video.requestVideoFrameCallback(picture)
  }
  video.requestVideoFrameCallback?.(picture)
  function tick(now){
   if(run!==playback)return
   if(!video.seeking&&now-presented>200){time.value=video.currentTime;render()}
   requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
 }
}
video.onended=()=>playing(false)
$('play').onclick=play
$('prev').onclick=()=>{playing(false);seek(demo?(index+3)%4:Number(time.value)-.1)}
$('next').onclick=()=>{playing(false);seek(demo?(index+1)%4:Number(time.value)+.1)}
time.oninput=()=>{playing(false);seek(+time.value);preview()}
$('speed').onclick=()=>{rate=rate===1?.5:rate===.5?.25:1;$('speed').textContent=String(rate).replace('.',decimalMark)+'×';if(active){playing(false);play()}}
$('expand').onclick=()=>{$('stage').classList.toggle('full');document.body.style.overflow=$('stage').classList.contains('full')?'hidden':''}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('stage').classList.contains('full'))$('expand').click()})
$('points').onclick=()=>{visible=!visible;$('points').setAttribute('aria-pressed',String(visible));render()}
Array.from($('phases').children).forEach((el,i)=>el.onclick=()=>{
 playing(false)
 const id=current()?.stroke,stroke=strokes[id]
 let event
 if(i===1)event=stroke?.slide?.level?stroke.slide.t:stroke?.swingTime??flags[id]?.[i]?.t
 if(i===3&&stroke?.recovery?.earlyKnees)event=stroke.recovery.kneeAt
 else if(i===3&&stroke?.recovery?.rush)event=stroke.recovery.lateAt
 seek(demo?i:event??stroke?.times[i])
})
$('stroke').onchange=()=>{playing(false);seek(strokes[$('stroke').value]?.times[0])}
function reset(keep=false){
 restored=null;requestedTime=null
 document.body.classList.remove('detached')
 $('resume').hidden=true
 $('uploadLabel').textContent=tr('Video öffnen')
 if(keep!==true)forget()
 $('coachDemo').disabled=$('camera').disabled=false
 lastGraph=null
 playing(false);job++;video.removeAttribute('src');video.load()
 if(clipURL)URL.revokeObjectURL(clipURL)
 $('retry').hidden=true;$('retry').onclick=null
 $('report').hidden=true
 $('reportBody').hidden=$('more').open=false
 $('reportToggle').setAttribute('aria-expanded','true')
 $('reportToggle').textContent=tr('Ausblenden')
 flags=[]
 clipFile=null;sampled=false;ranges=[];byTick.clear();detailPosition=null
 $('windows').hidden=true;$('stage').classList.remove('sampled')
 $('controls').inert=$('review').inert=$('report').inert=$('windows').inert=false
 $('interval').textContent='';$('bands').replaceChildren()
 $('reportTitle').textContent=tr('Videoanalyse')
 clipURL=null;demo=true;showDemoCurve=false;index=0;frames=[];strokes=[];history=[]
 $('strokeBadge').hidden=true
 $('busy').hidden=$('review').hidden=true
 time.max=3;time.step=1;time.value=0;message('');render()
}
$('demo').onclick=reset
$('cancel').onclick=()=>{
 if(detailPosition==null)return reset()
 job++;finishDetail()
}
photo.onload=render;photo.src='demo.jpg';playing(false)
window.addEventListener('pageshow',()=>{if(demo)render()})
function waitFor(event){
 return new Promise((resolve,reject)=>{
  const finish=err=>{clearTimeout(timeout);video.removeEventListener(event,ok);video.removeEventListener('error',fail);err?reject(err):resolve()}
  const ok=()=>finish(),fail=()=>finish(Error(tr('Video konnte nicht gelesen werden. Versuche MP4 mit H.264.')))
  const timeout=setTimeout(fail,15000)
  video.addEventListener(event,ok);video.addEventListener('error',fail)
 })
}
let pendingModel
async function loadModel(){
 if(!pendingModel)pendingModel=createModel().finally(()=>{pendingModel=null})
 return pendingModel
}
async function createModel(){
 const {FilesetResolver,PoseLandmarker}=await import('./lib/vision_bundle.mjs')
 const chunks=await Promise.all(['aa','ab'].map(async suffix=>{
  const response=await fetch('pose-part-'+suffix+'.bin')
  if(!response.ok)throw Error('Pose model unavailable')
  return new Uint8Array(await response.arrayBuffer())
 }))
 const modelAssetBuffer=new Uint8Array(chunks[0].length+chunks[1].length)
 modelAssetBuffer.set(chunks[0]);modelAssetBuffer.set(chunks[1],chunks[0].length)
 return PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(new URL('lib',location.href).href),{baseOptions:{modelAssetBuffer},runningMode:'VIDEO',minPoseDetectionConfidence:.45,minPosePresenceConfidence:.45,minTrackingConfidence:.5})
}
$('reportToggle').onclick=()=>{
 const body=$('reportBody')
 body.hidden=!body.hidden
 $('reportToggle').textContent=body.hidden?tr('Einblenden'):tr('Ausblenden')
 $('reportToggle').setAttribute('aria-expanded',String(!body.hidden))
}
function rescan(){
 lastGraph=null
 ;({byTick,ranges,strokes}=indexFrames(frames))
 renderReport()
}
function renderReport(){
 const report=videoReport(frames,strokes)
 flags=report.flags
 showReport(report,strokes.length,t=>{
  if(restored){chooseOriginal(t);return}
  playing(false)
  seek(t)
  $('stage').scrollIntoView({block:'nearest'})
 })
 $('reportTitle').textContent=sampled?tr('Stichproben'):tr('Videoanalyse')
 const length=sampled?coverage():duration.toFixed(1).replace('.',decimalMark)+tr(' s Video')
 if(strokes.length)$('reportCount').textContent+=tr(' erkannt · ')+length
 $('stroke').innerHTML='<option disabled value="">'+(strokes.length?tr('Schlag wählen'):tr('Kein Schlag'))+'</option>'+strokes.map((s,i)=>'<option value="'+i+'">'+tr('Schlag ')+(i+1)+' / '+strokes.length+'</option>').join('')
 $('stroke').disabled=!strokes.length
 $('export').disabled=!frames.length
 if(!sampled)message(scanWarning(frames,duration,strokes.length))
 else if(!strokes.length)message(tr('In den geprüften Abschnitten wurde kein vollständiger Schlag erkannt. Wähle eine andere Stelle auf der Zeitleiste.'))
 else message(strokes.length===1?tr('In allen geprüften Abschnitten wurde nur ein Schlag erkannt. Das reicht nicht aus, um wiederkehrende Fehler zu erkennen.'):'')
}
$('correct').onclick=async()=>{
 playing(false)
 const id=job,frame=atTime(byTick,+time.value,duration)
 if(!frame?.points)return
 $('correct').disabled=true
 try{
  if(video.seeking||Math.abs(video.currentTime-frame.t)>.001){
   const ready=waitFor('seeked');seek(frame.t);await ready
  }
  if(id!==job||active)return
  time.value=frame.t
  editPoints(video,frame,changed=>{
   if(id!==job)return
   frames[frames.indexOf(frame)]=changed
   remember(clipFile,video,frames)
   rescan();render()
  })
 }catch{message(tr('Bild konnte nicht geöffnet werden. Pausiere kurz und versuche es erneut.'))}
 finally{$('correct').disabled=false}
}
let lastStamp=0
async function scan(id,decoder,span,update){
 const w=video.videoWidth,h=video.videoHeight,scale=Math.min(1,1280/Math.max(w,h))
 const canvas=document.createElement('canvas')
 canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
 const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
 const track=tracker(),check=scanGuard(),result=[]
 lastStamp+=2000
 async function analyzeImage(t){
  const i=result.length
  const image=ctx.getImageData(0,0,canvas.width,canvas.height)
  const landmarks=model.detectForVideo(image,lastStamp+=100).landmarks[0]
  const f={t,...track(landmarks,w,h,t)}
  check(image,f)
  result.push(f)
  if(i%3===0){
   update(result.length)
   draw(canvas,f,false,visible,$('screen'),[w,h])
   await new Promise(r=>setTimeout(r,0))
  }
 }
 if(decoder){
  for await(const source of decoder.samples(span)){
   if(job!==id)return
   source.draw(ctx,0,0,canvas.width,canvas.height)
   await analyzeImage((span[0]+result.length)/10)
  }
 }else{
  // Plain loop for Safari. Keep the 2D copy and freeze checks on this path.
  for(let tick=span[0];tick<span[1];tick++){
   if(job!==id)return
   const t=tick/10
   if(video.currentTime!==t||video.seeking){
    const ready=waitFor('seeked');video.currentTime=t;await ready
   }
   if(job!==id)return
   if(video.readyState<2||Math.abs(video.currentTime-t)>.12)throw new StalledScan(t)
   ctx.drawImage(video,0,0,canvas.width,canvas.height)
   await analyzeImage(t)
  }
 }
 if(job!==id)return
 if(result.length!==span[1]-span[0])throw Error(tr('Video konnte nicht vollständig gelesen werden.'))
 stabilize(result)
 return result
}
async function readClip(file,id,spans,detail=false){
 const progress=document.querySelector('progress'),total=ticks(spans)
 const result=[],failed=[]
 let decoder,done=0
 if(useDecoder(navigator,typeof VideoDecoder==='function')){
  try{decoder=await openDecoder(file,duration)}catch{/* Fall back to the local player. */}
 }
 const start=performance.now()
 try{
  for(const [index,span] of spans.entries()){
   if(job!==id)return
   const label=detail?tr('Detailanalyse'):sampled?tr('Stichprobe ')+(index+1)+tr(' von ')+spans.length:tr('Bewegung analysieren')
   let retry=false
   function update(n){
    progress.value=(done+n)/total
    const elapsed=(performance.now()-start)/1000
    const left=elapsed*(1/progress.value-1)
    const eta=elapsed>3&&done+n>=10&&left>=2?tr(' · noch ca. ')+stamp(Math.ceil(left)):''
    $('progress').textContent=label+(retry?tr(' · zweiter Versuch'):'')+' · '+Math.floor(progress.value*100)+' %'+eta
   }
   try{
    let block
    try{block=await scan(id,decoder,span,update)}
    catch(e){
     if(id!==job)return
     if(!decoder&&!(e instanceof StalledScan))throw e
     retry=true
     if(e instanceof StalledScan){
      model.close();model=null
      model=await loadModel()
      if(id!==job)return
     }else{
      decoder.close();decoder=null
     }
     // Retry just this window. A failed sample must not invalidate earlier ones.
     video.preload='auto'
     const ready=waitFor('loadeddata');video.load();await ready
     if(id!==job)return
     block=await scan(id,null,span,update)
    }
    if(id!==job)return
    result.push(...block)
   }catch(e){
    if(id!==job)return
    if(!model||(!sampled&&!(e instanceof StalledScan)))throw e
    failed.push({span,error:e})
   }
   done+=span[1]-span[0]
  }
  return {result,failed}
 }finally{decoder?.close()}
}
function failureText(failed){
 if(!failed.length)return ''
 if(!sampled)return duration.toFixed(1).replace('.',decimalMark)+tr(' s Video geladen. ')+failed[0].error.message+tr(' Die Messung wurde verworfen.')
 return tr('Keine zuverlässige Messung bei ')+failed.map(({span})=>stamp(span[0]/10)).join(', ')+tr('. Diese Abschnitte fehlen in der Auswertung.')
}
function present(file,events,seconds,issue,position){
 demo=false
 $('coachDemo').disabled=$('camera').disabled=false
 $('controls').inert=false
 $('busy').hidden=true;$('review').hidden=false
 $('source').textContent=recorded?tr('Aufnahme'):tr('Eigenes Video')
 time.max=duration;time.step=.01
 try{rescan()}catch(e){
  console.error(e)
  $('report').hidden=true
  issue=tr('Die Zusammenfassung konnte nicht erstellt werden. Das Video bleibt geöffnet.')
 }
 if(issue)message(issue)
 if($('message').textContent&&(!sampled||!strokes.length)){
  $('retry').hidden=false
  $('retry').onclick=()=>analyse(file,events,seconds)
 }
 try{
  seek(position??strokes[0]?.times[0]??0)
  preview()
  if(!video.seeking)render()
 }catch(e){
  console.error(e)
  message(tr('Der Player konnte die Stelle nicht anzeigen. Wähle eine andere Stelle auf der Zeitleiste.'))
 }
 const target=$('message').hidden?$('report'):$('message')
 if(!target.hidden)target.scrollIntoView?.({block:'nearest'})
}
async function analyse(file,events=[],seconds=0){
 const saved=matches(restored,file)?restored:null
 const position=saved?(requestedTime??saved.position):null
 reset(!!saved?.frames);const id=job;$('coachDemo').disabled=$('camera').disabled=true
 history=events;recorded=!!seconds;duration=0
 clipFile=file
 if(!saved?.frames)remember(file,video)
 $('controls').inert=true
 $('busy').hidden=false;$('progress').textContent=tr('Video wird geöffnet …')
 const progress=document.querySelector('progress');progress.removeAttribute('value')
 try{
  video.preload='auto'
  clipURL=URL.createObjectURL(file)
  $('saveEarly').hidden=!recorded
  const readyVideo=waitFor('loadeddata');video.src=clipURL;await readyVideo
  if(id!==job)return
  if(!Number.isFinite(video.duration)){
   const reached=waitFor('seeked');video.currentTime=1e8;await reached
   if(id!==job)return
  }
  duration=Number.isFinite(video.duration)?video.duration:seconds
  if(!duration||duration<.3)throw Error(tr('Das Video ist zu kurz oder die Länge ist unbekannt.'))
  const spans=plan(duration)
  sampled=spans.length>1
  if(sampled)video.preload='metadata'
  if(saved?.frames){
   if(saved.duration!==duration||saved.width!==video.videoWidth||saved.height!==video.videoHeight){
    reset(true)
    showDetached(saved,tr('Länge oder Bildgröße stimmen nicht überein.'))
    return
   }
   frames=saved.frames
   remember(file,video,frames)
   return present(file,events,seconds,'',position)
  }
  $('progress').textContent=sampled?spans.length+tr(' Stichproben à 15 s · ')+stamp(ticks(spans)/10)+tr(' von ')+stamp(duration):tr('Gelenkerkennung wird geladen …')
  model??=await loadModel()
  if(id!==job)return
  const scan=await readClip(file,id,spans)
  if(id!==job)return
  frames=scan.result
  remember(file,video,frames)
  present(file,events,seconds,failureText(scan.failed))
 }catch(e){
  if(id!==job)return
  console.error(e)
  // Never throw away a selected clip or finished measurements on a UI error.
  if(!demo){
   message(tr('Die Ansicht konnte nicht vollständig aktualisiert werden. Die Messwerte bleiben erhalten.'))
   return
  }
  if(duration>=.3&&clipURL){
   present(file,events,seconds,tr('Analyse fehlgeschlagen. Du kannst dein Video abspielen und die Analyse erneut starten.'))
   return
  }
  if(recorded&&clipURL)download(clipURL,'RowForm.'+(file.type.includes('mp4')?'mp4':'webm'))
  $('busy').hidden=true;$('controls').inert=false
  $('coachDemo').disabled=$('camera').disabled=false
  if(saved?.frames)reset(true)
  showDetached(saved??{name:file.name},tr('Video konnte nicht geöffnet werden. Prüfe das Dateiformat.'))
 }
}
$('upload').onclick=()=>{requestedTime=null;playing(false);$('file').click()}
$('file').onchange=e=>{const file=e.target.files[0];if(file)analyse(file);e.target.value=''}
function download(url,name){const a=document.createElement('a');a.href=url;a.download=name;a.click()}
const downloads=$('downloads'),movieLink=$('movieLink')
let encoding
function releaseMovie(){
 encoding?.abort()
 if(movieLink.hasAttribute('href'))URL.revokeObjectURL(movieLink.href)
 movieLink.removeAttribute('href')
 movieLink.hidden=true
 $('movieStatus').textContent=''
}
function openDownloads(){
 playing(false)
 const format=movieFormat()
 $('save').disabled=!clipURL
 $('reportFile').disabled=$('export').disabled=!frames.length
 $('makeMovie').disabled=!clipURL||!format||!frames.some(f=>f.points)
 const compact=sampled&&ranges.length&&canRenderFrames()&&!$('makeMovie').disabled&&moviePlan(duration,ranges).length
 $('sampleMovie').hidden=!compact||compact>=duration-.01
 if(compact)$('sampleSize').textContent=precise(compact)+tr(' · ca. ')+Math.ceil(compact*.5)+tr(' MB · mit Originalzeit, ohne Ton')
 $('movieInfo').textContent=!clipURL?tr('Öffne das Originalvideo erneut für die Video-Downloads.'):
  !format?tr('Dieser Browser unterstützt den Overlay-Export nicht.'):
  $('makeMovie').disabled?tr('Für ein Overlay fehlen die Gelenkpunkte.'):
  tr('Das gesamte Video wird lokal als ')+(format.includes('mp4')?'MP4':'WebM')+tr(' erstellt. Video ')+precise(duration)+tr(' · etwa ')+Math.ceil(duration*.5)+tr(' MB. Lass diesen Tab im Vordergrund.')+
  (sampled?tr(' Lücken sind als „Nicht analysiert“ markiert.'):'')
 downloads.showModal()
}
document.querySelectorAll('.downloadMenu').forEach(button=>button.onclick=openDownloads)
$('downloadClose').onclick=()=>downloads.close()
downloads.onclose=releaseMovie
$('movieCancel').onclick=()=>encoding?.abort()
$('saveEarly').onclick=$('save').onclick=()=>download(clipURL,clipFile.name||'RowForm.'+(clipFile.type.includes('mp4')?'mp4':'webm'))
$('reportFile').onclick=()=>{
 const html=reportHTML({name:clipFile?.name||restored?.name||tr('Kameraaufnahme'),duration,ranges,strokes,byTick,report:videoReport(frames,strokes)})
 const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}))
 download(url,tr('RowForm-Analyse.html'))
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
$('makeMovie').onclick=()=>createMovie(false)
$('sampleMovie').onclick=()=>createMovie(true)
async function createMovie(compact){
 if(encoding)return
 releaseMovie()
 const plan=moviePlan(duration,compact?ranges:null)
 const controller=encoding=new AbortController()
 const cancelHidden=()=>{if(document.hidden)controller.abort('hidden')}
 document.addEventListener('visibilitychange',cancelHidden)
 $('formats').hidden=true
 $('encoding').hidden=false
 $('movieProgress').value=0
 $('movieInfo').hidden=true
 $('movieStatus').textContent=tr('Video wird erstellt. Bitte im Tab bleiben.')
 const start=performance.now()
 let lastSecond=0
 $('movieCancel').focus()
 try{
  const blob=await encodeMovie({url:clipURL,plan,canvas:$('movieCanvas'),format:movieFormat(),signal:controller.signal,
   paint:(source,t,output=t)=>{
    const f=current(t)
    drawMovie($('movieCanvas'),source,f,strokes[f?.stroke],precise(t))
    const progress=output/plan.length
    $('movieProgress').value=progress
    const elapsed=Math.floor((performance.now()-start)/1000)
    if(elapsed>lastSecond&&progress>.001){
     lastSecond=elapsed
     const eta=elapsed>4?tr(' · noch ca. ')+stamp(Math.ceil(elapsed*(1-progress)/progress)):''
     $('movieStatus').textContent=Math.floor(progress*100)+' %'+eta+tr(' · Bitte im Tab bleiben.')
    }
   }})
  if(controller.signal.aborted||!downloads.open)return
  movieLink.href=URL.createObjectURL(blob)
  movieLink.download=(compact?tr('RowForm-Stichproben-Overlay.'):'RowForm-Overlay.')+(blob.type.includes('mp4')?'mp4':'webm')
  movieLink.hidden=false
  $('movieStatus').textContent=tr('Video fertig · ')+(blob.size/1e6).toFixed(1).replace('.',decimalMark)+' MB'
  movieLink.focus()
 }catch(e){
  if(downloads.open)$('movieStatus').textContent=controller.signal.reason==='hidden'?tr('Export unterbrochen. Bitte bleib während der Erstellung in diesem Tab.'):
   controller.signal.aborted?tr('Export abgebrochen.'):tr('Video konnte nicht erstellt werden. Versuche es erneut oder sichere das Original.')
 }finally{
  document.removeEventListener('visibilitychange',cancelHidden)
  $('movieInfo').hidden=false
  $('formats').hidden=false
  $('encoding').hidden=true
  encoding=null
 }
}
$('export').onclick=()=>{
 const rows=[[tr('Sekunde'),tr('Schlag'),'Phase',tr('Oberkoerperwinkel_grad'),tr('Schienbeinwinkel_grad'),tr('Ellenbogenwinkel_grad'),tr('Kniewinkel_grad'),tr('Schlagfrequenz_Spm'),tr('Durchzug_s'),tr('Watt'),'Pace_s',tr('Spitzenkraft_N'),tr('Durchzugslaenge_m'),tr('Puls'),tr('Vorrollzeit_s'),tr('Kraftkurve_roh'),tr('Beinstatus'),tr('Video_Vorrollzeit_s'),tr('Vorrollzeit_pro_Durchzugszeit'),tr('Rolltempo_Faktor'),tr('Vorrollzeit_zu_kurz'),tr('Rolltempo_steigt'),tr('Sitz_eilt_voraus'),tr('Knie_zu_frueh_hoch')]]
 for(const f of frames){
  const stroke=strokes[f.stroke],d=statsAt(stroke),r=stroke?.recovery
  rows.push([f.t,stroke?f.stroke+1:null,phases[f.phase],f.body,f.uncertain||hiddenLeg(f)?null:f.shin,hiddenArm(f)?null:f.arm,f.uncertain||hiddenLeg(f)?null:f.knee,d.rate??stroke?.rate,d.drive??stroke?.drive,d.watts,d.pace,d.peak,d.length,d.pulse,d.recovery,f.phase===2?d.curve?.join(' '):'',!f.points?tr('fehlend'):f.manual?tr('manuell'):f.uncertain?tr('unsicher'):hiddenLeg(f)?tr('verdeckt'):tr('automatisch'),r?.duration,r?.ratio,r?.speed,...[r?.shortRecovery,r?.rush,stroke?.slide?.level,r?.earlyKnees].map(v=>v==null?'':v?tr('ja'):tr('nein'))])
 }
 const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(v=>typeof v==='number'?String(Math.round(v*100)/100).replace('.',decimalMark):v).join(language==='de'?';':',')).join('\n')],{type:'text/csv'}))
 download(url,sampled?tr('RowForm-Stichproben.csv'):'RowForm.csv');setTimeout(()=>URL.revokeObjectURL(url),2000)
}
let cameraId=0,liveFrame,devicesLocked=false
const device=$('device'),monitor=$('monitor'),tracking=$('tracking')
let previewKey,engine,shouldSpeak,coachState,autoFocus,exampleMode=false,exampleIndex=0
const voice=$('voice'),speaker=$('speaker')
const examples=[['arms'],['arms'],[],['over'],['swing'],['deep'],['legs'],['shortRecovery'],['shortRecovery'],['rush'],['rush'],['slide'],['slide'],['earlyKnees'],['earlyKnees']]
const player=coachAudio({
 createContext:()=>new (window.AudioContext||window.webkitAudioContext)(),
 fetchAudio:path=>fetch(path),
 onError(){
  $('soundError').hidden=false
  $('soundError').textContent=tr('Ansage nicht verfügbar. Prüfe die Verbindung und wähle „Probehören“.')
 }
})
function stopVoice(){player.stop()}
function speak(key){
 $('soundError').hidden=true
 return player.play(speaker.value,key)
}
const speakerKey=()=>language==='de'?'rowform.speaker':'rowform.speaker.en'
function setVoices(){
 stopVoice()
 const choices=voices[language]
 speaker.replaceChildren(...Object.entries(choices).map(([id,name])=>new Option(name,id)))
 speaker.title=tr('Tiny Kartoffel · Stimme wählen')
 try{
  const saved=localStorage.getItem(speakerKey())
  if(Object.hasOwn(choices,saved))speaker.value=saved
 }catch{}
}
setVoices()
try{
 const mode=localStorage.getItem('rowform.audio')
 if(['0','1','2'].includes(mode))voice.value=mode
}catch{}
speaker.onchange=()=>{
 stopVoice()
 try{localStorage.setItem(speakerKey(),speaker.value)}catch{}
 if(+voice.value)speak('arms')
}
voice.onchange=()=>{
 stopVoice();shouldSpeak=speechPolicy()
 try{localStorage.setItem('rowform.audio',voice.value)}catch{}
 if(+voice.value)speak(+voice.value===2?'repeat':'each')
}
$('soundTest').onclick=()=>speak(previewKey??'arms')
function focusView(enabled){
 rec.classList.toggle('focused',enabled)
 $('focus').textContent=enabled?tr('Kamerabild'):tr('Fokus')
 $('focus').setAttribute('aria-pressed',String(enabled))
}
$('focus').onclick=()=>{autoFocus=false;focusView(!rec.classList.contains('focused'))}
function displayResult(event){
 if(!event||event.state!=='result'&&coachState===event.state)return
 const {state,count,errors=[]}=event
 coachState=state
 const complete=state==='result'
 const cue=complete?shouldSpeak(errors,performance.now()/1000,+voice.value):null
 const key=cue??errors.find(k=>k==='slide'||recoveryCues[k])??errors[0]
 previewKey=key
 const issue=key?instruction(key):null,r=event.recovery
 const neutral={
  starting:[tr('Kamera einrichten'),tr('Prüfe, ob dein ganzer Körper im Bild ist.')],
  idle:[tr('Bereit zum Rudern'),tr('Rudere einen vollständigen Schlag.')],
  lost:[tr('Körper nicht erkannt'),tr('Prüfe die Seitenansicht und den Bildausschnitt.')],
  unclear:[tr('Schlag unklar'),tr('Prüfe, ob Knie, Füße und Hände sichtbar sind.')],
  off:[tr('Analyse pausiert'),tr('Prüfe die Kamera und die Gelenkerkennung.')]
 }
 const [main,hint]=complete?(issue?[issue.title,issue.cue]:event.partial?[tr('Auslage verdeckt'),tr('Knie und Ellenbogen überlagern sich.')]:[tr('Im Zielbereich'),tr('Weiter so.')]):neutral[state]
 $('feedback').dataset.tone=complete?(key?'correct':event.partial?'ready':'good'):'ready'
 $('lastStroke').textContent=complete?((exampleMode?tr('Beispiel '):tr('Schlag '))+count+(issue?' · '+phases[cues[key][0]]:'')):tr('Live-Coach')
 $('callout').textContent=main
 $('action').textContent=hint
 $('liveRhythm').hidden=!r
 $('liveRhythm').textContent=r?[
  r.earlyKnees&&key!=='earlyKnees'?tr('Knie kommen zu früh hoch'):tr('Vorrollen des letzten Schlags'),
  (r.shortRecovery?tr('Vorrollzeit zu kurz '):'')+ratioText(r),
  (r.rush?tr('Rolltempo steigt '):tr('Rolltempo '))+speedText(r)
 ].join(' · '):''
 $('liveRhythm').className=r?.earlyKnees||r?.rush||r?.shortRecovery?'miss':''
 const sketch=$('sketch')
 let pose=key==='earlyKnees'?r?.kneePose:key===errors.find(k=>!recoveryCues[k])?event.snapshot:null
 if(exampleMode&&issue&&region[key]){
  const points=samples[cues[key][0]].map(x=>[...x])
  if(key==='arms'){points[2]=[528,240];points[3]=[438,200]}
  if(key==='over')points[5]=[360,231]
  if(key==='swing')points[1]=[649,144]
  if(key==='slide'){
   points[4]=[647,299];points[1]=[534,166];points[0]=[530,100]
   points[2]=[439,182];points[3]=[344,198]
  }
  if(key==='deep')points[1]=[789,164]
  if(key==='earlyKnees'){
   points[1]=[655,126];points[0]=[651,63];points[4]=[625,294]
   points[2]=[599,199];points[3]=[534,225];points[5]=[495,255];points[6]=[401,366]
  }
  if(key==='legs')points[5]=[516,256]
  const levels=severity(null)
  levels[region[key]]=key==='swing'||key==='over'?1:2
  if(key==='legs'||key==='earlyKnees')levels.shin=levels.knee
  pose={points,levels}
 }
 sketch.hidden=!pose?.points
 sketch.innerHTML=pose?.points?snapshot(pose.points,pose.levels,pose.uncertain):''
 $('feedback').classList.toggle('strong',!!pose&&pose.levels[region[key]]===2)
 $('zones').hidden=!complete
 Array.from($('zones').children).forEach((el,i)=>{
  const warning=errors.some(k=>cues[k][0]===i)
  if((i===3?(!r||r.rush==null||r.earlyKnees==null):(!i&&event.partial||event.limited))&&!warning){
   el.className='';el.innerHTML=icon('minus')+phases[i];return
  }
  el.className=warning?'issue':'pass'
  el.innerHTML=icon(warning?'warn':'check')+phases[i]
 })
 if(complete){
  if(autoFocus){focusView(true);autoFocus=false}
  if(cue&&+voice.value)speak(key)
 }else shouldSpeak=speechPolicy()
}
function startCoach(isExample=false){
 exampleMode=isExample;autoFocus=!isExample;coachState=null
 engine=liveCoach();shouldSpeak=speechPolicy()
 $('liveTitle').textContent=isExample?tr('Coach-Demo'):tr('Live-Coach')
 $('demoNext').hidden=!isExample;$('record').hidden=$('focus').hidden=isExample
 $('focus').disabled=!isExample
 rec.classList.toggle('large',!isExample);$('large').setAttribute('aria-pressed',String(!isExample))
 focusView(isExample)
 displayResult({state:'starting'})
}
$('coachDemo').onclick=()=>{
 playing(false);startCoach(true);rec.showModal()
 $('tracking').textContent=tr('Simulierte Züge · ohne Kamera')
 $('recText').textContent=tr('Die ersten beiden Beispiele zeigen denselben Fehler.')
 exampleIndex=0;$('demoNext').click()
}
$('demoNext').onclick=()=>{
 const errors=examples[exampleIndex],key=errors[0]
 const recovery=recoveryCues[key]?{ratio:key==='shortRecovery'?1.28:2,speed:key==='rush'?1.72:1.04,rush:key==='rush',shortRecovery:key==='shortRecovery',earlyKnees:key==='earlyKnees'}:null
 displayResult({state:'result',count:exampleIndex+1,errors,recovery})
 exampleIndex=(exampleIndex+1)%examples.length
}
function lockDevices(value){
 devicesLocked=value
 device.disabled=value||device.options.length<2
 $('refresh').disabled=value
}
function showLiveAngles(f){
 const values=f?[f.body,f.uncertain||hiddenLeg(f)?null:f.shin,hiddenArm(f)?null:f.arm,f.uncertain||hiddenLeg(f)?null:f.knee]:[]
 $('angles').querySelectorAll('b').forEach((el,i)=>{
  const v=values[i]
  el.textContent=v==null?'–':(i<2&&v>0?'+':'')+Math.round(v)+'°'
 })
}
function stopCamera(){
 stopVoice();cameraId++;cancelAnimationFrame(liveFrame);clearInterval(recTimer)
 stream?.getTracks().forEach(t=>t.stop());live.srcObject=stream=null
 live.hidden=false;monitor.hidden=true;showLiveAngles(null);tracking.textContent=''
}
async function refreshDevices(){
 if(devicesLocked||!navigator.mediaDevices?.enumerateDevices)return
 const id=cameraId
 try{
  const cameras=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.deviceId)
  if(id!==cameraId||devicesLocked||!cameras.length)return
  const selected=stream?.getVideoTracks()[0]?.getSettings?.().deviceId
  device.replaceChildren(...cameras.map((d,i)=>new Option(d.label||tr('Kamera ')+(i+1),d.deviceId,false,d.deviceId===selected)))
  device.disabled=cameras.length<2
 }catch{tracking.textContent=tr('Kameraliste nicht verfügbar.')}
}
async function trackLive(id){
 tracking.textContent=tr('Gelenkerkennung startet …')
 try{
  model??=await loadModel()
  if(id!==cameraId)return
  lastStamp+=2000
  const track=tracker()
  let previous=-200,frameTime=-1,changed=performance.now()
  function tick(now){
   if(id!==cameraId||!rec.open)return
   if(live.readyState>=2&&live.videoWidth&&live.currentTime!==frameTime&&now-previous>=65){
    frameTime=live.currentTime;changed=now
    try{
     lastStamp+=Math.max(1,Math.round(now-previous));previous=now
     const f=track(model.detectForVideo(live,lastStamp).landmarks[0],live.videoWidth,live.videoHeight,now/1000)
     const event=engine.push(f,now/1000)
     if(!rec.classList.contains('focused'))draw(live,engine.preview(f),false,true,monitor)
     monitor.hidden=false;live.classList.add('underlay')
     if(!rec.classList.contains('focused'))showLiveAngles(f)
     $('focus').disabled=false
     displayResult(event)
     tracking.textContent=f?.uncertain?tr('Bein unsicher · Winkel ausgeblendet'):f?.overlap?tr('Knie und Ellenbogen überlagern sich'):f?tr('Neigung zum Schwungrad (+) oder zum Rollsitz (−)'):tr('Zeige Kopf, Hände und Füße von der Seite.')
    }catch{fallback();return}
   }else if(now-changed>1300)displayResult(engine.push(null,now/1000))
   liveFrame=requestAnimationFrame(tick)
  }
  liveFrame=requestAnimationFrame(tick)
 }catch{fallback()}
 function fallback(){
  if(id!==cameraId)return
  live.classList.remove('underlay');monitor.hidden=true;showLiveAngles(null)
  displayResult({state:'off'});focusView(false)
  tracking.textContent=tr('Live-Erkennung nicht verfügbar. Kameravorschau aktiv.')
 }
}
async function openCamera(selected=''){
 stopCamera();playing(false);startCoach()
 live.classList.remove('underlay')
 const id=cameraId
 $('record').disabled=true;lockDevices(true)
 if(!rec.open)rec.showModal()
 $('recText').textContent=tr('Kamerazugriff erlauben …')
 try{
  const source=selected?{deviceId:{exact:selected}}:{facingMode:{ideal:'environment'}}
  const input=await navigator.mediaDevices.getUserMedia({video:{...source,width:{ideal:1280},height:{ideal:720}},audio:false})
  if(id!==cameraId||!rec.open){input.getTracks().forEach(t=>t.stop());return}
  live.srcObject=stream=input
  input.getVideoTracks()[0].addEventListener('ended',()=>{
   if(id!==cameraId||capture)return
   stopCamera();focusView(false);displayResult({state:'off'});lockDevices(false);$('record').disabled=true
   $('recText').textContent=tr('Verbindung verloren. Suche die Kamera erneut.')
  })
  $('recText').textContent=(pm?tr('PM5 verbunden'):tr('Nur Video'))+tr(' · Vorschau ohne Aufnahme')
  $('record').disabled=!globalThis.MediaRecorder
  if(!globalThis.MediaRecorder)$('recText').textContent=tr('Dieser Browser unterstützt nur die Vorschau.')
  lockDevices(false);refreshDevices();trackLive(id)
 }catch{
  if(id!==cameraId)return
  lockDevices(false)
  displayResult({state:'off'})
  $('recText').textContent=tr('Kamera nicht verfügbar. Prüfe die Browserfreigabe oder wähle eine andere Kamera.')
 }
}
$('camera').onclick=()=>{
 const opening=openCamera()
 if(+voice.value)speak('start')
 return opening
}
device.onchange=()=>openCamera(device.value)
$('refresh').onclick=()=>stream?refreshDevices():openCamera()
navigator.mediaDevices?.addEventListener?.('devicechange',()=>{if(rec.open&&!exampleMode)refreshDevices()})
$('large').onclick=()=>{$('large').setAttribute('aria-pressed',String(rec.classList.toggle('large')))}
$('recClose').onclick=()=>rec.close()
rec.oncancel=e=>{if(capture)e.preventDefault()}
rec.onclose=()=>{stopCamera();rec.classList.remove('large','focused');$('record').textContent=tr('Aufnahme starten');$('recClose').hidden=false}
$('record').onclick=()=>{
 if(capture){$('record').disabled=true;recorder.stop();clearInterval(recTimer);return}
 let delay=5
 $('record').disabled=true;lockDevices(true)
 $('recText').textContent=tr('Start in 5 s')
 recTimer=setInterval(()=>{
  if(--delay>0){$('recText').textContent=tr('Start in ')+delay+' s';return}
  clearInterval(recTimer)
  try{
   const parts=[];recorder=new MediaRecorder(stream)
   recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   recorder.onstop=()=>{
    const seconds=(performance.now()-capture.start)/1000,events=capture.events
    capture=null;stopCamera();rec.close()
    recorder.ondataavailable=recorder.onstop=null
    if(parts.length)analyse(new Blob(parts,{type:recorder.mimeType}),events,seconds)
    else message(tr('Die Aufnahme enthält keine Videodaten.'))
   }
   recorder.start(1000);capture={start:performance.now(),events:[]}
   $('recClose').hidden=true;$('record').disabled=false;$('record').textContent=tr('Stoppen und analysieren')
   const elapsed=()=>$('recText').textContent=tr('Aufnahme · ')+stamp((performance.now()-capture.start)/1000)+(pm?tr(' · PM5 verbunden'):'')
   elapsed();recTimer=setInterval(elapsed,250)
  }catch{rec.close();message(tr('Aufnahme fehlgeschlagen. Bitte ein Video öffnen.'))}
 },1000)
}

// A browser may restore form fields after a WebContent process restart.
// Rebuild the summary independently of the ephemeral player URL.
function showDetached(saved,reason){
 restored=saved
 document.body.classList.add('detached')
 $('resume').hidden=false
 $('uploadLabel').textContent=tr('Anderes Video')
 $('reopen').textContent=saved.frames?tr('Video verbinden'):tr('Video öffnen')
 $('resumeTitle').textContent=reason??tr('Analyse noch nicht abgeschlossen')
 $('resumeInfo').textContent=tr('Öffne „')+(saved.name||tr('dein Video'))+tr('“ erneut, um die Analyse zu starten.')
 if(!saved.frames)return
 try{
  frames=saved.frames;duration=saved.duration;sampled=plan(duration).length>1
  rescan()
  const at=saved.position==null?'':tr(' bei ')+precise(saved.position)
  $('resumeTitle').textContent=reason??tr('Analyse verfügbar · Video neu verbinden')
  $('resumeInfo').textContent=tr('Die Messwerte sind im Tab gespeichert. Ziehe „')+saved.name+tr('“ hierher oder wähle die Datei aus, um die Wiedergabe')+at+tr(' ohne neue Analyse fortzusetzen.')
 }catch(e){
  console.error(e)
  $('report').hidden=true
  restored.frames=null
  forget()
 }
}
$('dismiss').onclick=reset
function chooseOriginal(t){
 requestedTime=t
 $('originalFile').click()
}
function reconnect(file){
 if(!file||!restored)return
 if(restored.frames&&!matches(restored,file)){
  message(tr('Die Datei passt nicht zu dieser Analyse. Wähle das Original „')+restored.name+tr('“ oder starte mit „Anderes Video“ eine neue Analyse.'))
  return
 }
 analyse(file)
}
$('reopen').onclick=()=>chooseOriginal(null)
$('originalFile').onchange=e=>{reconnect(e.target.files[0]);e.target.value=''}
$('resume').ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';$('resume').classList.add('dragging')}
$('resume').ondragleave=e=>{if(!$('resume').contains(e.relatedTarget))$('resume').classList.remove('dragging')}
$('resume').ondrop=e=>{
 e.preventDefault()
 $('resume').classList.remove('dragging')
 requestedTime=null
 reconnect(e.dataTransfer.files[0])
}
const lastAnalysis=recall()
if(lastAnalysis)showDetached(lastAnalysis)

// Relabel in place so changing the language cannot drop a camera recording,
// the current video, edits or the Bluetooth connection.
onLanguage(()=>{
 setVoices()
 $('connect').querySelector('span').textContent=tr(pm?'PM5 verbunden':'PM5 verbinden')
 $('play').ariaLabel=tr(active?'Pausieren':'Abspielen')
 $('speed').textContent=String(rate).replace('.',decimalMark)+'×'
 $('reportToggle').textContent=tr($('reportBody').hidden?'Einblenden':'Ausblenden')
 $('record').textContent=tr('Aufnahme starten')
 $('focus').textContent=tr('Fokus')
 $('soundError').hidden=true
 lastGraph=null
 if(restored){showDetached(restored);return}
 $('uploadLabel').textContent=tr('Video öffnen')
 if(!demo&&$('busy').hidden)renderReport()
 render()
})

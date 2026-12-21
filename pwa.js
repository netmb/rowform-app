import {tr,onLanguage} from './language.js'
const el=id=>document.getElementById(id)
const menu=el('appMenu'),panel=el('install'),retry=el('retryOffline')
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
let promptEvent,registration
function instructions(){
 el('installTitle').textContent=standalone?'RowForm':tr('RowForm installieren')
 el('appLabel').textContent=standalone?tr('App-Status'):tr('App installieren')
 menu.setAttribute('aria-label',standalone?tr('Offline-Status prüfen'):tr('App installieren und Offline-Status prüfen'))
 el('nativeInstall').hidden=standalone||!promptEvent
 el('installHelp').textContent=standalone?tr('Du nutzt RowForm als App. Öffne sie für den ersten Start mit Internetzugang.'):
  ios?tr('Öffne RowForm in Safari. Tippe auf „Teilen“ und „Zum Home-Bildschirm“. Aktiviere „Als Web-App öffnen“, falls angezeigt, und tippe auf „Hinzufügen“.'):
  promptEvent?tr('Installiere RowForm, um sie direkt über das App-Symbol zu öffnen.'):
  /Mac/.test(navigator.platform)?tr('Wähle in Safari „Ablage“ → „Zum Dock hinzufügen“. In Chrome findest du die Installation im Browsermenü.'):
  tr('Öffne das Browsermenü und wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.')
}
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault()
 promptEvent=event
 instructions()
})
el('nativeInstall').onclick=async()=>{
 if(!promptEvent)return
 try{await promptEvent.prompt()}finally{promptEvent=null;instructions()}
}
function status(state,title,text){
 menu.dataset.state=el('offlineState').dataset.state=state
 menu.title=title
 el('offlineState').textContent=title
 el('offlineDetail').textContent=text
 retry.hidden=state!=='error'
}
function failure(){
 status('error',tr('Offlinebetrieb noch nicht verfügbar'),tr('Öffne die App direkt in Safari oder Chrome mit Internetzugang. Prüfe, ob genügend Speicher frei ist. Die Online-Analyse bleibt verfügbar.'))
}
function update(){
 status('busy',tr('Neue Version verfügbar'),tr('Sichere deine Aufnahmen und schließe alle RowForm-Fenster. Beim nächsten Start wird die neue Version aktiv.'))
}
function check(){
 if(registration?.waiting)return update()
 if(!registration?.installing)registration?.active?.postMessage('rowform:check')
}
async function register(){
 if(!isSecureContext||!('serviceWorker' in navigator)){
  status('unsupported',tr('Nur online verfügbar'),tr('Für den Offlinebetrieb braucht RowForm HTTPS oder localhost und einen Browser mit Service-Worker-Unterstützung.'))
  return
 }
 status('busy',tr('Offline-Version wird vorbereitet …'),tr('App, KI-Modell und Stimmen belegen rund 60 MB. Lass RowForm beim ersten Laden geöffnet.'))
 try{
  registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
  function watch(){
   const worker=registration.installing
   if(!worker)return check()
   worker.addEventListener('statechange',()=>{
    if(worker.state==='redundant')failure()
    if(worker.state==='installed'&&registration.active)update()
    if(worker.state==='activated')check()
   })
  }
  registration.onupdatefound=watch
  watch()
 }catch{failure()}
}
navigator.serviceWorker?.addEventListener('message',({data})=>{
 if(data?.app!=='rowform')return
 if(data.state==='error')failure()
 if(data.state==='busy')status('busy',tr('Offline-Version wird geladen · ')+Math.floor(100*data.progress/data.total)+' %',tr('App, KI-Modell und Stimmen werden lokal gespeichert. Lass RowForm geöffnet.'))
 if(data.state==='ready')status('ready',tr('Offline bereit'),standalone?tr('Videoanalyse, Kamera und Sprachhinweise sind auf diesem Gerät verfügbar.'):tr('App, KI-Modell und Stimmen sind in diesem Browser verfügbar. Starte die installierte App einmal online und prüfe dort den Status.'))
})
instructions()
menu.onclick=()=>{panel.showModal();check()}
el('installClose').onclick=()=>panel.close()
retry.onclick=register
onLanguage(()=>{
 instructions()
 if(menu.dataset.state==='unsupported'||menu.dataset.state==='error')register()
 else check()
})
window.addEventListener('pageshow',check)
register()

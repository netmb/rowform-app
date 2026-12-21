import {cues} from './coach.js'
export const voices={
 de:{f01:'Klar · F01',s07:'Studio · S07',m10:'Tief · M10'},
 en:{heart:'Heart · US',emma:'Emma · UK',michael:'Michael · US'}
}
export const speakers=Object.values(voices).flatMap(group=>Object.keys(group))
export const clips=['arms','start','repeat','each',...Object.keys(cues).filter(k=>k!=='arms')]

// Use one AudioContext for the session. Decode only the selected voice.
// A slow request for an older cue must never play over a newer correction.
export function coachAudio({createContext,fetchAudio,onError}){
 const buffers=new Map()
 let context,source,revision=0
 function stop(){
  revision++
  if(source){
   source.stop()
   source.disconnect()
   source=null
  }
 }
 function load(speaker,key){
  const path='audio/'+speaker+'/'+key+'.wav'
  if(!buffers.has(path)){
   const pending=fetchAudio(path).then(async response=>{
    if(!response.ok)throw Error(path)
    return context.decodeAudioData(await response.arrayBuffer())
   }).catch(error=>{buffers.delete(path);throw error})
   buffers.set(path,pending)
  }
  return buffers.get(path)
 }
 async function play(speaker,key){
  stop()
  const token=revision
  try{
   context??=createContext()
   const ready=context.state==='running'?Promise.resolve():context.resume()
   const sound=load(speaker,key)
   const [,buffer]=await Promise.all([ready,sound])
   if(token!==revision)return
   const player=context.createBufferSource()
   player.buffer=buffer
   player.connect(context.destination)
   player.onended=()=>{
    if(source===player){source=null;player.disconnect()}
   }
   player.start()
   source=player
   for(const name of clips)load(speaker,name).catch(()=>{})
  }catch{
   if(token===revision)onError()
  }
 }
 return {play,stop}
}

import {measure} from './motion.js'

// One tab-local snapshot. Never store file contents, pixel data or URLs.
const key='rowform.analysis.v1'
// Keep frequent playhead updates separate from the much larger pose snapshot.
const cursor=key+'.position'
export function rememberPosition(t){
 if(!Number.isFinite(t)||t<0)return
 try{sessionStorage.setItem(cursor,String(t))}catch{/* Playback must work without storage. */}
}
const fields=['t','points','sideIndex','handOffset','hipConfidence','shoulderConfidence',
 'legConfidence','thighConfidence','wristConfidence','uncertain','overlap','edited','manual']
function pack(f){
 const data=Object.fromEntries(fields.map(k=>[k,f[k]]))
 if(f.original)data.original=pack(f.original)
 return data
}
function unpack(data){
 const f=pack(data)
 if(f.points){
  if(f.points.length!==7||!f.points.every(p=>p.length===2&&p.every(Number.isFinite)))throw Error('Pose')
  Object.assign(f,measure(f.points))
 }
 if(f.original)f.original=unpack(f.original)
 return f
}
export function matches(saved,file){
 return !!saved&&saved.name===file.name&&saved.size===file.size&&saved.modified===file.lastModified
}
export function forget(){
 try{sessionStorage.removeItem(key);sessionStorage.removeItem(cursor)}catch{/* Storage may be disabled. */}
}
export function remember(file,video,frames=[]){
 if(!file?.name)return
 try{
  const {name,size,lastModified:modified}=file
  if(!frames.length)sessionStorage.removeItem(cursor)
  const data={name,size,modified}
  if(frames.length){
   data.duration=video.duration
   data.width=video.videoWidth
   data.height=video.videoHeight
   data.frames=frames.map(pack)
  }
  sessionStorage.setItem(key,JSON.stringify(data))
 }catch{/* A quota error must never interrupt viewing the video. */}
}
export function recall(){
 try{
  const saved=JSON.parse(sessionStorage.getItem(key))
  if(!saved||typeof saved.name!=='string')return null
  if(saved.frames){
   if(!(saved.duration>0&&Number.isFinite(saved.duration))||!saved.frames.length)throw Error('Duration')
   const position=Number(sessionStorage.getItem(cursor)??NaN)
   if(Number.isFinite(position)&&position>=0&&position<=saved.duration)saved.position=position
   let last=-1
   saved.frames=saved.frames.map(data=>{
    if(!Number.isFinite(data.t)||data.t<=last||data.t>=saved.duration)throw Error('Time')
    last=data.t
    return unpack(data)
   })
  }
  return saved
 }catch{forget();return null}
}

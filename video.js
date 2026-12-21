import {tr,decimalMark} from './language.js'
// A Safari WebContent crash occurred inside JavaScriptCore's async iterator
// optimizer during a scan. Keep WebKit off the async generator pipeline.
export function useDecoder(browser,available){
 const webkit=browser?.vendor==='Apple Computer, Inc.'||/iPad|iPhone|iPod/.test(browser?.userAgent??'')
 return available&&!webkit
}

// The rest of the analysis uses a fixed 10 Hz grid. Decode the file in order,
// separately from the video element used for playback and seeking.
export async function openDecoder(file,duration){
 const {Input,BlobSource,MP4,QTFF,WEBM,MATROSKA,VideoSampleSink}=await import('./lib/mediabunny.min.mjs')
 const input=new Input({source:new BlobSource(file),formats:[MP4,QTFF,WEBM,MATROSKA]})
 try{
  const track=await input.getPrimaryVideoTrack()
  if(!track||!await track.canDecode())throw Error(tr('Keine direkte Videodekodierung'))
  const sink=new VideoSampleSink(track)
  // Reuse the container index, but let the decoder seek to each new window.
  async function* samples([start,end]){
   const times=Array.from({length:end-start},(_,i)=>Math.min((start+i)/10+.0005,duration-.000001))
   let tick=start
   for await(const sample of sink.samplesAtTimestamps(times)){
    if(!sample)throw Error(tr('Videobild fehlt'))
    try{
     if(Math.abs(sample.timestamp-tick/10)>.12)throw Error(tr('Zeitstempel weicht ab'))
     yield sample
     tick++
    }finally{sample.close()}
   }
   if(tick!==end)throw Error(tr('Video unvollständig dekodiert'))
  }
  return {samples,close:()=>input.dispose()}
 }catch(e){input.dispose();throw e}
}

// Compare sparse luminance samples. An unchanged picture and a frozen pose
// over a moving picture are different failure modes. Ignore brief holds.
function grid({data,width,height}){
 const result=new Uint8Array(32*18)
 for(let i=0;i<result.length;i++){
  const x=Math.floor((i%32+.5)*width/32),y=Math.floor((Math.floor(i/32)+.5)*height/18)
  const p=4*(y*width+x)
  result[i]=(data[p]+2*data[p+1]+data[p+2])/4
 }
 return result
}
export class StalledScan extends Error{
 constructor(t){
  super(tr('Ab ')+t.toFixed(1).replace('.',decimalMark)+tr(' s blieben Bild oder Gelenkpunkte stehen.'))
  this.t=t
 }
}
export function scanGuard(){
 let still,pose
 return (image,f)=>{
  const pixels=grid(image)
  if(!still||pixels.some((v,i)=>v!==still.pixels[i]))still={pixels,t:f.t}
  if(f.t-still.t>=3)throw new StalledScan(still.t)
  if(!f.points){pose=null;return}
  if(!pose||[1,3,4].some(i=>Math.hypot(...f.points[i].map((v,k)=>v-pose.points[i][k]))>.035*f.size)){
   pose={pixels,t:f.t,points:f.points}
  }else if(f.t-pose.t>=2){
   let changed=0
   for(let i=0;i<pixels.length;i++)if(Math.abs(pixels[i]-pose.pixels[i])>30)changed++
   if(changed>pixels.length*.05)throw new StalledScan(pose.t)
  }
 }
}
export function scanWarning(frames,duration,count){
 const length=duration.toFixed(1).replace('.',decimalMark)+tr(' s Video')
 if(!count)return length+tr(' · Kein vollständiger Durchzug erkannt. Prüfe, ob Hände, Beine und Kopf von der Seite sichtbar sind.')
 let gap=0
 for(const f of frames){
  gap=f.stroke==null?gap+1:0
  if(gap>=100||duration>=12&&count===1)
   return length+' · '+(count===1?tr('Nur ein Schlag erkannt.'):tr('Längere Abschnitte ohne erkannten Schlag.'))+tr(' Die Auswertung gilt nur für die erkannten Schläge.')
 }
 return ''
}

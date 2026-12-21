import {segment} from './motion.js'

// Half-open intervals [start,end), in tenths of a second throughout.
// Keep the original media clock even when most of a long file is skipped.
export function plan(duration){
 const end=Math.ceil(duration*10)
 if(duration<=120)return [[0,end]]
 const count=Math.max(3,Math.min(12,Math.ceil(duration/300)))
 return Array.from({length:count},(_,i)=>{
  const start=Math.round((end-150)*i/(count-1))
  return [start,start+150]
 })
}
export function around(seconds,duration){
 const end=Math.ceil(duration*10)
 const start=Math.max(0,Math.min(end-300,Math.round(seconds)*10-150))
 return [start,Math.min(end,start+300)]
}
export function missing([start,end],ranges){
 const todo=[]
 for(const [a,b] of ranges){
  if(a>=end)break
  if(start<a)todo.push([start,a])
  start=Math.max(start,b)
 }
 if(start<end)todo.push([start,end])
 return todo
}
export const ticks=ranges=>ranges.reduce((n,[a,b])=>n+b-a,0)

// Rebuild only from observations. Split even at a one-tick unscanned gap,
// so phase detection and recovery timing never bridge separate samples.
export function indexFrames(frames){
 const byTick=new Map(),ranges=[],strokes=[]
 let first=0
 for(let i=0;i<frames.length;i++){
  const tick=Math.round(frames[i].t*10)
  byTick.set(tick,frames[i])
  if(i+1<frames.length&&Math.round(frames[i+1].t*10)===tick+1)continue
  const block=frames.slice(first,i+1)
  ranges.push([Math.round(block[0].t*10),tick+1])
  const local=segment(block)
  for(const f of block)if(f.stroke!=null)f.stroke+=strokes.length
  strokes.push(...local)
  first=i+1
 }
 return {byTick,ranges,strokes}
}
export function atTime(byTick,t,duration){
 const pos=Math.min(Math.ceil(duration*10)-1,Math.floor(t*10))
 const a=byTick.get(pos)
 if(!a)return
 return byTick.get(Math.round(t*10))??a
}

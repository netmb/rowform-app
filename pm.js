import {tr} from './language.js'
const uuid=code=>'ce0600'+code+'-43e5-11e4-916c-0800200c9a66'
export function packets(){
 let buffer=[],total=0,expected=0,count=0
 return function(data){
  if(data.byteLength<2)return
  const header=data.getUint8(0),n=header&15,all=header>>4,seq=data.getUint8(1)
  if(!all||n>9||data.byteLength<2+2*n){count=0;return}
  if(!count||seq!==expected||all!==total){
   buffer=[];count=0;total=all
   if(seq>1)return
  }
  expected=seq+1
  for(let i=0;i<n;i++)buffer.push(data.getUint16(2+i*2,true))
  if(++count===total){count=0;return buffer}
 }
}
export function parse(code,v){
 const word=i=>v.getUint16(i,true),byte=i=>v.getUint8(i)
 if(code==='32'&&v.byteLength>=9)return {rate:byte(5),pulse:byte(6)===255?null:byte(6),pace:word(7)/100}
 if(code==='35'&&v.byteLength>=20)return {length:byte(6)/100,drive:byte(7)/100,recovery:word(8)/100,peak:Math.round(word(12)*.44482216),average:Math.round(word(14)*.44482216),number:word(18)}
 if(code==='36'&&v.byteLength>=9)return {watts:word(3),number:word(7)}
}
export async function connect(onData,onClose){
 const device=await navigator.bluetooth.requestDevice({filters:[{namePrefix:'PM5'},{services:[uuid('00')]}],optionalServices:[uuid('30')]})
 device.addEventListener('gattserverdisconnected',onClose,{once:true})
 try{
  const server=await device.gatt.connect(), service=await server.getPrimaryService(uuid('30')),curve=packets()
  const supported=[]
  for(const code of ['32','35','36','3d']){
   try{
    const attr=await service.getCharacteristic(uuid(code))
    attr.addEventListener('characteristicvaluechanged',event=>{
     const v=event.target.value
     if(code==='3d'){
      const values=curve(v)
      if(values?.length>1)onData({curve:values})
     }else{
      const data=parse(code,v)
      if(data)onData(data)
     }
    })
    await attr.startNotifications()
    supported.push(code)
   }catch{}
  }
  if(!supported.length||!server.connected)throw Error(tr('Keine Schlagdaten verfügbar.'))
  return {device,curve:supported.includes('3d')}
 }catch(error){device.gatt.disconnect();throw error}
}
export function summary(data){
 const max=Math.max(...data)
 if(!max)return ''
 const peak=data.indexOf(max),position=Math.round(100*peak/(data.length-1))
 let highest=0,dip=Infinity,double=false
 for(const y of data){
  if(y>highest)highest=y
  if(highest>.38*max){
   if(y>dip+.12*max)double=true
   if(y<highest-.12*max)dip=Math.min(dip,y)
  }
 }
 return tr('Kraftmaximum bei ')+position+tr(' % des Kurvenverlaufs. ')+(double?tr('Einbruch mit erneutem Kraftanstieg. Übergänge prüfen.'):tr('Kein ausgeprägter zweiter Anstieg.'))
}

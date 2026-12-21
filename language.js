import {english} from './english.js'

const listeners=[]
export function onLanguage(fn){listeners.push(fn)}
export function preferredLanguage(locale){
 try{
  const saved=localStorage.getItem('rowform.language')
  if(['de','en'].includes(saved))return saved
 }catch{}
 return /^de(-|$)/i.test(locale)?'de':'en'
}
export let language=typeof document==='undefined'?'de':preferredLanguage(navigator.language)
export let decimalMark=language==='en'?'.':','
export function tr(label){
 if(language==='de'||typeof label!=='string')return label
 const key=label.trim()
 const text=english[key]
 return typeof text==='string'?label.replace(key,()=>text):label
}
export function setLanguage(next){
 if(next!=='de'&&next!=='en')return
 language=next
 decimalMark=language==='en'?'.':','
 try{localStorage.setItem('rowform.language',next)}catch{}
 for(const update of listeners)update()
}

// Bind only the original static page labels. Runtime values such as file names
// and device names are never passed through the page translator.
if(typeof document!=='undefined'&&document.getElementById('language')){
 const select=document.getElementById('language')
 const bindings=[]
 const walker=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT)
 while(walker.nextNode()){
  const node=walker.currentNode
  if(node.parentElement.matches('script,style'))continue
  const label=node.data
  if(english[label.trim()])bindings.push(()=>{node.data=tr(label)})
 }
 for(const element of document.querySelectorAll('[title],[aria-label]')){
  for(const name of ['title','aria-label']){
   const label=element.getAttribute(name)
   if(label&&english[label])bindings.push(()=>element.setAttribute(name,tr(label)))
  }
 }
 function update(){
  document.documentElement.lang=language
  select.value=language
  for(const apply of bindings)apply()
 }
 update()
 onLanguage(update)
 select.onchange=()=>setLanguage(select.value)
}

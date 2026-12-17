const originLMS='https://eclass.yeonsung.ac.kr'
const tidy=s=>(s||'').replace(/\s+/g,' ').trim()
const textOf=el=>tidy(el?.textContent)
const coursePath='/course/view.php', taskPath='/mod/assign/view.php'
function target(href,path){
 try{
   const u=new URL(href,originLMS+'/'), id=u.searchParams.get('id')
   if(u.origin===originLMS && u.pathname===path && /^[1-9]\d{0,8}$/.test(id) &&
     [...u.searchParams.keys()].every(k=>k==='id'))return Number(id)
 }catch{}
}
function links(doc,path){
 const map=new Map()
 for(const a of doc.querySelectorAll('a[href]')){
   if(a.closest('[hidden], [aria-hidden=true],.hidden,.d-none'))continue
   const id=target(a.getAttribute('href'),path)
   if(id){
     const name=textOf(a).replace(/\s+(과제|Assignment)$/i,'')
     if(name||!map.has(id))map.set(id,name)
   }
 }
 return map
}
function parseTask(doc,id,title,course){
 const rows=[...doc.querySelectorAll('tr, .form-group, .submissionstatustable li, [data-region="activity-dates"] > div')]
 const labels=rows.map(el=>[textOf(el.firstElementChild).replace(/[:：\s]/g,''),textOf(el)])
 const status=labels.filter(([l])=>/^(제출상태|제출여부|제출상황|Submissionstatus)$/i.test(l))
 if(!status.length)return null
 if(!status.every(([,v])=>/미제출|제출\s*안\s*함|제출하지\s*않|제출한.*없|제출물.*없|no submissions?|nothing has been submitted|not submitted/i.test(v)))return null
 const dates=labels.filter(([l])=>/^(종료일시|종료일|제출마감일시|제출마감일|마감일시|마감일|마감|제출기한|duedate|due)$/i.test(l))
 const times=new Set()
 for(const [,s] of dates){
   const matches=[...s.matchAll(/(20\d\d)\s*[년./-]\s*(\d\d?)\s*[월./-]\s*(\d\d?)일?(?:\s*\([^)]*\))?[,\s]+(오전|오후)?\s*(\d{1,2}):(\d\d)(?!\d)/g)]
   if(matches.length!==1)return null
   const [,y,m,d,ap,h,min]=matches[0]
   if(ap && (+h<1||+h>12) || +h>23 || +min>59)return null
   const hour=ap?(+h%12+(ap==='오후'?12:0)):+h
   const stamp=y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0')+'T'+String(hour).padStart(2,'0')+':'+min
   const date=new Date(stamp+'Z')
   if(!Number.isFinite(+date)||date.toISOString().slice(0,16)!==stamp)return null
   times.add(stamp)
 }
 if(times.size!==1)return null
 const [due,time]=[...times][0].split('T')
 if(Date.parse(due+'T'+time+':00+09:00')<=Date.now())return null
 const heading=textOf(doc.querySelector('.activity-header h2, #region-main h2, .activity-header h1, .page-content h2'))
 const name=heading&&!/^(과제|Assignment)$/i.test(heading)?heading:title
 const subject=textOf(doc.querySelector('.breadcrumb a[href*="/course/view.php"],.coursename'))||course
 if(!name||!subject)return null
 return {id,title:name.slice(0,180),course:subject.slice(0,100),due,time}
}
async function read(path,id){
 const r=await fetch(originLMS+path+'?id='+id,{credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(9000)})
 if(!r.ok||!r.headers.get('content-type')?.includes('text/html'))throw Error()
 const tpl=document.createElement('template')
 tpl.innerHTML=await r.text()
 tpl.content.querySelectorAll('script,style,noscript').forEach(n=>n.remove())
 if(tpl.content.querySelector('input[type=password]'))throw Error()
 return tpl.content
}
let busy=false
const report=status=>chrome.storage.local.set({status})
async function scan(manual){
 if(busy)return
 if(document.querySelector('input[type=password]')||location.pathname.includes('/login/')){
   if(manual)await report('로그인 후 다시 실행하세요.')
   return
 }
 const current=target(location.href,taskPath)
 const found=links(document,taskPath)
 const courses=links(document,coursePath)
 if(!current&&!found.size&&!courses.size){
   if(manual)await report('강좌 링크를 찾지 못했어요. 내 강좌 또는 과제 상세 화면에서 다시 시도하세요.')
   return
 }
 const {auto,last}=await chrome.storage.local.get(['auto','last'])
 if(!manual&&(!auto||Date.now()-(last||0)<300000))return
 busy=true
 try{
   await report('강좌와 과제를 확인 중…')
   const jobs=new Map(), assignments=[]
   let errors=0
   if(current)jobs.set(current,{})
   for(const [id,title] of found)jobs.set(id,{title})
   if(!current&&!target(location.href,coursePath)){
     for(const [cid,course] of [...courses].slice(0,12)){
       if(jobs.size>=30)break
       try{
         const doc=await read(coursePath,cid)
         for(const [id,title] of links(doc,taskPath))jobs.set(id,{course,title})
       }catch{errors++}
     }
   }
   for(const [id,meta] of [...jobs].slice(0,30)){
     try{
       const doc=id===current?document:await read(taskPath,id)
       const a=parseTask(doc,id,meta.title,meta.course)
       if(a)assignments.push(a)
     }catch{errors++}
   }
   let summary='등록 가능한 미제출 과제가 없어요. 인식되지 않으면 공지를 선택해서 가져오세요.'
   if(assignments.length){
     const r=await chrome.runtime.sendMessage({type:'sync',assignments})
     if(r.error){await report(r.error);return}
     summary='신규 '+r.added+'건 · AI 계획 '+r.aiCount+'건 · 건너뜀 '+r.skipped+'건 '+r.warning
   }
   await chrome.storage.local.set({last:Date.now(),status:new Date().toLocaleTimeString()+' · '+Math.min(jobs.size,30)+'건 확인 · '+summary+(errors?' · 읽기 실패 '+errors+'건':'')})
 }catch{await report('등록 실패 · 서버를 확인하고 다시 시도하세요.')}
 finally{busy=false}
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 if(msg.type==='scan'){reply(true);scan(true)}
})
setTimeout(()=>scan(false),1800)


// Chat metadata is small. Load messages only when opening a conversation.
const chatKey='campus-projects-v1',pending=new Set()
const chatConsentKey='campus-chat-gemini-enabled'
let rooms=[],activeId='',chatConsent=false,opening=0
const room=()=>rooms.find(r=>r.id===activeId)||rooms[0]
const projectNames=()=>[...new Set(rooms.map(r=>r.subject).filter(Boolean))]
const recentRooms=subject=>rooms.filter(r=>r.subject===subject).sort((a,b)=>b.updated-a.updated)
const roomTitle=r=>r.title||r.messages?.find(m=>m.who==='me')?.text.slice(0,55)||'새 채팅'
function makeRoom(subject){
 const r={id:crypto.randomUUID(),subject,messages:[],updated:Date.now(),revision:0,loaded:true}
 rooms.unshift(r)
 return r
}
function localValue(key,fallback=null){
 try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
}
function rememberActive(){
 try{localStorage.setItem('campus-current-chat',JSON.stringify(activeId))}catch{}
}
async function importBrowserChats(){
 const old=localValue(chatKey)
 const list=old?.rooms?.slice()||[]
 const legacy=localValue('campus-chat',[])
 if(legacy.length&&!list.some(r=>r.messages?.length)){
  for(const m of legacy){
   const subject=m.from==='course'?m.course||'':''
   let r=list.find(x=>x.subject===subject)
   if(!r){r={id:crypto.randomUUID(),subject,messages:[],updated:0};list.push(r)}
   r.messages.push(m)
   r.updated=Math.max(r.updated,m.at||0)
  }
  if(list.length)try{localStorage.setItem(chatKey,JSON.stringify({rooms:list,activeId:old?.activeId}))}catch{}
 }
 const done=localValue('campus-chat-imported',{})
 for(const r of list){
  if(!r.messages?.length&&!r.subject)continue
  const stamp=r.updated+'-'+r.messages.length
  if(done[r.id]===stamp)continue
  await api('chats','POST',{...r,messages:r.messages.map(m=>({...m,at:m.at||r.updated||0}))})
  done[r.id]=stamp
  try{localStorage.setItem('campus-chat-imported',JSON.stringify(done))}catch{}
 }
 return old?.activeId
}
const outPrefix='campus-unsaved:'
async function sendBatch(batch){
 const key=outPrefix+batch.id+':'+(batch.messages[0]?.id||'empty')
 try{localStorage.setItem(key,JSON.stringify(batch))}catch{}
 const body=JSON.stringify(batch)
 const response=await fetch('/api/chats',{method:'POST',headers:{'Content-Type':'application/json'},
  body,keepalive:new Blob([body]).size<50000})
 if(!response.ok)throw Error('대화를 저장하지 못했어요. 서버 연결을 확인하고 새로고침하세요.')
 try{localStorage.removeItem(key)}catch{}
}
async function saveChat(r=room()){
 const messages=r.messages.filter(m=>!m.saved)
 if(!messages.length&&r.stored)return
 for(const m of messages)m.id??=crypto.randomUUID()
 const batch={id:r.id,subject:r.subject,updated:r.updated,revision:r.revision||0,messages}
 await sendBatch(batch)
 r.stored=true
 for(const m of messages)m.saved=true
}
async function fetchRoom(r){
 if(!r.stored||pending.has(r.id)||r.messages?.some(m=>!m.saved))return
 const data=await api('chats/'+r.id)
 if(pending.has(r.id))return
 Object.assign(r,data,{loaded:true,messages:data.messages.map(m=>({...m,saved:true}))})
}
async function olderMessages(){
 const r=room(),cursor=r.before
 if(!cursor)return
 const data=await api('chats/'+r.id+'?before='+cursor)
 if(room()!==r||cursor!==r.before||r.revision!==data.revision||!$('#history'))return
 const h=$('#history'),previous=h.scrollHeight
 r.messages.unshift(...data.messages.map(m=>({...m,saved:true})))
 r.before=data.before
 h.innerHTML=historyHtml()
 h.scrollTop+=h.scrollHeight-previous
}
async function getIndex(){
 const index=await api('chats')
 for(const info of index){
  const old=rooms.find(r=>r.id===info.id)
  if(!old)rooms.push({...info,stored:true})
  else if(!pending.has(info.id)&&!old.messages?.some(m=>!m.saved)&&old!==room())Object.assign(old,info,{stored:true})
 }
}
async function initChats(){
 chatConsent=localValue(chatConsentKey)===true
 let previous
 try{
  previous=await importBrowserChats()
  for(const key of Object.keys(localStorage).filter(k=>k.startsWith(outPrefix))){
   const batch=localValue(key)
   if(batch)await sendBatch(batch)
  }
 }catch{toast('일부 이전 대화를 옮기지 못했어요. 원래 기록은 브라우저에 남아 있어요.')}
 try{
  await getIndex()
  const last=localValue('campus-current-chat')||previous
  activeId=(rooms.find(r=>r.id===last&&r.title)||rooms.find(r=>r.title)||rooms[0]||makeRoom('')).id
  await fetchRoom(room())
  rememberActive()
 }catch{
  if(!rooms.length)makeRoom('')
  if(!room().messages)makeRoom('')
  activeId=rooms.find(r=>r.messages).id
  toast('저장된 대화를 불러오지 못했어요. 서버 연결을 확인해 주세요.')
 }
}
async function enterRoom(r){
 const token=++opening
 if(!r)return
 if(!r.stored&&r.subject)await saveChat(r)
 await fetchRoom(r)
 if(token!==opening)return
 activeId=r.id
 for(const old of rooms){
  if(old!==r&&old.stored&&!pending.has(old.id)&&!old.messages?.some(m=>!m.saved))delete old.messages
 }
 rememberActive()
 if(modal.open)modal.close()
 go(5)
 $('#question textarea').focus({preventScroll:true})
}
function openProject(subject){
 return enterRoom(recentRooms(subject)[0]||makeRoom(subject))
}
async function showArchive(){
 await getIndex()
 const all=rooms.filter(r=>r.title||r.messages?.length).sort((a,b)=>b.updated-a.updated)
 popup('전체 채팅 기록','<input type="search" id="chatSearch" placeholder="과목명이나 채팅 제목 검색" aria-label="채팅 검색"><div id="chatResults"></div>')
 const input=$('#chatSearch'),out=$('#chatResults')
 function find(){
  const query=input.value.trim().toLowerCase()
  const matches=all.filter(r=>(r.subject+' '+roomTitle(r)).toLowerCase().includes(query))
  let count=0
  out.replaceChildren()
  function more(){
   for(const r of matches.slice(count,count+30)){
    const button=document.createElement('button')
    button.className='archiveChat'
    button.innerHTML='<small>'+esc(r.subject||'일반 채팅')+' · '+new Date(r.updated).toLocaleDateString('ko-KR')+'</small><b>'+esc(roomTitle(r))+'</b>'
    button.onclick=()=>enterRoom(r).catch(err=>toast(err.message))
    out.append(button)
   }
   count+=30
   if(matches.length>count){
    const next=document.createElement('button')
    next.textContent='더 보기'
    next.onclick=()=>{next.remove();more()}
    out.append(next)
   }
  }
  more()
  if(!matches.length)out.textContent='일치하는 채팅이 없어요.'
 }
 input.oninput=find
 find();input.focus()
}

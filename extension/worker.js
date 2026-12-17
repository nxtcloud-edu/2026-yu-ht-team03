chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 if(sender.origin!=='https://eclass.yeonsung.ac.kr'||msg.type!=='sync')return
 async function sync(){
   const {ai}=await chrome.storage.local.get('ai')
   const response=await fetch('http://127.0.0.1:8000/api/eclass/sync',{
     method:'POST',credentials:'omit',redirect:'error',
     headers:{'Content-Type':'application/json','X-Campus-On':'eclass'},
     body:JSON.stringify({assignments:msg.assignments,ai:!!ai})
   })
   if(!response.ok)throw Error('서버 오류 '+response.status+' · Campus ON 재시작 필요')
   return response.json()
 }
 sync().then(reply).catch(e=>reply({error:e.message.startsWith('서버')?e.message:'Campus ON 서버를 8000번에서 실행하세요.'}))
 return true
})

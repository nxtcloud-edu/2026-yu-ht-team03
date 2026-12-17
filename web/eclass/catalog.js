// Shared by the demo LMS and the Campus ON importer.
const DemoClass=(()=>{
 const home=location.origin+'/eclass/'
 const db=new Promise((resolve,reject)=>{
   const req=indexedDB.open('campus-on-eclass',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('data')
   req.onerror=()=>reject(req.error)
   req.onsuccess=()=>resolve(req.result)
 })
 async function store(id,value){
   const conn=await db
   return new Promise((resolve,reject)=>{
     const tx=conn.transaction('data',value===undefined?'readonly':'readwrite')
     const s=tx.objectStore('data')
     const r=value===undefined?s.get(id):s.put(value,id)
     tx.oncomplete=()=>resolve(r.result)
     tx.onabort=()=>reject(tx.error)
   })
 }
 async function read(){
   const res=await fetch(home+'courses.json',{cache:'no-store'})
   if(!res.ok)throw Error('강좌 목록을 불러오지 못했습니다.')
   const classes=await res.json()
   const extras=await store('posts')||[]
   const uploads=await store('uploads')||[]
   for(const [i,c] of classes.entries()){
     const due='2026-12-'+(18+i)
     c.notices=[
       {id:c.id+'-work',title:c.task+' 제출 안내',body:c.body,date:'2026-12-17',due,time:i%2?'23:59':'18:00',minutes:[90,45,120,60,90,75][i],file:c.docs[1].file},
       {id:c.id+'-lesson',title:c.docs[0].title+' 강의자료 안내',body:c.info,date:'2026-12-15',file:c.docs[0].file}
     ]
     for(const p of extras.filter(x=>x.course===c.id))c.notices.unshift(p)
     for(const d of uploads.filter(x=>x.course===c.id))c.docs.push(d)
   }
   return classes
 }
 async function publish(post){
   const posts=await store('posts')||[]
   await store('posts',[...posts,post])
   localStorage.setItem('campus-on-post',post.id)
 }
 async function upload(course,file){
   if(file.size>6*1024*1024||await file.slice(0,5).text()!=='%PDF-')throw Error('6MB 이하 PDF를 선택해 주세요.')
   const uploads=await store('uploads')||[]
   const title=file.name.replace(/\.pdf$/i,'')
   if(uploads.some(d=>d.course===course&&d.title===title))throw Error('같은 제목의 자료가 있어요.')
   const id=crypto.randomUUID()+'.pdf'
   await store(id,new Blob([file],{type:'application/pdf'}))
   await store('uploads',[...uploads,{course,file:id,title,kind:'추가 자료',upload:true}])
   localStorage.setItem('campus-on-post',id)
 }
 return {home,read,store,publish,upload}
})()

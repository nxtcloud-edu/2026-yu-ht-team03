let library=null
const docLinks=new Map()
function libraryCard(c){
 const docs=c.docs.map(d=>`<div class="material"><span>PDF</span><a href="${docLinks.get(d.file)}" target="_blank" rel="noopener">${esc(d.title)}</a>
 <a href="${docLinks.get(d.file)}" download="${esc(d.title)}.pdf" aria-label="${esc(d.title)} 다운로드">${icon('download',17)}</a></div>`).join('')
 const posts=c.notices.map(n=>`<details><summary>${esc(n.title)}</summary><p class="pre">${esc(n.body)}</p>
 <small>${n.due?'제출 마감 '+n.due+' '+n.time:'게시일 '+n.date}</small>
 ${n.file?'<p><a href="'+docLinks.get(n.file)+'" target="_blank" rel="noopener">첨부 PDF 열기 ↗</a></p>':''}</details>`).join('')
 return `<article class="lesson"><div class="line"><h3>${esc(c.name)}</h3><div class="spacer"></div><a href="/eclass/#${c.id}" target="_blank" rel="noopener">강의실 ↗</a></div>
 <div class="lesson-grid"><div><b>과목 공지 · ${c.notices.length}</b>${posts}</div><div><b>자료실 · ${c.docs.length}</b>${docs}</div></div></article>`
}
function courseMaterials(){
 const c=library?.classes.find(c=>c.name===course)
 if(!course)return ''
 return c?libraryCard(c):'<div class="lesson line"><span>이 과목에 연결된 PDF가 없어요.</span>'+btn('lms','E-Class 자료 확인','light')+'</div>'
}
function showLibrary(){
 const connected=!!localStorage.getItem('demo-class-connected')
 const list=library?.classes||[]
 const count=list.reduce((s,c)=>s+c.notices.length,0)
 const files=list.reduce((s,c)=>s+c.docs.length,0)
 return `<section class="panel class-connect">
 <div class="line"><h3>시연용 E-Class 연동</h3><div class="spacer"></div><a href="/eclass/" target="_blank" rel="noopener">임시 E-Class 열기 ↗</a></div>
 <p>강좌 링크를 연결하면 공지와 PDF를 저장하고 제출 기한이 있는 과제를 일정에 등록해요.</p>
 <form id="classLink"><input required type="url" aria-label="임시 E-Class 링크" value="${esc(DemoClass.home)}"><button class="primary">${icon('cloud-download')}${library?'다시 동기화':'연동하고 가져오기'}</button></form>
 <p class="hint" id="classStatus" role="status">${library?(connected?'연동됨':'자동 연동 꺼짐')+' · '+list.length+'과목 · 공지 '+count+'건 · PDF '+files+'개 · '+library.stamp:'시연용 링크가 입력되어 있어요. 확장 프로그램 없이 사용할 수 있어요.'}</p>
 <div class="line"><button data-act="realLms" class="muted">실제 학교 공지 직접 가져오기 ↗</button>
 ${connected?'<div class="spacer"></div><button data-act="unlink" class="muted">자동 연동 해제</button>':''}${(library||connected)?(connected?'':'<div class="spacer"></div>')+'<button data-act="lmsReset" class="danger">연동 데이터 삭제</button>':''}</div>
 </section>${library?'<section class="panel library">'+list.map(libraryCard).join('')+'</section>':''}`
}
function openLibrary(v){
 for(const url of docLinks.values()) URL.revokeObjectURL(url)
 docLinks.clear()
 library=v
 for(const [file,blob] of Object.entries(v?.files||{}))docLinks.set(file,URL.createObjectURL(blob))
}
async function syncLibrary(input,manual){
 if(!input.startsWith(DemoClass.home)&&input!==DemoClass.home.slice(0,-1))throw Error('위의 임시 E-Class 링크를 사용하세요.')
 const u=new URL(input)
 if(!['/eclass','/eclass/','/eclass/index.html'].includes(u.pathname))throw Error('강좌 목록 링크를 입력해 주세요.')
 const classes=await DemoClass.read()
 const old=await DemoClass.store('library')
 const files={}
 const docs=classes.flatMap(c=>c.docs)
 await Promise.all(docs.map(async d=>{
   if(old?.files[d.file]&&!manual){files[d.file]=old.files[d.file];return}
   if(d.upload){files[d.file]=await DemoClass.store(d.file);return}
   const response=await fetch(DemoClass.home+d.file,{cache:'no-cache'})
   const blob=await response.blob()
   if(!response.ok||(await blob.slice(0,5).text())!=='%PDF-')throw Error('PDF를 가져오지 못했어요. 다시 시도하세요.')
   files[d.file]=blob
 }))
 const saved={...old?.saved}
 const current=(await api('items')).items
 let added=0
 for(const c of classes){
   for(const n of c.notices){
     if(!n.due||saved[n.id])continue
     const source='/eclass/#'+c.id+'/notice/'+n.id
     const title=n.title.replace(/ 제출 안내$/,'')
     const match=current.find(t=>!t.portfolio&&(t.note.includes(source)||(t.title===title&&t.course===c.name&&t.due===n.due)))
     if(match){saved[n.id]=match.id;continue}
     const item=await api('items','POST',{title,course:c.name,due:n.due,time:n.time,minutes:n.minutes||60,important:gap(n.due)<=1,note:n.body+'\n\nE-Class 공지 · '+source})
     saved[n.id]=item.id
     added++
   }
 }
 const value={classes,files,saved,stamp:new Date().toLocaleString('ko-KR')}
 await DemoClass.store('library',value)
 localStorage.setItem('demo-class-connected',DemoClass.home)
 openLibrary(value)
 if(page!==5&&!modal.open)await load()
 toast('공지와 자료 동기화 완료 · 새 일정 '+added+'건')
}
async function syncOnce(input,manual=false){
 const action=()=>syncLibrary(input,manual)
 if(navigator.locks)await navigator.locks.request('campus-on-import',action)
 else await action()
}
document.addEventListener('submit',async e=>{
 if(e.target.id!=='classLink')return
 e.preventDefault()
 const b=e.target.querySelector('button')
 b.disabled=true
 const status=$('#classStatus')
 status.textContent='과목별 공지와 자료를 불러오는 중…'
 try{await syncOnce(e.target.querySelector('input').value.trim(),true)}
 catch(err){status.textContent=err.message}
 finally{b.disabled=false}
})
async function resetLinked(){
 if(!confirm('E-Class에서 가져온 과제와 저장된 공지·자료를 지울까요?\n직접 추가한 과제와 시간표는 그대로 남아요. 다시 연동하면 과제를 다시 가져와요.'))return
 await api('eclass/linked','DELETE')
 await DemoClass.store('library',null)
 localStorage.removeItem('demo-class-connected')
 openLibrary(null)
 await load()
 render()
 toast('E-Class 연동 데이터를 지웠어요. 다시 연동할 수 있어요.')
}
async function startLibrary(){
 const cache=await DemoClass.store('library')
 if(cache){openLibrary(cache);render()}
 const url=localStorage.getItem('demo-class-connected')
 if(url && JSON.stringify(cache?.classes)!==JSON.stringify(await DemoClass.read()))await syncOnce(url)
}
window.addEventListener('storage',async e=>{
 const url=localStorage.getItem('demo-class-connected')
 if(e.key==='campus-on-post'&&url)syncOnce(url).catch(err=>toast(err.message))
 if(e.key==='demo-class-connected'&&page===6)startLibrary().catch(err=>toast(err.message))
})

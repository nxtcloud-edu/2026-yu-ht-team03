const $=s=>document.querySelector(s), dialog=$('dialog')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let classes=[],timer
function notice(s){
 $('output').textContent=s
 clearTimeout(timer)
 timer=setTimeout(()=>$('output').textContent='',3000)
}
$('#copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(DemoClass.home);notice('연동 링크를 복사했어요.')}
 catch{prompt('아래 주소를 복사해 주세요.',DemoClass.home)}
}
const link=(c,n)=>'<a href="#'+c.id+'/notice/'+n.id+'">'+esc(n.title)+'</a>'
const pdf=d=>'<a href="'+(d.url||d.file)+'" target="_blank" rel="noopener"><span class="pdf">PDF</span>'+esc(d.title)+'</a>'
const entries=c=>c.notices.slice(0,3).map(n=>'<div class="entry">'+link(c,n)+'<time>'+n.date+'</time></div>').join('')
function overview(c){
 return `<article><div class="course-title"><div class="tag"><span>교과</span>학부</div>
 <a href="#${c.id}"><strong>${c.name} ${c.section}</strong><span class="meta">${c.dept} / ${c.teacher}</span></a>
 <a href="#${c.id}">강의실 입장 〉</a></div>
 <div class="split"><section><h2><a href="#${c.id}/notice">강의 공지</a></h2>${entries(c)}</section>
 <section><h2><a href="#${c.id}/files">자료실</a></h2>${c.docs.map(d=>'<div class="entry">'+pdf(d)+'<small>'+d.kind+'</small></div>').join('')}</section></div>
 <button class="fold" aria-expanded="true">닫기 ▴</button></article>`
}
function board(c,files){
 const list=files?c.docs:c.notices
 return `<div class="between"><h1>${files?'자료실':'과목 공지'}</h1>
 ${files?'<button class="outline" id="addPdf">PDF 등록</button><input hidden type="file" accept=".pdf" id="pickPdf">':'<button class="outline" id="post">공지 작성</button>'}</div>
 <section class="board"><div class="between"><small>전체 게시물 <b>${list.length}</b>건</small><small>1 / 1</small></div>
 <table><thead><tr><th>번호</th><th>제목</th><th>작성자</th><th>${files?'분류':'작성일'}</th><th>${files?'파일':'마감'}</th></tr></thead>
 <tbody>${list.map((v,i)=>'<tr><td>'+(list.length-i)+'</td><td>'+(files?pdf(v):link(c,v))+'</td><td>'+c.teacher+'</td><td>'+(files?v.kind:v.date)+'</td><td>'+(files?'<a download="'+esc(v.title)+'.pdf" href="'+(v.url||v.file)+'">다운로드</a>':v.due||'—')+'</td></tr>').join('')}</tbody></table>
 <div class="search"><input type="search" aria-label="제목 검색" placeholder="제목 검색"><button class="outline" id="clear">초기화</button></div></section>`
}
function compose(c){
 dialog.innerHTML=`<form><h1>공지 작성</h1><small>시연용 공지는 이 브라우저에 저장됩니다.</small>
 <label>제목<input name="title" maxlength="120" required></label>
 <label>내용<textarea name="body" rows="4" maxlength="4000" required></textarea></label>
 <label>제출 마감 (선택)<input type="datetime-local" name="due"></label>
 <div class="between"><button type="button" class="outline">취소</button><button>게시하기</button></div></form>`
 $('dialog .outline').onclick=()=>dialog.close()
 $('dialog form').onsubmit=async e=>{
   e.preventDefault()
   const data=new FormData(e.target)
   const [due,time]=data.get('due').split('T')
   const title=data.get('title').trim(), body=data.get('body').trim()
   if(!title||!body)return
   await DemoClass.publish({course:c.id,id:crypto.randomUUID(),title,body,due,time,date:new Date().toLocaleDateString('sv-SE')})
   dialog.close();await render();notice('공지 게시 완료')
 }
 dialog.showModal()
}
async function render(){
 for(const d of classes.flatMap(c=>c.docs))if(d.url)URL.revokeObjectURL(d.url)
 classes=await DemoClass.read()
 for(const d of classes.flatMap(c=>c.docs))if(d.upload)d.url=URL.createObjectURL(await DemoClass.store(d.file))
 const [id,tab,nid]=location.hash.slice(1).split('/')
 const c=classes.find(v=>v.id===id)
 if(dialog.open)dialog.close()
 if(!c){
   $('main').innerHTML='<div class="wrap"><div class="heading"><h1>나의 강좌 <b>6</b></h1><span class="meta">2026학년도 2학기</span></div>'+classes.map(overview).join('')+'</div>'
   for(const b of document.querySelectorAll('.fold'))b.onclick=()=>{
     const folded=b.closest('article').classList.toggle('collapsed')
     b.setAttribute('aria-expanded',!folded);b.textContent=folded?'열기 ▾':'닫기 ▴'
   }
   return
 }
 const files=tab==='files'
 $('main').innerHTML=`<section class="banner"><h1>${c.name} (${c.id}-2026-${c.section})</h1>${c.dept} &nbsp; / &nbsp; ${c.teacher}</section>
 <div class="layout"><aside><a href="#${id}">강의실 홈</a><a class="${tab==='notice'?'here':''}" href="#${id}/notice">과목 공지</a>
 <a class="${files?'here':''}" href="#${id}/files">자료실</a><a href="./">전체 강좌</a></aside>
 <div class="inner"><div class="crumb"><a href="./">나의 강좌</a>　/　<a href="#${id}">${c.name}</a>　/　${files?'자료실':tab?'과목 공지':'홈'}</div>
 ${tab?board(c,files):'<div class="featured"><h2><a href="#'+id+'/notice">과목 공지　＋</a></h2>'+entries(c)+'</div>'+board(c,true)}
 </div></div>`
 if($('#post'))$('#post').onclick=()=>compose(c)
 if($('#addPdf')){
   $('#addPdf').onclick=()=>$('#pickPdf').click()
   $('#pickPdf').onchange=async e=>{
     const file=e.target.files[0]
     if(!file)return
     try{await DemoClass.upload(c.id,file);await render();notice('PDF 등록 완료')}
     catch(err){notice(err.message)}
   }
 }
 const search=$('input[type=search]')
 search.oninput=()=>document.querySelectorAll('tbody tr').forEach(row=>row.hidden=!row.cells[1].textContent.toLowerCase().includes(search.value.trim().toLowerCase()))
 $('#clear').onclick=()=>{search.value='';search.oninput()}
 const n=c.notices.find(x=>x.id===nid)
 if(n){
   dialog.innerHTML='<h2>'+esc(n.title)+'</h2><small>'+c.name+' · '+n.date+'</small><p>'+esc(n.body)+'</p>'+(n.due?'<p><b>마감 '+n.due+' '+n.time+'</b></p>':'')+(n.file?pdf(c.docs.find(d=>d.file===n.file)):'')+'<p><button>닫기</button></p>'
   $('dialog button').onclick=()=>dialog.close()
   dialog.onclose=()=>{if(location.hash.endsWith('/'+nid))history.replaceState(null,'','#'+id+'/notice')}
   dialog.showModal()
 }
 window.scrollTo(0,0)
}
window.addEventListener('hashchange',render)
render().catch(()=>$('main').textContent='저장 공간을 확인하고 새로고침해 주세요.')

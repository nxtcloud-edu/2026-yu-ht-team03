const $=s=>document.querySelector(s), modal=$('#modal')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(n,w=19)=>'<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n].map(([tag,a])=>'<'+tag+' '+Object.entries(a).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
const btn=(a,label,cls='',hint='')=>'<button type="button" data-act="'+a+'" class="'+cls+'" '+(hint?'aria-label="'+hint+'" title="'+hint+'"':'')+'>'+label+'</button>'
let tasks=[],cards=[],today,ai,page=0,filter=0,month,selected='',course='',timer,dialogId=0
const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),dt=s=>new Date(s+'T00:00:00'),plus=(s,n)=>{let d=dt(s);d.setDate(d.getDate()+n);return iso(d)}
const gap=s=>Math.round((dt(s)-dt(today))/86400000),day=s=>['일','월','화','수','목','금','토'][dt(s).getDay()]
const colors=['#7963ed','#339acb','#eb9251','#27ae90','#de709f','#5674d9']
const courses=()=>[...new Set([...tasks.map(t=>t.course),...(library?.classes||[]).map(c=>c.name)])]
const color=c=>colors[Math.max(0,courses().indexOf(c))%colors.length]
function toast(s){$('#toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3500)}
async function api(url,method='GET',data){
 const r=await fetch('/api/'+url,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const v=await r.json()
 if(!r.ok)throw Error(typeof v.detail==='string'?v.detail:'입력값과 날짜를 확인해 주세요.')
 return v
}
async function load(){
 const v=await api('items');today=v.today;ai=v.ai;month??=dt(today)
 tasks=v.items.filter(t=>!t.portfolio);cards=v.items.filter(t=>t.portfolio).reverse()
 render()
}
const nav=['대시보드','내 일정','과제 관리','포트폴리오','AI 비서','E-Class']
function render(){
 $('#side').innerHTML=btn('nav0','<span class="logo">'+icon('graduation-cap',26)+'</span>Campus <em>ON</em>','brand')+
 '<small>메뉴</small>'+nav.map((n,i)=>btn('nav'+i,icon(['layout-dashboard','calendar-days','list-checks','folder-open','sparkles','book-open'][i])+n,'nav '+(page===i?'active':''))).join('')+
 '<hr><small>내 과목</small><div class="subjects">'+courses().map((c,i)=>btn('course'+i,'<i style="background:'+color(c)+'"></i>'+esc(c),'nav '+(course===c?'active':''))).join('')+'</div><footer>'+
 btn('settings',icon('settings')+'설정','nav')+'</footer>'
 $('#top').innerHTML=btn('menu',icon('menu'),'mobile','메뉴')+'<h1>'+nav[page]+'</h1><div class="spacer"></div><span class="date">'+icon('calendar-days',17)+today.replace('-','년 ').replace('-','월 ')+'일 ('+day(today)+')</span>'+btn(page===3?'portfolio':'new',icon('plus',18)+(page===3?'새 포트폴리오':'일정 추가'),'primary')
 $('#view').innerHTML=[dashboard,calendarPage,allTasks,portfolio,chat,showLibrary][page]()
}
function sort(list){return [...list].sort((a,b)=>a.done-b.done||a.due.localeCompare(b.due)||b.important-a.important||a.time.localeCompare(b.time))}
function rows(list){
 return sort(list).map(t=>'<div class="row '+(t.done?'done':'')+'">'+btn('done'+t.id,t.done?icon('check',15):'','box',t.done?'완료 취소':'완료하기')+
 btn('edit'+t.id,'<span class="details"><b>'+esc(t.title)+'</b><span><label style="color:'+color(t.course)+'">'+esc(t.course)+'</label> · '+icon('clock-3',13)+t.time+' · '+t.minutes+'분</span></span><span class="badge '+(t.done?'gray':gap(t.due)<=0?'red':gap(t.due)<3?'orange':'')+'">'+(t.done?'완료':gap(t.due)<0?'기한 지남':gap(t.due)===0?'D-Day':'D-'+gap(t.due))+'</span>','rowbtn')+'</div>').join('')||'<div class="empty">해당하는 일정이 없어요.</div>'
}
function dashboard(){
 const list=tasks.filter(t=>gap(t.due)<3&&(!t.done||gap(t.due)>=0)),n=list.filter(t=>t.done).length,pct=Math.round(100*n/(list.length||1))
 const pending=sort(tasks.filter(t=>!t.done))
 const l=filter===1?list.filter(t=>!t.done):filter===2?list.filter(t=>t.done):list
 return '<section class="hero"><div class="eyebrow">'+icon('sparkles',17)+' CAMPUS ON · AI 플래너</div><h2>오늘은 <em>'+(list.length-n)+'개의 할 일</em>이 있어요</h2><p>'+(pending.length?'먼저 <strong>'+esc(pending[0].title)+'</strong>부터 시작해 볼까요?':'공지를 등록하면 우선순위에 맞춰 계획을 세워 드려요.')+'</p>'+btn('notice',icon('sparkles',17)+'공지 AI 분석','primary')+btn('plan','오늘의 계획 '+icon('arrow-right',16),'light')+'</section>'+
 '<div class="grid"><div><section class="panel"><div class="line"><h3>오늘의 할 일</h3><span class="count">'+n+' / '+list.length+'</span><div class="spacer"></div>'+btn('nav2','전체 보기 '+icon('chevron-right',15),'muted')+'</div><div class="progress"><div style="width:'+pct+'%"></div></div>'+
 '<div class="tabs">'+['전체','진행 중','완료'].map((v,i)=>btn('tab'+i,v,filter===i?'chosen':'')).join('')+'</div>'+rows(l)+'<p class="hint">오늘부터 모레까지 마감인 일정과 기한을 넘긴 할 일을 표시해요.</p></section></div><div>'+calendar()+
 '<section class="panel upcoming"><div class="line"><h3>다가오는 마감</h3></div>'+pending.slice(0,3).map(t=>btn('edit'+t.id,'<span class="stamp">'+t.due.slice(5).replace('-','/')+'</span><strong>'+esc(t.title)+'</strong>','next')).join('')+(pending.length?'':'예정된 마감이 없어요.')+'</section></div></div>'+
 (tasks.some(t=>t.demo)?'<p class="hint">예시 일정이 포함되어 있습니다. 설정에서 예시만 삭제할 수 있어요.</p>':'')
}
function calendar(){
 const y=month.getFullYear(),m=month.getMonth(),a=new Date(y,m,1).getDay(),num=new Date(y,m+1,0).getDate()
 let cells=[...'일월화수목금토'].map(v=>'<small>'+v+'</small>').join('')
 for(let i=0;i<Math.ceil((a+num)/7)*7;i++){
 let d=new Date(y,m,i-a+1),s=iso(d),list=tasks.filter(t=>t.due===s&&!t.done)
 cells+=btn('day'+s,'<span>'+d.getDate()+'</span><div>'+list.slice(0,3).map(t=>'<i style="background:'+color(t.course)+'"></i>').join('')+'</div>',(s===(selected||today)?'picked ':'')+(m!==d.getMonth()?'fade':''),s)
 }
 return '<section class="panel calendar"><div class="line"><h3>'+y+'년 '+(m+1)+'월</h3><div class="spacer"></div>'+btn('prev',icon('chevron-left',17),'','이전 달')+btn('next',icon('chevron-right',17),'','다음 달')+'</div><div class="days">'+cells+'</div></section>'
}
function calendarPage(){return '<div class="grid">'+calendar()+'<section class="panel"><h3>'+(selected||today)+'</h3>'+rows(tasks.filter(t=>t.due===(selected||today)))+btn('new','이 날짜에 추가','light')+'</section></div>'}
function allTasks(){return '<section class="panel"><div class="line"><h3>'+esc(course||'전체 과목')+'</h3><div class="spacer"></div>'+btn('notice','공지 분석','light')+'</div>'+rows(tasks.filter(t=>!course||t.course===course))+courseMaterials()+'</section>'}
function portfolio(){return '<section class="panel"><h3>프로젝트 기록</h3><p>과제나 프로젝트 파일을 올려 포트폴리오 초안을 만들고 편집하세요.</p>'+btn('portfolio',icon('upload')+' 파일로 초안 만들기','primary')+cards.map(t=>'<article><h3>'+esc(t.title)+'</h3><p class="pre">'+esc(t.note)+'</p>'+btn('edit'+t.id,'편집','light')+btn('download'+t.id,'Markdown 저장','light')+'</article>').join('')+'</section>'}
function chat(){return '<section class="panel"><h3>일정 도우미</h3><p>'+(ai?'Gemini 연결 설정됨':'로컬 모드 · 일정 조회, 계획 추천, 마감일 변경을 지원해요.')+'</p><div id="history"></div><form id="question"><input required maxlength="300" placeholder="예: 웹 프로그래밍 마감 내일로 미뤄줘"><button class="primary">전송</button></form>'+['오늘 할 일','이번 주 마감','과제 우선순위'].map((v,i)=>btn('ask'+i,v,'light')).join('')+consent()+'</section>'}
function plan(list=tasks.filter(t=>!t.done&&gap(t.due)<3)){
 let n=0
 return sort(list).map((t,i)=>{n+=t.minutes;return (i+1)+'. '+t.title+' ('+t.minutes+'분)\n'+t.due+' '+t.time+' 마감 · '+(t.note?t.note.slice(0,120):'요구사항 확인 → 작업 → 제출 확인')}).join('\n\n')+(n?'\n\n예상 작업 시간 '+n+'분':'예정된 작업이 없어요.')
}
function popup(title,content){dialogId++;modal.innerHTML='<div class="line"><h3>'+title+'</h3><div class="spacer"></div>'+btn('close',icon('x'),'','닫기')+'</div>'+content;if(!modal.open)modal.showModal()}
function consent(){return ai?'<label class="agree"><input type="checkbox" id="ai"> Gemini로 분석 (입력 내용과 파일 또는 일정 정보를 Google에 전송)</label>':'<p class="hint">로컬 분석 사용 중 · Gemini 키 설정 시 AI 분석 가능</p>'}
function editor(t={},port=t.portfolio){
 const f=(k,l,v,type='text',attr='')=>'<label>'+l+'<input name="'+k+'" type="'+type+'" value="'+esc(v)+'" '+attr+' required></label>'
 popup(port?'포트폴리오 편집':t.id?'일정 수정':'일정 추가','<form id="editor">'+(!port&&!t.id?btn('notice',icon('sparkles')+' 공지에서 자동 입력','light'):'')+f('title','제목',t.title,'text','maxlength="180"')+(port?'':f('course','과목',t.course||course||'기타','text','list="courses" maxlength="100"')+'<datalist id="courses">'+courses().map(c=>'<option value="'+esc(c)+'">').join('')+'</datalist><div class="fields">'+f('due','마감일',t.due??(selected||today),'date')+f('time','마감 시간',t.time||'23:59','time')+'</div><div class="fields">'+f('minutes','예상 소요 시간 (분)',t.minutes||60,'number','min="5" max="1440"')+'<label class="agree"><input type="checkbox" name="important" '+(t.important?'checked':'')+'>중요 일정</label></div>')+'<label>'+(port?'내용':'메모 · 제출 조건')+'<textarea maxlength="24000" name="note" rows="'+(port?12:3)+'">'+esc(t.note)+'</textarea></label><div class="line">'+(t.id?btn('remove'+t.id,'삭제','danger'):'')+'<div class="spacer"></div><button class="primary">저장하기</button></div></form>')
 $('#editor').onsubmit=async e=>{
 e.preventDefault();let data=Object.fromEntries(new FormData(e.target));if(!data.title.trim())return
 try{await api('items'+(t.id?'/'+t.id:''),t.id?'PUT':'POST',{...t,...data,due:port?today:data.due,portfolio:!!port,important:!!data.important,minutes:+data.minutes||60,demo:false})
 modal.close();filter=0;if(port)page=3;await load();toast('저장했어요.')}catch(err){alert(err.message)}
 }
}
async function captureTab(){
 const token=dialogId
 let stream
 const error=$('#error')
 try{
   if(!navigator.mediaDevices?.getDisplayMedia)throw Error('PC Chrome에서 열거나 이미지 파일을 첨부하세요.')
   stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser'},audio:false,selfBrowserSurface:'exclude',monitorTypeSurfaces:'exclude'})
   const track=stream.getVideoTracks()[0]
   if(track.getSettings().displaySurface!=='browser')throw Error('창이나 전체 화면 대신 E-Class 탭을 선택하세요.')
   const video=document.createElement('video')
   video.muted=true
   video.srcObject=stream
   await video.play()
   if(token!==dialogId||!modal.open)return
   const canvas=document.createElement('canvas')
   const scale=Math.min(1,2000/video.videoWidth,1600/video.videoHeight)
   canvas.width=video.videoWidth*scale
   canvas.height=video.videoHeight*scale
   canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height)
   track.stop()
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.91))
   if(!blob||!blob.size)throw Error('화면이 비어 있어요. 다시 시도하세요.')
   if(token!==dialogId||!modal.open)return
   const transfer=new DataTransfer()
   transfer.items.add(new File([blob],'eclass.jpg',{type:'image/jpeg'}))
   $('#extract input[type=file]').files=transfer.files
   $('#preview').replaceChildren(canvas)
   error.textContent=''
 }catch(err){error.textContent=err.name==='NotAllowedError'?'탭 공유를 취소했어요.':err.message}
 finally{stream?.getTracks().forEach(t=>t.stop())}
}
function analyze(port=false,value='',lms=false){
 popup(port?'포트폴리오 만들기':lms?'E-Class 가져오기':'공지 AI 분석',(lms?`
 <p><a target="_blank" href="https://eclass.yeonsung.ac.kr/" rel="noopener">연성대 E-Class 열기 ↗</a></p>
 <div class="lms"><b>설치 없이 과제 한 건 읽기</b>
 <p>로그인 후 과제명과 마감이 보이는 탭을 선택하세요. 한 장만 캡처하고 공유를 종료해요.</p>
 <button type="button" id="capture" class="primary">E-Class 화면 읽기</button>
 <div id="preview"></div><small>개인정보가 없는지 확인하세요. 아래에서 Gemini 사용을 선택하고 분석할 때만 이미지가 전송됩니다.</small></div>
 <details><summary>로그인 후 자동 등록 · Chrome 확장 설치</summary>
 <p>프로젝트의 extension 폴더를 사용하거나 <a href="/api/eclass/extension.zip" download>확장 ZIP 다운로드</a> 후 압축을 푸세요.</p>
 <p>chrome://extensions → 개발자 모드 → 압축해제된 확장 프로그램 로드 → 해당 폴더 선택. 기존에 설치했다면 새로고침하세요.</p>
 <p>확장 아이콘에서 ‘로그인 후 자동 등록’을 켜고 E-Class를 다시 여세요. 표시된 링크를 통해 마감이 확인된 미제출 과제를 가져옵니다.</p></details>`:'')+
 '<form id="extract"><label>'+(port?'프로젝트 설명 또는 본인 역할':'공지 한 건')+'<textarea rows="6" placeholder="[웹 프로그래밍] 홈페이지 제작&#10;마감일 12월 24일 오후 6시&#10;ZIP 형식 제출">'+esc(value)+'</textarea></label><label>첨부파일 · 6MB 이하<input type="file" accept=".txt,.md,.py,.js,.pdf,.pptx,.docx,.jpg,.png,.jpeg,.webp"></label><small>TXT, MD, 코드, PDF(앞 25쪽), PPTX, DOCX · 이미지는 Gemini 필요</small>'+consent()+'<button class="primary">분석 후 확인하기</button><p id="error"></p></form>')
 const token=dialogId
 if(lms){
   $('#capture').onclick=captureTab
   $('#extract input[type=file]').onchange=()=>$('#preview').replaceChildren()
 }
 $('#extract').onsubmit=async e=>{
 e.preventDefault();const f=e.target,button=f.querySelector('button'),file=f.querySelector('[type=file]').files[0]
 button.disabled=true;button.textContent='분석 중…'
 try{
 if(file?.size>6291456)throw Error('6MB 이하 파일을 선택하세요.')
 const data=file?await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(file)}):''
 let v=await api('analyze','POST',{mode:port?'portfolio':'notice',text:f.querySelector('textarea').value,file:data,filename:file?.name,ai:!!$('#ai')?.checked})
 if(token===dialogId&&modal.open)editor({title:v.title,course:v.course,note:v.note,due:v.due||'',minutes:v.minutes,time:v.time,important:v.important},port)
 }catch(err){f.querySelector('#error').textContent=err.message}
 finally{button.disabled=false;button.textContent='분석 후 확인하기'}
 }
}
async function ask(s){
 let history=$('#history'),list=sort(tasks.filter(t=>!t.done)),reply=''
 history.innerHTML+='<p class="bubble">'+esc(s)+'</p>'
 const change=/미뤄|옮겨|바꿔|변경/.test(s)
 if(change){
 let matches=list.filter(t=>s.includes(t.title)||s.includes(t.course))
 if(matches.length===1){
 let due=(await api('analyze','POST',{mode:'notice',text:s})).due
 if(due){editor({...matches[0],due});return}
 }
 reply='과제 제목과 변경할 날짜를 함께 알려 주세요. 예: ER 다이어그램 제출 내일로 변경'
 }else if($('#ai')?.checked){
 reply=(await api('analyze','POST',{mode:'chat',ai:true,text:s+'\n'+JSON.stringify(list).slice(0,28000)})).answer
 }else if(/오늘|계획|내일|이번 주|우선|과제|일정|마감/.test(s)){
 reply=plan(list.filter(t=>s.includes('내일')?gap(t.due)===1:s.includes('오늘')?gap(t.due)<=0:s.includes('이번 주')?gap(t.due)<=6-(dt(today).getDay()+6)%7:true))
 }else reply='로컬 모드에서는 오늘 할 일, 이번 주 마감, 과제 우선순위, 과제명과 변경 날짜를 입력할 수 있어요.'
 history.innerHTML+='<p class="pre">'+esc(reply)+'</p>'
}
document.addEventListener('submit',e=>{if(e.target.id==='question'){e.preventDefault();const input=e.target.querySelector('input');ask(input.value).catch(err=>toast(err.message));input.value=''}})
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-act]'),a=b?.dataset.act
 if(!a)return
 const id=Number(a.match(/\d+$/)?.[0]),t=[...tasks,...cards].find(x=>x.id===id)
 if(a!=='menu')$('#side').classList.remove('show')
 try{
 if(a==='menu')$('#side').classList.toggle('show')
 else if(a.startsWith('nav')){page=id;selected=course='';month=dt(today);filter=0;render()}
 else if(a.startsWith('course')){course=courses()[id];page=2;render()}
 else if(a.startsWith('day')){page=1;selected=a.slice(3);month=dt(selected);render()}
 else if(a==='prev'||a==='next'){month=new Date(month.getFullYear(),month.getMonth()+(a==='prev'?-1:1),1);render()}
 else if(a.startsWith('tab')){filter=id;render()}
 else if(a.startsWith('done')){await api('items/'+id,'PUT',{...t,done:!t.done});await load()}
 else if(a.startsWith('edit'))editor(t)
 else if(a.startsWith('remove')&&confirm('삭제할까요?')){await api('items/'+id,'DELETE');modal.close();await load()}
 else if(a==='close')modal.close()
 else if(a==='new')editor()
 else if(a==='notice'||a==='portfolio'||a==='realLms')analyze(a==='portfolio','',a==='realLms')
 else if(a==='unlink'){localStorage.removeItem('demo-class-connected');render();toast('자동 연동을 해제했어요. 저장된 자료와 일정은 유지됩니다.')}
 else if(a==='plan')popup('오늘의 추천 계획','<p>마감일이 빠른 순으로, 같은 날짜에는 중요 일정을 먼저 배치했어요.</p><p class="pre">'+esc(plan())+'</p>')
 else if(a.startsWith('ask'))await ask(b.textContent)
 else if(a==='settings')popup('설정','<p>이 PC의 SQLite에 저장되는 개인용 서비스입니다.</p><p>'+(ai?'Gemini 키 설정됨 · 분석 시 전송 여부 선택':'로컬 모드 · Gemini를 사용하려면 서버에 GEMINI_API_KEY 환경 변수를 설정하고 재시작하세요.')+'</p>'+btn('demo','예시 일정 삭제','light')+btn('seed','빈 목록에 예시 추가','light'))
 else if(a==='demo'||a==='seed'){await api('sample',a==='demo'?'DELETE':'POST');modal.close();course='';await load()}
 else if(a.startsWith('download')){let link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['# '+t.title+'\n\n'+t.note],{type:'text/markdown'}));link.download=t.title+'.md';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)}
 }catch(err){toast(err.message)}
})
async function init(){
 const hash=location.hash
 if(hash.startsWith('#eclass='))history.replaceState(null,'','/')
 if(hash==='#demo-connect'){page=5;history.replaceState(null,'','/')}
 await load()
 await startLibrary().catch(()=>toast('이 브라우저의 자료 저장 권한을 확인하세요.'))
 if(hash.startsWith('#eclass='))analyze(false,decodeURIComponent(hash.slice(8)),true)
}
init().catch(err=>toast(err.message))
window.addEventListener('focus',async()=>{
 if(!today||modal.open||page>2)return
 try{
   const v=await api('items')
   if(!modal.open&&page<=2&&v.items.some(t=>t.eclass_id&&!tasks.some(old=>old.id===t.id))){
     await load()
     toast('E-Class에서 가져온 과제를 반영했어요.')
   }
 }catch{}
})

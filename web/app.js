const $=s=>document.querySelector(s), modal=$('#modal')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(n,w=19)=>'<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n].map(([tag,a])=>'<'+tag+' '+Object.entries(a).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
const btn=(a,label,cls='',hint='')=>'<button type="button" data-act="'+a+'" class="'+cls+'" '+(hint?'aria-label="'+hint+'" title="'+hint+'"':'')+'>'+label+'</button>'
let tasks=[],cards=[],lectures=[],today,ai,page=0,filter=0,month,selected='',course='',timer,dialogId=0
const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),dt=s=>new Date(s+'T00:00:00'),plus=(s,n)=>{let d=dt(s);d.setDate(d.getDate()+n);return iso(d)}
const gap=s=>Math.round((dt(s)-dt(today))/86400000),day=s=>['일','월','화','수','목','금','토'][dt(s).getDay()]
const colors=['#2563eb','#e8590c','#12a150','#9333ea','#c99a06','#0891b2']
let slide=0,swipe=null
const dday=t=>t.done?'완료':gap(t.due)<0?'기한 지남':gap(t.due)===0?'D-Day':'D-'+gap(t.due)
const tone=t=>t.done?'gray':gap(t.due)<0?'red':gap(t.due)===0?'strong':''
const fmt=m=>m<60?m+'분':(Math.round(m/6)/10)+'시간'
const courses=()=>[...new Set([...tasks.map(t=>t.course),...lectures.map(l=>l.course),...(library?.classes||[]).map(c=>c.name)])]
const wd=s=>(dt(s).getDay()+6)%7,mins=h=>Number(h.slice(0,2))*60+Number(h.slice(3)),nowMin=()=>{const n=new Date();return n.getHours()*60+n.getMinutes()}
const todayLectures=()=>lectures.filter(l=>l.day===wd(today)).sort((a,b)=>a.start.localeCompare(b.start))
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
 tasks=v.items.filter(t=>!t.portfolio);cards=v.items.filter(t=>t.portfolio).reverse();lectures=v.lectures||[]
 render()
}
const nav=['대시보드','일정표','시간표','과제 관리','포트폴리오','AI 비서','E-Class']
const routes=['home','calendar','timetable','tasks','portfolio','assistant','lms']
const stateUrl=()=>'#'+routes[page]+(page===3&&course?'/'+encodeURIComponent(course):'')+(page===1&&selected?'/'+selected:'')
function fromHash(h){
 const [r,arg='']=h.slice(1).split('/'),p=routes.indexOf(r)
 if(p<0)return false
 page=p;course=p===3&&arg?decodeURIComponent(arg):'';selected=p===1&&/^\d{4}-\d\d-\d\d$/.test(arg)?arg:''
 return true
}
function go(p,opt={}){
 const fromList=page===3&&!course&&p===3&&!!opt.course
 if(fromList)history.replaceState({...history.state,listY:scrollY},'',location.href)
 page=p;course=opt.course||'';selected=opt.selected||'';filter=0;slide=0;month=dt(selected||today)
 if(location.hash!==stateUrl())history.pushState({fromList},'',stateUrl())
 render();scrollTo(0,0)
}
window.addEventListener('popstate',()=>{
 if(modal.open)modal.close()
 if(!today)return
 if(!fromHash(location.hash)){page=0;course=selected=''}
 month=dt(selected||today);filter=0;render()
 if(page===3&&!course&&history.state?.listY)scrollTo(0,history.state.listY)
})
function render(){
 const oldInd=$('#side .navInd'),fromTop=oldInd?parseFloat(getComputedStyle(oldInd).top):null
 $('#side').innerHTML=btn('nav0','<span class="logo">'+icon('graduation-cap',26)+'</span>Campus <em>ON</em>','brand')+
 '<small>메뉴</small>'+nav.map((n,i)=>i===4&&page!==4?'':btn('nav'+i,icon(['layout-dashboard','calendar-days','book-open','list-checks','folder-open','sparkles','cloud-download'][i])+n+(i===5?icon('chevron-right',16):''),'nav '+(i===5?'assistantNav ':'')+(page===i?'active':''))).join('')+
 '<hr><small>내 과목</small><div class="subjects">'+courses().map((c,i)=>btn('course'+i,'<i style="background:'+color(c)+'"></i>'+esc(c),'nav '+(course===c?'active':''))).join('')+'</div><footer>'+
 btn('settings',icon('settings')+'설정','nav')+'</footer>'
 $('#top').innerHTML=btn('menu',icon('menu'),'mobile','메뉴')+'<div class="title"><small>'+Number(today.slice(5,7))+'월 '+Number(today.slice(8))+'일 '+day(today)+'요일 · <span id="clock">'+hhmm()+'</span></small><h1>'+nav[page]+'</h1></div><div class="spacer"></div>'+(page===6?'':btn(page===4?'portfolio':page===2?'lecture':'new',icon('plus',18)+(page===4?'새 포트폴리오':page===2?'수업 추가':'일정 추가'),'primary'))
 $('#view').innerHTML=[dashboard,calendarPage,timetable,allTasks,portfolio,chat,showLibrary][page]()
 slideNav(fromTop)
 if(page===1&&lastSel&&lastPage===1&&(selected||today)!==lastSel){const pn=$('.cal>.panel:last-child');pn?.classList.add((selected||today)>lastSel?'swapR':'swapL')}
 lastSel=page===1?(selected||today):''
 if(page!==lastPage){const v=$('#view');v.classList.remove('enter');void v.offsetWidth;v.classList.add('enter');lastPage=page;clearTimeout(v.t);v.t=setTimeout(()=>v.classList.remove('enter'),900)}
 if($('#history')){const h=$('#history');h.scrollTop=h.scrollHeight;$('#question button').disabled=pending.has(room().id)}
}

function sort(list){return [...list].sort((a,b)=>a.done-b.done||a.due.localeCompare(b.due)||b.important-a.important||a.time.localeCompare(b.time))}
function rows(list){
 return sort(list).map(t=>'<div class="row '+(t.done?'done':'')+'" style="--c:'+color(t.course)+'">'+btn('done'+t.id,t.done?icon('check',15):'','box',t.done?'완료 취소':'완료하기')+
 btn(page===3&&!course?'course'+courses().indexOf(t.course):'edit'+t.id,'<span class="details"><b>'+esc(t.title)+'</b><span class="meta"><label>'+esc(t.course)+'</label>'+icon('clock-3',13)+'<b class="dueTime">'+t.due.slice(5).replace('-','/')+' '+t.time+'</b> · '+t.minutes+'분'+(t.important?' · <span class="imp">중요</span>':'')+'</span></span><span class="badge '+tone(t)+'">'+dday(t)+'</span>','rowbtn')+'</div>').join('')||'<div class="empty">해당하는 일정이 없어요.</div>'
}
function why(t,m=0,auto=false){
 const g=gap(t.due)
 let s=g<0?'기한이 '+(-g)+'일 지났어요. 가장 먼저 정리하세요.':g===0?'오늘 '+t.time+' 마감이에요. 지금 시작해야 해요.':g===1?'내일 '+t.time+' 마감이라 오늘 끝내 두면 여유가 생겨요.':'마감까지 '+g+'일 남았어요.'+(t.important?' 중요 표시된 과제예요.':'')
 const span=(auto?'다음 수업 전 ':'')+fmt(m)
 if(m)s+=t.minutes<=m?' '+span+' 안에 끝낼 수 있어요.':' '+span+' 동안 일부를 먼저 진행해 두세요.'
 return s
}
// ---- 시간 계산과 비서 규칙 (규칙이 사실을 계산하고, Gemini가 있으면 문장을 다듬는다) ----
let nowEnter=false,lastPage=-1,avail=0,lastSel=''
// 사이드바 선택 표시: 이전 위치에서 새 메뉴로 미끄러지듯 옮긴다.
function slideNav(from){
 const side=$('#side'),a=side.querySelector('.nav.active:not(.brand)')
 if(!a)return
 const ind=document.createElement('i');ind.className='navInd';side.prepend(ind);side.classList.add('slid')
 const to=a.offsetTop,h=a.offsetHeight
 ind.style.cssText='top:'+(from??to)+'px;height:'+h+'px;left:'+a.offsetLeft+'px;width:'+a.offsetWidth+'px'
 if(from!==null&&from!==to){void ind.offsetWidth;ind.style.top=to+'px'}
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const hhmm=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())}
function schedule(){
 const n=nowMin(),tl=todayLectures(),cur=tl.find(l=>mins(l.start)<=n&&n<mins(l.end)),next=tl.find(l=>mins(l.start)>n)
 const free=!cur&&next?mins(next.start)-n:0
 const text=cur?'지금 '+cur.course+' 수업 중 · '+cur.end+' 종료':next?'다음 수업 '+next.course+' '+next.start+(next.room?' · '+next.room:'')+' · '+fmt(free)+' 남음':tl.length?'오늘 수업이 모두 끝났어요':''
 return {free,text}
}
function pick(m){
 const p=sort(tasks.filter(t=>!t.done))
 return (m&&p.find(t=>t.minutes<=m&&gap(t.due)<=3))||p[0]
}
function loads(){
 const p=tasks.filter(t=>!t.done)
 return [...Array(7)].map((_,i)=>{const s=plus(today,i),ts=p.filter(t=>i?t.due===s:t.due<=s);return {i,s,ts,m:ts.reduce((a,t)=>a+t.minutes,0)}})
}
const dayLabel=d=>d.i?day(d.s)+'요일('+Number(d.s.slice(8))+'일)':'오늘'
function startPlan(t){
 const n=taskNote(t).split('\n').map(x=>x.trim()).filter(Boolean)
 const k=/다이어그램|ER/.test(t.title)?'diagram':/발표|영상|시연/.test(t.title)?'present':/시험|퀴즈|쪽지/.test(t.title)?'exam':/실습|코드|구현|세팅|배포|페이지|환경/.test(t.title)&&!/보고서/.test(t.title)?'build':'doc'
 const steps={doc:['양식과 제출 조건 확인','소제목 3~4개만 먼저 적기','소제목별로 초안 채우기','파일명·형식 확인 후 제출'],diagram:['요구사항에서 개체(명사) 뽑기','개체별 주요 속성 적기','관계와 다대다 연결 테이블 그리기','양식에 옮겨 제출'],present:['전달할 핵심 한 문장 정하기','장면·슬라이드 순서 5개 적기','자료 만들기','리허설 한 번'],exam:['시험 범위 목록 만들기','범위별 예제 하나씩 직접 풀기','틀린 유형만 다시 보기'],build:['실행 환경부터 띄우기','가장 작은 동작 하나 완성','나머지 기능 붙이기','결과 화면 캡처']}[k]
 const first=Math.max(10,Math.round(t.minutes/steps.length/5)*5)
 return t.title+' · '+t.course+' · '+dday(t)+'\n\n'+(n[0]?'제출 조건: '+n.slice(0,2).join(' ')+'\n\n':'')+steps.map((x,i)=>(i+1)+'. '+x+(i?'':'  ← 지금 '+first+'분만 해 보세요')).join('\n')+'\n\n전체 예상 '+durationText(t.minutes)+'이에요. 첫 단계만 끝내도 다음이 훨씬 쉬워져요.'
}
function splitPlan(){
 const ds=loads(),o=ds.find(d=>d.m>180)
 if(!o)return '앞으로 7일 동안 하루 3시간을 넘는 날이 없어요. 지금 속도면 괜찮아요.'
 const moves=[]
 for(const t of [...o.ts].sort((a,b)=>b.minutes-a.minutes)){
 if(o.m<=180)break
 const to=ds.filter(d=>d.i<o.i&&d.m+t.minutes<=180).sort((a,b)=>a.m-b.m)[0]
 if(!to)continue
 to.m+=t.minutes;o.m-=t.minutes;moves.push('· '+t.title+' ('+durationText(t.minutes)+') → '+dayLabel(to)+'에 미리')
 }
 return dayLabel(o)+'에 마감 과제가 몰려 있어요.\n\n'+(moves.length?moves.join('\n')+'\n\n이렇게 나누면 '+dayLabel(o)+'은 '+fmt(o.m)+'으로 줄어요. 수업 사이 빈 시간에 넣어 보세요.':'앞날에도 여유가 부족해요. 가장 큰 과제부터 오늘 30분씩 나눠 시작해 보세요.')
}
function nowPlan(){
 const sc=schedule(),auto=sc.free>=15,m=auto?sc.free:60,t=pick(m)
 if(!t)return '남은 할 일이 없어요. 쉬어도 괜찮아요.'
 return (sc.text?sc.text+'\n\n':'')+'지금 할 일: '+t.title+' ('+t.course+')\n'+why(t,m,auto)
}
function conditions(list,one){
 const l=(one?list:list.filter(t=>gap(t.due)<=6)).slice(0,5)
 if(!l.length)return '이번 주 마감 과제가 없어요.'
 return l.map(t=>{const n=taskNote(t).split('\n').map(x=>x.trim()).filter(Boolean);return '· '+t.title+' ('+t.due.slice(5).replace('-','/')+' '+t.time+')\n  '+(n.length?n.slice(0,2).join(' '):'메모 없음')}).join('\n\n')
}
const doForMe=s=>/대신|(보고서|레포트|리포트|과제|답안|정답|코드|다이어그램|설계서|본문|에세이|발표 ?자료|문제|일지|계획서|제안서).{0,10}(써|작성해|풀어|짜|그려|만들어|완성해|알려)/.test(s)&&!/체크리스트|계획 짜|일정|시작/.test(s)
function guide(t){
 return '과제 결과물은 직접 작성해야 해요. 대신 스스로 끝낼 수 있게 길잡이를 드릴게요.\n\n'+(t?startPlan(t)+'\n\n':'')+'막히는 개념이 있으면 "○○가 뭐야?"처럼 구체적으로 물어보세요. 개념은 설명해 드릴게요.'
}
function checklist(t){
 const note=taskNote(t),items=[]
 const part=note.match(/([^.\n]*?)\s*항목을 작성/)
 if(part)part[1].split(/,|및|·/).map(x=>x.trim()).filter(Boolean).forEach(x=>items.push(x+' 포함했나요?'))
 if(/양식/.test(note))items.push('자료실 양식을 사용했나요?')
 const file=note.match(/[가-힣A-Za-z0-9_]+\.(pdf|zip|pptx?|docx|hwp|png)/i)
 if(file)items.push('파일명을 '+file[0]+' 형식으로 맞췄나요?')
 else{const f=note.match(/\b(ZIP|PDF|PPT|PNG)\b/i);if(f)items.push(f[0].toUpperCase()+' 형식으로 저장했나요?')}
 const size=note.match(/A4\s*\d+(\s*~\s*\d+)?\s*장|\d+분\s*(이내|이하)/);if(size)items.push('분량 '+size[0]+'을 지켰나요?')
 const cap=note.match(/캡처\s*\d+\s*장\s*이상/);if(cap)items.push(cap[0]+' 넣었나요?')
 if(!items.length)note.split(/\n|\.\s/).map(x=>x.trim()).filter(x=>x.length>4).slice(0,3).forEach(x=>items.push(x.replace(/[.。]$/,'')+' — 확인했나요?'))
 items.push(t.due.slice(5).replace('-','/')+' '+t.time+' 전에 제출할 수 있나요?','제출한 파일을 다시 열어 깨지지 않았는지 확인했나요?')
 return t.title+' 제출 전 체크리스트\n\n'+items.map(x=>'☐ '+x).join('\n')
}
function suggestions(r){
 if(r.subject){
 const p=sort(tasks.filter(t=>!t.done&&t.course===r.subject)).slice(0,2)
 return p.length?[p[0].title+' 어떻게 시작하면 좋을까?',p[0].title+' 제출 전 체크리스트 만들어줘',...(p[1]?[p[1].title+' 어떻게 시작하면 좋을까?']:[p[0].title+' 제출 조건 알려줘'])]:[r.subject+' 이번 주 일정 알려줘']
 }
 const o=loads().find(d=>d.m>180)
 return ['지금 남은 시간에 뭐부터 할까?',o?dayLabel(o).replace(/\(.*\)/,'')+'에 과제 '+fmt(o.m)+' 몰렸는데 어떻게 나눌까?':'이번 주에 과제 몰리는 날 있어?','오늘 할 일 정리해줘']
}
// 질문을 규칙으로 처리할 수 있으면 사실(계산 결과)을 돌려준다. 처리할 수 없으면 ''.
// 이번 주 미완료 과제를 수업 사이 빈 시간(09~22시)에 마감 전으로 배치한다. 하루 3시간까지만 채운다.
function weekPlan(asData){
 const n=nowMin(),from=9*60,to=22*60
 const days=[...Array(7)].map((_,i)=>{
  const s=plus(today,i),ls=lectures.filter(l=>l.day===wd(s)).sort((a,b)=>a.start.localeCompare(b.start))
  let cur=i?from:Math.max(from,Math.ceil((n+10)/10)*10);const free=[]
  for(const l of ls){if(mins(l.start)-cur>=30)free.push([cur,mins(l.start)]);cur=Math.max(cur,mins(l.end)+10)}
  if(to-cur>=30)free.push([cur,to])
  return {i,s,free,used:0,slots:[]}
 })
 const todo=sort(tasks.filter(t=>!t.done&&gap(t.due)<=6)),short=[]
 for(const t of todo){
  let need=t.minutes;const last=Math.max(0,gap(t.due)),parts=[]
  for(const d of days){
   if(d.i>last||need<=0)break
   for(const w of d.free){
    if(need<=0||d.used>=180)break
    const end=Math.min(w[1],d.i===gap(t.due)?mins(t.time):w[1]),cap=Math.min(end-w[0],need,180-d.used)
    if(cap<Math.min(20,need))continue
    parts.push({d,a:w[0],b:w[0]+cap});w[0]+=cap+10;d.used+=cap;need-=cap
   }
  }
  parts.forEach((x,k)=>x.d.slots.push({a:x.a,b:x.b,t,label:t.title+(parts.length>1?' ('+(k+1)+'/'+parts.length+')':'')}))
  if(need>0)short.push(t.title+' '+durationText(need))
 }
 if(asData)return days.flatMap(d=>d.slots.map(x=>({date:d.s,a:x.a,b:x.b,taskId:x.t.id,title:x.label,course:x.t.course})))
 const lines=days.filter(d=>d.slots.length).map(d=>(d.i?day(d.s)+' '+Number(d.s.slice(5,7))+'/'+Number(d.s.slice(8)):'오늘')+'\n'+d.slots.sort((x,y)=>x.a-y.a).map(x=>'  · '+hm(x.a)+'–'+hm(x.b)+'  '+x.label).join('\n'))
 if(!lines.length)return '이번 주에 배치할 과제가 없어요.'
 return '수업 사이 빈 시간에 마감 전으로 나눠 배치했어요. 하루 3시간을 넘기지 않게 했어요.\n\n'+lines.join('\n\n')+(short.length?'\n\n시간이 부족한 과제: '+short.join(', ')+'. 주말이나 저녁 시간을 더 써야 해요.':'')
}
// AI가 짠 계획 블록: 제안(offers)과 적용된 계획(plan)을 브라우저에 저장한다.
const planKey='campus-plan',offerKey='campus-plan-offers'
function loadJSON(k,f){try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??f}catch{return f}}
function saveJSON(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{toast('브라우저에 저장하지 못했어요.')}}
const planBlocks=()=>loadJSON(planKey,[]).filter(b=>b.date>=today)
function planCard(m,i){
 const o=loadJSON(offerKey,{})[m.id]
 if(m.kind!=='plan'||!o)return ''
 if(o.state==='added')return '<div class="planAsk done'+(Date.now()-(o.addedAt||0)<2500?' justAdded':'')+'">'+icon('check',16)+'<span>일정에 추가했어요. 대시보드와 일정표에서 볼 수 있어요.</span>'+btn('nav0','대시보드 보기','muted')+'</div>'
 if(o.state==='skip')return ''
 return '<div class="planAsk'+(Date.now()-(o.at||0)<6000?' rise':'')+'">'+icon('calendar-days',16)+'<span>이 계획을 일정에 추가할까요? <small>'+o.blocks.length+'개 시간 블록</small></span><div class="spacer"></div>'+btn('planSkip'+i,'괜찮아요','muted')+btn('planAdd'+i,'일정에 추가','primary')+'</div>'
}
// 대시보드에서 바로 AI 비서에게 묻는 입력창
function quickAsk(){
 const q=['이번 주 계획 짜줘','왜 이 과제가 먼저야?','과제 몰리는 날 있어?']
 return '<form id="quickAsk" class="quickAsk"><span class="qaIcon">'+icon('sparkles',18)+'</span><input maxlength="300" aria-label="AI 비서에게 질문" placeholder="AI 비서에게 물어보세요">'+'<span class="qaChips">'+q.map((v,i)=>btn('qa'+i,v,'chip')).join('')+'</span><button class="primary" aria-label="보내기">'+icon('send',17)+'</button></form>'
}
async function quickAskSend(text){
 if(!text.trim())return
 go(5);await openProject('');await ask(text.trim())
}
function ruleAnswer(s,list,hit){
 const t=hit||list[0]
 if(doForMe(s))return guide(t)
 if(/계획 짜|일정 짜|배치|스케줄|언제 하|시간 짜/.test(s))return weekPlan()
 if(/체크리스트/.test(s)&&t)return checklist(t)
 if(/어떻게 시작|시작하면|시작할까/.test(s)&&t)return startPlan(t)
 if(/몰렸|몰리는|나눌|나눠|분산/.test(s))return splitPlan()
 if(/뭐부터|남은 시간|지금 뭐/.test(s))return nowPlan()
 if(/조건|제출 방법|제출 형식/.test(s))return conditions(hit?[hit]:list,!!hit)
 return ''
}
// ---- 완료 효과와 답변 타이핑 ----
function burst(el,c){
 if(!el)return
 const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,palette=[c,'#c6f135','#2563eb','#ff8a76','#ffd166']
 for(let i=0;i<26;i++){
 const d=document.createElement('i'),a=Math.random()*Math.PI*2,v=60+Math.random()*90
 d.className='confetti';d.style.cssText='left:'+x+'px;top:'+y+'px;background:'+palette[i%palette.length]+';--dx:'+Math.cos(a)*v+'px;--dy:'+(Math.sin(a)*v-40)+'px;--r:'+(Math.random()*540-270)+'deg'
 document.body.appendChild(d);setTimeout(()=>d.remove(),900)
 }
}
async function stream(el){
 if(!el)return
 const html=el.innerHTML,text=el.textContent,step=Math.max(1,Math.ceil(text.length/70))
 for(let i=0;i<=text.length;i+=step){el.textContent=text.slice(0,i);const h=$('#history');if(h)h.scrollTop=h.scrollHeight;await sleep(16)}
 el.innerHTML=html
}
// ---- 과제 상세 창 ----
function classOf(t){return /E-Class 공지/.test(t.note||'')||t.eclass_id?library?.classes.find(c=>c.name===t.course):null}
function detail(t){
 const c=classOf(t),g=gap(t.due),note=taskNote(t)
 const docs=c?c.docs.map(d=>'<a class="material" href="'+docLinks.get(d.file)+'" target="_blank" rel="noopener"><span>PDF</span>'+esc(d.title)+'</a>').join(''):''
 popup(esc(t.title),'<p class="detail-meta"><span class="dot" style="background:'+color(t.course)+'"></span>'+esc(t.course)+' · '+deadlineLabel(t)+' 마감 · <b class="'+(g<0?'late':'')+'">'+dday(t)+'</b> · 예상 '+durationText(t.minutes)+'</p>'+
 (note?'<h4 class="detail-h">제출 조건 · 메모</h4><p class="pre detail-note">'+esc(note)+'</p>':'')+
 (docs?'<h4 class="detail-h">강의 자료</h4>'+docs:'')+
 '<div class="line">'+(c?'<a class="light" href="/eclass/#'+c.id+'" target="_blank" rel="noopener">E-Class 강의실 열기 ↗</a>':'')+btn('askt'+t.id,icon('sparkles',16)+'AI에게 묻기','light')+btn('edit'+t.id,'수정','light')+'<div class="spacer"></div>'+btn('done'+t.id,icon('check',16)+(t.done?'완료 취소':'완료 처리'),'primary')+'</div>')
}
function now(){
 const p=sort(tasks.filter(t=>!t.done)),late=p.filter(t=>gap(t.due)<0).length,hot=Math.max(1,p.filter(t=>gap(t.due)<=0).length)
 if(!p.length)return '<section class="now"><div><div class="now-top"><span class="kicker">'+icon('sparkles',15)+'AI 비서 추천</span></div><h2>남은 할 일이 없어요</h2><p class="why">공지를 붙여넣으면 마감과 중요도를 읽어 다음 할 일을 골라 드려요.</p><div class="now-act">'+btn('notice',icon('file-text',17)+'공지 붙여넣기','accent')+btn('lms',icon('cloud-download',17)+'E-Class 가져오기','ghost')+'</div></div></section>'
 slide=Math.min(slide,p.length-1)
 // 남은 시간을 고르면(avail) 그 시간 안에 끝낼 과제 카드로 넘기고, 아니면 다음 수업까지 남은 시간을 쓴다.
 const sc=schedule(),auto=!avail&&sc.free>=15,fm=avail||(auto?sc.free:0),enter=nowEnter;nowEnter=false
 if(avail){const best=pick(avail);slide=Math.max(0,p.indexOf(best))}
 const chips='<div class="chips"><small>남은 시간</small>'+[30,60,120].map(m=>btn('avail'+m,fmt(m),avail===m?'on':'')).join('')+'</div>'
 const card=(t,i)=>'<div class="heroSlide'+(i>=hot?' later':'')+'"><div class="priorityTitle"><h2>'+esc(t.title)+'</h2><span class="priorityDue '+tone(t)+'">'+dday(t)+'</span></div><div class="now-meta"><span><i class="dot" style="background:'+color(t.course)+'"></i>'+esc(t.course)+'</span><strong>'+icon('alarm-clock',15)+deadlineLabel(t)+' 마감</strong><span>'+icon('clock-3',15)+'예상 '+durationText(t.minutes)+'</span></div><p class="why">'+esc(why(t,fm,auto))+'</p><div class="now-act">'+btn('go'+t.id,'과제하러 가기 '+icon('arrow-right',17),'accent')+btn('view'+t.id,'자세히 보기','ghost')+btn('done'+t.id,icon('check',16)+'완료','ghost')+btn('plan','오늘의 추천 계획 '+icon('arrow-right',15),'ghost planLink')+'</div></div>'
 const dots=p.length>1?'<div class="heroDots"><button type="button" class="heroNav" data-act="heroPrev" aria-label="이전 과제"'+(slide?'':' disabled')+'>‹</button>'+p.map((t,i)=>'<button type="button" class="heroDot'+(i===slide?' on':'')+(i>=hot?' later':'')+'" data-act="heroDot'+i+'" aria-label="'+esc(t.title)+' 보기" title="'+esc(t.title)+'"></button>').join('')+'<button type="button" class="heroNav" data-act="heroNext" aria-label="다음 과제"'+(slide>=p.length-1?' disabled':'')+'>›</button></div>':''
 return '<section class="now'+(enter?' enter':'')+'"><div><div class="now-top"><span class="kicker">'+icon('sparkles',15)+'AI 비서 추천</span>'+''+chips+dots+'</div>'+
 '<div class="heroCarousel" data-hot="'+hot+'"><div class="heroTrack" style="transform:translateX('+(-slide*100)+'%)">'+p.map(card).join('')+'</div></div></div></section>'
}
function heroGo(h,i){
 const n=h.querySelectorAll('.heroSlide').length
 slide=Math.max(0,Math.min(n-1,i))
 const track=h.querySelector('.heroTrack')
 track.classList.remove('dragging')
 track.style.transform='translateX('+(-slide*100)+'%)'
 const nav=h.closest('.now')
 nav.querySelectorAll('.heroDot').forEach((b,j)=>b.classList.toggle('on',j===slide))
 const prev=nav.querySelector('[data-act="heroPrev"]'),next=nav.querySelector('[data-act="heroNext"]')
 if(prev)prev.disabled=slide===0
 if(next)next.disabled=slide>=n-1
}
function heroStep(h,dir){
 if(dir>0)return heroGo(h,slide+1)
 const hot=+h.dataset.hot
 return heroGo(h,slide>=hot?hot-1:slide-1)
}
document.addEventListener('pointerdown',e=>{
 const h=e.target.closest?.('.heroCarousel')
 if(h&&e.button===0)swipe={h,x:e.clientX,y:e.clientY,dx:0,axis:''}
})
document.addEventListener('pointermove',e=>{
 if(!swipe||!swipe.h.isConnected)return
 const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y
 if(!swipe.axis&&(Math.abs(dx)>8||Math.abs(dy)>8))swipe.axis=Math.abs(dx)>Math.abs(dy)?'x':'y'
 if(swipe.axis!=='x')return
 swipe.dx=dx
 const track=swipe.h.querySelector('.heroTrack')
 track.classList.add('dragging')
 track.style.transform='translateX(calc('+(-slide*100)+'% + '+dx+'px))'
})
function heroEnd(){
 const s=swipe;swipe=null
 if(!s||s.axis!=='x'||!s.h.isConnected)return
 if(Math.abs(s.dx)>40)heroStep(s.h,s.dx<0?1:-1)
 else heroGo(s.h,slide)
}
document.addEventListener('pointerup',heroEnd)
document.addEventListener('pointercancel',heroEnd)
let wheelAcc=0,wheelIdle=0,wheelUsed=false
document.addEventListener('wheel',e=>{
 const h=e.target.closest?.('.heroCarousel')
 if(!h||Math.abs(e.deltaX)<=Math.abs(e.deltaY))return
 e.preventDefault()
 clearTimeout(wheelIdle)
 wheelIdle=setTimeout(()=>{wheelAcc=0;wheelUsed=false},200)
 if(wheelUsed)return
 wheelAcc+=e.deltaX
 if(Math.abs(wheelAcc)>=60){wheelUsed=true;heroStep(h,wheelAcc>0?1:-1);wheelAcc=0}
},{passive:false})
function steps(){
 const s=[[lectures.length>0,'book-open','시간표 등록','수업 시간을 넣으면 공강에 맞춰 할 일을 골라 드려요.','lecture','수업 추가'],
 [tasks.some(t=>t.eclass_id||/E-Class 공지/.test(t.note||''))||!!library||!!localStorage.getItem('demo-class-connected'),'cloud-download','E-Class 연동','강의실 공지와 과제를 한 번에 가져와요.','lms','연동하러 가기'],
 [tasks.length>0,'plus','과제 직접 추가','단톡방이나 수업 중에 들은 과제도 넣어 두세요.','new','과제 추가']]
 const done=s.filter(x=>x[0]).length
 if(done>=2)return ''
 if(done){const left=s.filter(x=>!x[0]);return '<div class="nudge"><b>시작하기 '+done+'/3</b><span>남은 단계: '+left.map(x=>x[2]).join(', ')+'</span><div class="spacer"></div>'+left.map(x=>btn(x[4],icon(x[1],15)+x[5],'light')).join('')+'</div>'}
 return '<section class="panel setup"><div class="line"><h3>시작하기</h3><span class="count">'+done+' / 3</span><div class="spacer"></div>'+btn('seed','예시 데이터로 둘러보기','muted')+'</div><div class="steps">'+
 s.map(([ok,ic,t,d,act,label],i)=>'<div class="step'+(ok?' ok':'')+'"><span class="num">'+(ok?icon('check',16):i+1)+'</span><div><b>'+t+'</b><p>'+d+'</p>'+(ok?'<small>완료</small>':btn(act,icon(ic,16)+label,'light'))+'</div></div>').join('')+'</div></section>'
}
function weekStrip(){
 const p=tasks.filter(t=>!t.done)
 return '<div class="strip">'+[...Array(7)].map((_,i)=>{
 const s=plus(today,i),ts=sort(p.filter(t=>i?t.due===s:t.due<=s)),load=ts.reduce((a,t)=>a+t.minutes,0)
 return '<div class="sday'+(i?'':' today')+(ts.length?'':' free')+'" style="--i:'+i+'"><button type="button" data-act="day'+s+'" class="shead" title="'+s+' 일정 보기"><b>'+(i?'D-'+i:'D-DAY')+'</b><span>'+day(s)+' '+Number(s.slice(8))+'</span></button>'+
 '<div class="stasks">'+ts.slice(0,3).map(t=>'<button type="button" data-act="edit'+t.id+'" class="stask'+(gap(t.due)<0?' late':'')+'" style="--c:'+color(t.course)+'" title="'+esc(t.course)+' · '+t.time+' 마감"><i></i><span>'+esc(t.title)+(gap(t.due)<0?' <em>(지남)</em>':'')+'</span></button>').join('')+(ts.length>3?'<small>외 '+(ts.length-3)+'건</small>':'')+(ts.length?'':'<small class="snone">마감 없음</small>')+'</div>'+
 (load?'<em class="sload'+(load>180?' over':'')+'">'+fmt(load)+'</em>':'')+'</div>'
 }).join('')+'</div>'
}
function timeline(){
 const n=nowMin(),late=sort(tasks.filter(t=>!t.done&&gap(t.due)<0))
 const ev=[...todayLectures().map(l=>({at:l.start,act:'lec'+l.id,c:l.course,title:l.course,sub:(l.room?l.room+' · ':'')+l.start+'–'+l.end,kind:'수업',past:mins(l.end)<=n,live:mins(l.start)<=n&&n<mins(l.end)})),
 ...planBlocks().filter(b=>b.date===today).map(b=>({at:hm(b.a),act:'view'+b.taskId,c:b.course,title:b.title,sub:b.course+' · '+hm(b.a)+'–'+hm(b.b),kind:icon('sparkles',12)+'AI 계획',plan:true,past:b.b<=n,live:b.a<=n&&n<b.b})),
 ...tasks.filter(t=>t.due===today).map(t=>({at:t.time,act:'edit'+t.id,c:t.course,title:t.title,sub:t.course+' · '+t.time+' 마감',kind:t.done?'완료':'마감',past:t.done||mins(t.time)<=n}))].sort((a,b)=>a.at.localeCompare(b.at))
 let html='',marked=false
 for(const e of ev){
 if(!marked&&mins(e.at)>n){html+='<div class="nowmark">지금 '+pad(Math.floor(n/60))+':'+pad(n%60)+'</div>';marked=true}
 html+=btn(e.act,'<span class="at">'+e.at+'</span><span class="what" style="--c:'+color(e.c)+'"><b>'+esc(e.title)+'</b><small>'+esc(e.sub)+'</small></span><span class="kind'+(e.kind==='마감'?' due':'')+(e.kind==='수업'?' klec':'')+'">'+(e.live?(e.plan?icon('sparkles',12)+'지금 할 차례':'수업 중'):e.kind)+'</span>','ev'+(e.past&&!e.live?' past':'')+(e.live?' live':'')+(e.plan?' plan':''))
 }
 if(ev.length&&!marked)html+='<div class="nowmark">지금 '+pad(Math.floor(n/60))+':'+pad(n%60)+'</div>'
 return '<section class="panel"><div class="line"><h3>오늘</h3><span class="legend"><i class="lg-lec"></i>수업<i class="lg-ai"></i>AI 계획</span><div class="spacer"></div>'+btn('nav2','시간표 '+icon('chevron-right',15),'muted')+'</div>'+
 (late.length?'<div class="late">'+late.map(t=>btn('edit'+t.id,icon('alarm-clock',15)+'<span>'+esc(t.title)+'</span><small>'+(-gap(t.due))+'일 지남</small>')).join('')+'</div>':'')+
 (html?'<div class="tl">'+html+'</div>':'<p class="empty-s">오늘은 수업도 마감도 없어요.</p>')+'</section>'
}
let dropUntil=0
function planDrop(){try{if(sessionStorage.getItem('plan-drop')){sessionStorage.removeItem('plan-drop');dropUntil=Date.now()+3000;setTimeout(()=>document.querySelector('.mini-week')?.scrollIntoView({behavior:'smooth',block:'center'}),200)}}catch{}return Date.now()<dropUntil}
function miniWeek(){
 const drop=planDrop();let k=0
 const from=Math.min(9,...lectures.map(l=>Math.floor(mins(l.start)/60))),to=Math.max(18,...lectures.map(l=>Math.ceil(mins(l.end)/60))),H=30,td=wd(today),n=nowMin(),mon=plus(today,-td)
 const y=v=>(v-from*60)/60*H
 let html='<div class="tt mini" style="--days:7;--h:'+H+'px"><div></div>'
 for(let d=0;d<7;d++)html+='<b class="'+(d===td?'today':'')+(d<td?' gone':'')+'">'+'월화수목금토일'[d]+'</b>'
 html+='<div class="hours">'+[...Array(to-from)].map((_,i)=>'<span>'+(from+i)+'</span>').join('')+'</div>'
 for(let d=0;d<7;d++){
 html+='<div class="tcol'+(d===td?' today':'')+(d<td?' gone':'')+'" style="height:'+(to-from)*H+'px">'+lectures.filter(l=>l.day===d).map(l=>'<button type="button" data-act="lec'+l.id+'" class="lec" title="'+esc(l.course)+' '+l.start+'–'+l.end+(l.room?' '+esc(l.room):'')+'" style="top:'+y(mins(l.start))+'px;height:'+(y(mins(l.end))-y(mins(l.start)))+'px;--c:'+color(l.course)+'"><b>'+esc(l.course)+'</b></button>').join('')+planBlocks().filter(b=>b.date===plus(mon,d)&&b.b>from*60&&b.a<to*60).map(b=>'<button type="button" data-act="view'+b.taskId+'" class="lec planblk'+(drop?' drop':'')+'" title="AI 계획 · '+esc(b.title)+' '+hm(b.a)+'–'+hm(b.b)+'" style="'+(drop?'animation-delay:'+(900+k++*130)+'ms;':'')+'top:'+y(Math.max(b.a,from*60))+'px;height:'+(y(Math.min(b.b,to*60))-y(Math.max(b.a,from*60)))+'px;--c:'+color(b.course)+'"><b>'+icon('sparkles',10)+'<span>'+esc(b.title)+'</span></b></button>').join('')+
 (d===td&&n>=from*60&&n<to*60?'<i class="nowline" style="top:'+y(n)+'px"></i>':'')+'</div>'
 }
 html+='</div>'
 return '<section class="panel mini-week"><div class="line"><h3>이번 주 일정</h3><span class="legend"><i class="lg-lec"></i>수업<i class="lg-ai"></i>AI 계획</span><div class="spacer"></div>'+btn('nav1','일정표 '+icon('chevron-right',15),'muted')+'</div>'+
 (lectures.length?html:'<p class="empty-s">시간표를 등록하면 이번 주 수업과 마감이 여기에 보여요.</p>')+'</section>'
}
function dashboard(){
 return steps()+(tasks.length?now():'')+quickAsk()+weekStrip()+'<div class="dash two">'+timeline()+miniWeek()+'</div>'
}


function calendar(){
 const y=month.getFullYear(),m=month.getMonth(),a=new Date(y,m,1).getDay(),num=new Date(y,m+1,0).getDate()
 let cells=[...'일월화수목금토'].map(v=>'<small>'+v+'</small>').join('')
 const pb={};planBlocks().forEach(b=>(pb[b.date]??=[]).push(b))
 for(let i=0;i<Math.ceil((a+num)/7)*7;i++){
 let d=new Date(y,m,i-a+1),s=iso(d),list=sort(tasks.filter(t=>t.due===s&&!t.done))
 cells+=btn('day'+s,'<span>'+d.getDate()+'</span><div class="evs">'+(()=>{const all=[...list.map(t=>'<em style="--c:'+color(t.course)+'">'+esc(t.title)+'</em>'),...(pb[s]||[]).sort((x,y)=>x.a-y.a).map(b=>'<em class="plan">'+esc(b.title)+'</em>')];return all.slice(0,2).join('')+(all.length>2?'<small>+'+(all.length-2)+'건</small>':'')})()+'</div>',(s===(selected||today)?'picked ':'')+(s===today?'is-today ':'')+(m!==d.getMonth()?'fade':''),s)
 }
 return '<section class="panel calendar"><div class="line"><h3>'+y+'년 '+(m+1)+'월</h3><div class="spacer"></div>'+btn('prev',icon('chevron-left',17),'','이전 달')+btn('next',icon('chevron-right',17),'','다음 달')+'</div><div class="days">'+cells+'</div></section>'
}
function timetable(){
 const days=lectures.some(l=>l.day>4)?7:5,from=Math.min(9,...lectures.map(l=>Math.floor(mins(l.start)/60))),to=Math.max(18,...lectures.map(l=>Math.ceil(mins(l.end)/60))),H=54,td=wd(today),n=nowMin()
 const y=v=>(v-from*60)/60*H
 let html='<div class="tt" style="--days:'+days+';--h:'+H+'px"><div></div>'+[...'월화수목금토일'].slice(0,days).map((d,i)=>'<b class="'+(i===td?'today':'')+'">'+d+'</b>').join('')+
 '<div class="hours">'+[...Array(to-from)].map((_,i)=>'<span>'+(from+i)+'</span>').join('')+'</div>'
 for(let d=0;d<days;d++){
 html+='<div class="tcol'+(d===td?' today':'')+'" style="height:'+(to-from)*H+'px">'+lectures.filter(l=>l.day===d).map(l=>'<button type="button" data-act="lec'+l.id+'" class="lec" style="top:'+y(mins(l.start))+'px;height:'+(y(mins(l.end))-y(mins(l.start)))+'px;--c:'+color(l.course)+'"><b>'+esc(l.course)+'</b><small>'+l.start+'–'+l.end+'</small>'+(l.room?'<small>'+esc(l.room)+'</small>':'')+'</button>').join('')+
 (d===td&&n>=from*60&&n<to*60?'<i class="nowline" style="top:'+y(n)+'px"></i>':'')+'</div>'
 }
 return '<section class="panel"><div class="line"><h3>이번 학기 시간표</h3><small>수업 블록을 누르면 수정할 수 있어요</small><div class="spacer"></div>'+btn('scanSchedule',icon('sparkles',16)+'시간표 이미지 가져오기','light')+(lectures.length?btn('clearTimetable','전체 삭제','light danger'):'')+'</div>'+(lectures.length?'':'<p>아직 등록된 수업이 없어요. 오른쪽 위 수업 추가로 시간표를 만들어 보세요. 시간표가 있으면 다음 수업 전 빈 시간에 맞춰 할 일을 추천해 드려요.</p>')+html+'</div></section>'
}
function imageTimetable(){
 popup('시간표 이미지 가져오기','<form id="scanTable"><label>시간표 이미지<input type="file" accept="image/png,image/jpeg,image/webp" required></label><small>PNG, JPG, WebP · 최대 6MB · 이름과 학번은 가려 주세요.</small><img hidden alt="선택한 시간표 미리보기"><label class="agree"><input type="checkbox" required> 시간표 이미지를 외부 AI 서비스로 보내 분석하는 데 동의해요.</label><button class="primary" '+(ai?'':'disabled')+'>시간표 분석하기</button><p role="status">'+(ai?'':'AI 키가 연결되어 있어야 이미지를 읽을 수 있어요.')+'</p></form><form id="tableReview" hidden><p>시간과 요일을 확인하세요. 선택한 수업만 기존 시간표에 추가됩니다.</p><div id="scanRows"></div><p role="status"></p><button class="primary">선택한 수업 저장</button></form>')
 const token=dialogId,form=$('#scanTable'),file=form.querySelector('[type=file]'),pic=form.querySelector('img'),scan=form.querySelector('button'),status=form.querySelector('p'),review=$('#tableReview'),rows=$('#scanRows')
 const current=()=>modal.open&&dialogId===token
 let data=''
 file.onchange=async()=>{
  data='';pic.hidden=review.hidden=true;rows.replaceChildren()
  const f=file.files[0]
  if(!f)return
  if(f.size>6291456||!/\.(png|jpe?g|webp)$/i.test(f.name)){status.textContent='6MB 이하의 PNG, JPG, WebP 이미지를 선택하세요.';return}
  try{
   const src=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(f)})
   if(file.files[0]!==f||!current())return
   pic.src=src;await pic.decode()
   if(file.files[0]!==f)return
   data=src.split(',')[1];pic.hidden=false
   if(ai)status.textContent=''
  }catch{status.textContent='이미지를 열 수 없어요.'}
 }
 function inspect(){
  const picked=[]
  let invalid=false
  for(const line of rows.children){
   const [include,name,day,start,end,room]=line.querySelectorAll('input,select')
   const row={course:name.value.trim(),day:+day.value,start:start.value,end:end.value,room:room.value.trim()}
   let error=''
   if(include.checked){
    if(!row.course||row.day<0||!row.start||!row.end||row.end<=row.start)error='과목명, 요일, 시작과 종료 시간을 확인하세요.'
    else if([...lectures,...picked].some(t=>t.day===row.day&&t.start<row.end&&row.start<t.end))error='다른 수업과 시간이 겹쳐요. 시간을 수정하거나 선택을 해제하세요.'
    picked.push(row)
   }
   line.querySelector('small').textContent=error
   if(error)invalid=true
  }
  review.querySelector('button').disabled=invalid||!picked.length
  review.querySelector('button').textContent='수업 '+picked.length+'개 저장'
  return invalid?[]:picked
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(!data||scan.disabled)return
  file.disabled=scan.disabled=true;review.hidden=true;status.textContent='요일과 수업 시간을 읽고 있어요…'
  try{
   const res=await api('analyze','POST',{mode:'timetable',filename:file.files[0].name,file:data,ai:true})
   if(!current())return
   if(!Array.isArray(res.lectures)||!res.lectures.length||res.lectures.length>70)throw Error('수업을 구분하지 못했어요. 요일과 시간 눈금이 보이는 이미지를 선택하세요.')
   rows.replaceChildren()
   for(const l of res.lectures){
    if(!l||typeof l!=='object')continue
    const line=document.createElement('fieldset')
    line.innerHTML='<label class="agree"><input type="checkbox" checked> 추가</label><input aria-label="과목" placeholder="과목명" maxlength="100"><select aria-label="요일"><option value="-1">요일</option>'+[...'월화수목금토일'].map((d,i)=>'<option value="'+i+'">'+d+'</option>').join('')+'</select><input type="time" aria-label="시작"><input type="time" aria-label="종료"><input aria-label="강의실" placeholder="강의실" maxlength="60"><small></small>'
    const [include,name,day,start,end,room]=line.querySelectorAll('input,select')
    name.value=String(l.course||'').slice(0,100);room.value=String(l.room||'').slice(0,60)
    day.value=/^[0-6]$/.test(String(l.day))?String(l.day):'-1'
    start.value=l.start||'';end.value=l.end||''
    if(lectures.some(t=>t.day===+day.value&&t.start===start.value&&t.end===end.value&&t.course===name.value))include.checked=false
    rows.append(line)
   }
   status.textContent='이미 등록한 동일 수업은 선택에서 제외했어요.'
   review.hidden=false;inspect();review.scrollIntoView({block:'nearest'})
  }catch(err){status.textContent=err.message}
  finally{file.disabled=scan.disabled=false}
 }
 review.oninput=inspect
 review.onsubmit=async e=>{
  e.preventDefault()
  const selected=inspect()
  if(!selected.length)return
  review.querySelector('button').disabled=true
  try{
   await api('lectures/import','POST',selected)
   if(current())modal.close()
   await load();toast('수업 '+selected.length+'개를 추가했어요.')
  }catch(err){review.querySelector('p[role]').textContent=err.message;inspect()}
 }
}
async function clearTimetable(){
 if(!confirm('시간표의 수업 '+lectures.length+'개를 모두 삭제할까요?\n삭제한 수업은 되돌릴 수 없어요.'))return
 await api('lectures','DELETE')
 await load()
 toast('시간표를 모두 지웠어요.')
}
function lectureEditor(l={}){
 popup(l.id?'수업 수정':'수업 추가','<form id="lecform"><label>과목<input name="course" list="courses" maxlength="100" required value="'+esc(l.course)+'"></label><datalist id="courses">'+courses().map(c=>'<option value="'+esc(c)+'">').join('')+'</datalist>'+
 '<label>요일<select name="day">'+[...'월화수목금토일'].map((d,i)=>'<option value="'+i+'"'+((l.day??Math.min(wd(today),4))===i?' selected':'')+'>'+d+'요일</option>').join('')+'</select></label>'+
 '<div class="fields"><label>시작<input name="start" type="time" required value="'+(l.start||'09:00')+'"></label><label>종료<input name="end" type="time" required value="'+(l.end||'10:50')+'"></label></div>'+
 '<label>강의실<input name="room" maxlength="60" placeholder="예: 공학관 301" value="'+esc(l.room)+'"></label><div class="line">'+(l.id?btn('lecdel'+l.id,'삭제','danger'):'')+'<div class="spacer"></div><button class="primary">저장하기</button></div></form>')
 $('#lecform').onsubmit=async e=>{
 e.preventDefault();const d=Object.fromEntries(new FormData(e.target))
 if(d.end<=d.start){alert('종료 시간은 시작 시간보다 늦어야 해요.');return}
 try{await api('lectures'+(l.id?'/'+l.id:''),l.id?'PUT':'POST',{...d,course:d.course.trim(),day:+d.day,demo:false});modal.close();await load();toast('시간표에 저장했어요.')}catch(err){alert(err.message)}
 }
}
function calendarPage(){
 // 일정표: 고정된 수업(시간표) + AI가 짠 계획 + 마감을 하루 단위로 함께 본다.
 const s=selected||today
 const del=(act,label)=>btn(act,icon('trash',15),'evdel',label)
 const ev=[...lectures.filter(l=>l.day===wd(s)).map(l=>({a:mins(l.start),html:'<div class="evrow">'+btn('lec'+l.id,'<span class="at">'+l.start+'</span><span class="what" style="--c:'+color(l.course)+'"><b>'+esc(l.course)+'</b><small>'+esc(l.room||'')+' '+l.start+'–'+l.end+'</small></span><span class="kind klec">수업</span>','ev')+del('lecdel'+l.id,'수업 삭제')+'</div>'})),
  ...planBlocks().filter(b=>b.date===s).map(b=>({a:b.a,html:'<div class="evrow">'+btn('view'+b.taskId,'<span class="at">'+hm(b.a)+'</span><span class="what" style="--c:'+color(b.course)+'"><b>'+esc(b.title)+'</b><small>'+esc(b.course)+' · '+hm(b.a)+'–'+hm(b.b)+'</small></span><span class="kind">'+icon('sparkles',12)+'AI 계획'+'</span>','ev plan')+del('plandel'+b.date+'_'+b.a+'_'+b.taskId,'AI 계획 삭제')+'</div>'}))].sort((x,y)=>x.a-y.a)
 const ts=tasks.filter(t=>t.due===s),planned=planBlocks().some(b=>b.date===s)
 return '<div class="grid cal">'+calendar()+'<section class="panel"><small class="kick">선택한 날</small><h3>'+Number(s.slice(5,7))+'월 '+Number(s.slice(8))+'일 '+day(s)+'요일</h3>'+
 '<div class="group"><h4>시간순 일정 <span>'+ev.length+'</span>'+(planned?btn('planday'+s,'AI 계획 모두 지우기','muted evclear'):'')+'</h4>'+(ev.length?ev.map(x=>x.html).join(''):'<p class="empty-s">수업도 AI 계획도 없어요.</p>')+'</div>'+
 (planned?'':'<p class="hint">AI 비서가 수업 사이 빈 시간에 과제를 배치해 줄 수 있어요.</p>'+btn('qa0',icon('sparkles',16)+'이번 주 계획 짜줘','light'))+
 '<div class="group"><h4>마감 <span>'+ts.length+'</span></h4>'+(ts.length?sort(ts).map(t=>'<div class="evrow">'+rows([t])+del('remove'+t.id,'과제 삭제')+'</div>').join(''):rows(ts))+'</div>'+btn('new',icon('plus',16)+'이 날짜에 추가','light')+'</section></div>'
}

function courseLeft(c){
 const next=sort(tasks.filter(t=>!t.done&&t.course===c))[0]
 return '<span class="courseLeft">'+(next?'<b>'+esc(dday(next))+'</b><span>'+deadlineLabel(next)+' 마감</span>':'<span>남은 과제 없음</span>')+'</span>'
}
function allTasks(){
 const list=tasks.filter(t=>!course||t.course===course)
 const groups=[['기한 지남',t=>!t.done&&gap(t.due)<0],['오늘',t=>!t.done&&gap(t.due)===0],['이번 주',t=>!t.done&&gap(t.due)>0&&gap(t.due)<7],['그 이후',t=>!t.done&&gap(t.due)>=7],['완료',t=>t.done]]
 return (course?btn('backTasks','← 전체 과목 목록','muted taskBack'):'')+'<div class="chiprow">'+btn('allc','전체','chip'+(course?'':' on'))+courses().map((c,i)=>btn('course'+i,'<i style="background:'+color(c)+'"></i>'+esc(c),'chip'+(course===c?' on':''))).join('')+'</div>'+
 '<section class="panel taskPanel"><div class="line"><h3>'+esc(course||'전체 과목')+'</h3>'+(course?courseLeft(course):'')+'<span class="count">'+list.filter(t=>!t.done).length+'개 남음</span><div class="spacer"></div>'+(course?btn('askc',icon('sparkles',16)+'이 과목 AI에게 묻기','light'):'')+btn('notice',icon('file-text',16)+'공지로 추가','light')+'</div>'+
 (list.length?groups.map(([label,f])=>{const l=list.filter(f);return l.length?'<div class="group"><h4>'+label+' <span>'+l.length+'</span></h4>'+rows(l)+'</div>':''}).join(''):'<div class="empty">아직 과제가 없어요.</div>')+courseMaterials()+'</section>'
}
function sections(note){
 const out=[];let cur=null
 for(const line of (note||'').split('\n')){
 if(!line.trim()){cur=null;continue}
 if(!cur){cur=[line.trim(),''];out.push(cur)}else cur[1]+=(cur[1]?'\n':'')+line
 }
 return out.filter(x=>x[1])
}
function portfolio(){
 const card=t=>{
 const sec=sections(t.note),get=k=>(sec.find(x=>x[0].includes(k))||[])[1]||''
 const tech=get('기술'),sum=get('개요')||(sec[0]||[])[1]||String(t.note||'').slice(0,160)
 return '<article class="pf"><h3>'+esc(t.title)+'</h3>'+(tech?'<div class="tags">'+tech.split(/,\s*/).filter(Boolean).map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':'')+'<p>'+esc(sum)+'</p>'+
 '<details><summary>전체 내용 보기</summary>'+(sec.length?sec.map(([k,v])=>'<h4>'+esc(k)+'</h4><p class="pre">'+esc(v)+'</p>').join(''):'<p class="pre">'+esc(t.note)+'</p>')+'</details>'+
 '<div class="line">'+btn('edit'+t.id,'편집','light')+btn('download'+t.id,'Markdown 저장','light')+'</div></article>'
 }
 return '<section class="panel intro"><div><h3>프로젝트 기록</h3><p>과제나 프로젝트 파일을 올리면 포트폴리오 초안을 만들어 드려요. 저장한 뒤 자유롭게 고칠 수 있어요.</p></div>'+btn('portfolio',icon('upload',17)+'파일로 초안 만들기','primary')+'</section>'+
 (cards.length?'<div class="pf-grid">'+cards.map(card).join('')+'</div>':'<div class="empty">아직 기록이 없어요.</div>')
}
function chooseProject(){
 const names=courses().filter(Boolean)
 popup('프로젝트 생성','<p class="hint">등록한 과목을 선택하세요. 이미 만든 프로젝트는 이어서 열립니다.</p><div class="projectChoices">'+
 (names.length?names.map(c=>btn('chooseProject'+courses().indexOf(c),'<i style="background:'+color(c)+'"></i><b>'+esc(c)+'</b><small>'+(projectNames().includes(c)?'열기':'생성')+'</small>'+icon('chevron-right',16),'subjectChoice')).join(''):btn('addSubject',icon('plus')+'시간표에 과목 등록','light'))+'</div>')
}
function tagOf(s){const t=tasks.find(t=>s.includes(t.title));return t?t.course:courses().find(c=>s.includes(c))||''}
// AI 답변 속 과제 이름은 칩으로 강조한다. 막 도착한 답변이면 타이핑이 끝난 뒤 칩이 차례로 켜진다.
function revealBody(m){
 let html=chatBody(m.text)
 const names=[...new Set(tasks.map(t=>esc(t.title)).filter(n=>n.length>1))].sort((a,b)=>b.length-a.length)
 if(!names.length)return html
 const re=new RegExp('('+names.map(n=>n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','g'),fresh=Date.now()-(m.at||0)<4000
 let k=0
 return html.split(/(<[^>]+>)/).map(x=>x[0]==='<'?x:x.replace(re,v=>'<b class="tref'+(fresh?' lit" style="animation-delay:'+(150+k++*180)+'ms':'')+'">'+v+'</b>')).join('')
}
function chatBody(text){
 return esc(text).replace(/[*][*]([^*\n]+)[*][*]/g,'<strong>$1</strong>').replace(/^#{1,4} (.+)$/gm,'<strong>$1</strong>').replace(/`([^`\n]+)`/g,'<code>$1</code>')
}
function historyHtml(){
 const r=room(),list=r.messages
 const next=sort(tasks.filter(t=>!t.done&&(!r.subject||t.course===r.subject)))[0]
 const q=suggestions(r)
 if(!list.length)return '<div class="welcome"><p class="guide-note">'+icon('book-open',15)+'과제를 대신 써 주지 않아요. 스스로 끝낼 수 있게 길잡이를 드려요.</p><b>'+(next?esc(next.title)+'부터 시작할까요?':'어떤 도움이 필요하세요?')+'</b><p>'+(next?esc(next.course)+' · '+esc(next.due)+' '+esc(next.time)+' 마감 · 예상 '+next.minutes+'분':'과제와 마감일을 함께 정리해 보세요.')+'</p><div class="line">'+q.map((v,i)=>btn('ask'+i,v,'chip')).join('')+'</div></div>'
 return (r.before?btn('olderChats','이전 메시지 40개 보기','muted olderChats'):'')+list.map((m,i)=>m.who==='me'?'<p class="bubble">'+esc(m.text)+'</p>':'<div class="pre">'+(m.source&&!['Gemini','로컬','기본 기능'].includes(m.source)?'<small class="tag">'+esc(m.source.replace('Gemini','AI'))+'</small>':'')+revealBody(m)+pdfLinks(m,r)+planCard(m,i)+'</div>').join('')+(pending.has(r.id)?'<div class="thinking" role="status" aria-label="답변을 준비하고 있어요">'+icon('sparkles',16)+'<span class="steps"><span><b>과제 목록 확인 중</b><b>마감·남은 시간 비교 중</b><b>답변 정리 중</b></span></span><span class="dots"><i></i><i></i><i></i></span></div>':'')
}
function chat(){
 const r=room(),names=projectNames(),recent=recentRooms(r.subject)
 const heading=r.subject?esc(r.subject)+' 프로젝트':'AI 비서'
 const chips=btn('generalChat','일반 채팅','chip'+(!r.subject?' on':''))+names.map((c,i)=>btn('projectTab'+i,'<i style="background:'+color(c)+'"></i>'+esc(c),'chip'+(c===r.subject?' on':''))).join('')
 const side='<nav class="roomList" aria-label="프로젝트 및 채팅"><div class="roomActions">'+btn('projectCreate',icon('folder-open',17)+'프로젝트 생성','light')+btn('roomNew',icon('plus',17)+'새 채팅','primary')+'</div>'+
 (names.length?'<small>프로젝트</small><div class="projectTabs">'+chips+'</div>':'')+
 btn('chatArchive','전체 채팅 기록 '+icon('chevron-right',14),'archiveLink')+'<small>채팅 목록</small><div class="roomTabs">'+recent.slice(0,30).map(t=>btn('roomPick'+rooms.indexOf(t),esc(roomTitle(t)),'roomItem'+(t===r?' current':''))).join('')+'</div></nav>'
 return '<section class="panel assistantBox"><div class="assistantGrid">'+side+'<div class="conversation"><div class="line assistantHead"><span class="assistantIcon">'+icon('sparkles',21)+'</span><h3>'+heading+'</h3></div>'+
 '<div class="talk"><div id="history" role="log" aria-live="polite">'+historyHtml()+'</div>'+
 '<div class="composer"><div id="pdfBar">'+pdfBar(r)+'</div><form id="question"><textarea rows="1" required maxlength="10000" aria-label="AI 비서에게 질문" placeholder="'+(r.subject?esc(r.subject)+'에 대해 물어보세요':'과제나 공부 계획을 물어보세요')+'"></textarea><button class="primary" aria-label="보내기">'+icon('send',18)+'</button></form>'+
 '<div class="line modeLine">'+(ai?'<small>질문과 과제 정보는 답변을 위해 외부 AI 서비스로 전송돼요. 개인정보는 넣지 마세요.</small>':'<small>AI 키가 없어 기본 기능만 동작해요. .env에 GEMINI_API_KEY를 넣으면 AI가 답해요.</small>')+'<div class="spacer"></div>'+btn('chatclear','대화 지우기','muted')+'</div></div></div></div></div></section>'
}
function refreshRoom(r){
 if(!$('#history')||room()!==r)return
 const h=$('#history')
 h.innerHTML=historyHtml()
 h.scrollTop=h.scrollHeight
 $('#question button').disabled=pending.has(r.id)
 const label=$('.roomItem.current')
 if(label)label.textContent=roomTitle(r)
}

function durationText(minutes){
 const hours=Math.floor(minutes/60),rest=minutes%60
 return [hours?hours+'시간':'',rest||!hours?rest+'분':''].filter(Boolean).join(' ')
}
function deadlineLabel(t){
 const diff=gap(t.due)
 return (diff===0?'오늘':diff===1?'내일':Number(t.due.slice(5,7))+'/'+Number(t.due.slice(8))+'('+day(t.due)+')')+' '+esc(t.time)
}
function taskNote(t){
 return (t.note||'').replace(/^\s*E-Class\s+공지\s*·\s*(?:https?:\/\/[^\s/]+)?\/eclass\/[^\n]*$/gmi,'').trim()
}
function showPlan(){
 const all=sort(tasks.filter(t=>!t.done))
 const near=all.filter(t=>gap(t.due)<3)
 const list=near.length?near:all.slice(0,1)
 const total=list.reduce((n,t)=>n+t.minutes,0)
 const bars=list.map(t=>'<i style="flex:'+t.minutes+';background:'+color(t.course)+'"></i>').join('')
 const cards=list.map((t,i)=>{
  const note=taskNote(t)
  const detail=note?'<details><summary>과제 내용 및 제출 조건</summary><p>'+esc(note)+'</p></details>':''
  return '<li style="--c:'+color(t.course)+'"><span class="stepNo">'+pad(i+1)+'</span><div class="planInfo">'+
   '<div class="planSubject"><i></i>'+esc(t.course)+'</div>'+
   btn('edit'+t.id,'<b>'+esc(t.title)+'</b>'+icon('chevron-right',16),'planTitle')+
   '<div class="planMeta"><span class="badge '+tone(t)+'">'+dday(t)+'</span><span>'+deadlineLabel(t)+' 마감</span></div>'+detail+
   '</div><span class="planDuration">'+icon('clock-3',15)+durationText(t.minutes)+'</span></li>'
 }).join('')
 popup('오늘의 추천 계획','<div class="dailyPlan"><div class="planSummary"><div class="line"><span>'+icon('list-checks',18)+(near.length?'모레까지 마감':'다음 마감')+' · '+list.length+'개</span><div class="spacer"></div><strong>'+durationText(total)+'</strong></div><div class="planBar" aria-hidden="true">'+bars+'</div></div>'+
  '<div class="planOrder">마감일 순으로 정리했어요. 같은 날에는 중요한 과제가 먼저예요.</div><ol>'+cards+'</ol></div>')
}
function plan(list=tasks.filter(t=>!t.done&&gap(t.due)<3)){
 let n=0
 return sort(list).map((t,i)=>{n+=t.minutes;return (i+1)+'. '+t.title+' ('+durationText(t.minutes)+')\n'+t.due+' '+t.time+' 마감 · '+(taskNote(t)||'요구사항 확인 → 작업 → 제출 확인')}).join('\n\n')+(n?'\n\n예상 작업 시간 '+durationText(n):'예정된 작업이 없어요.')
}
function popup(title,content){dialogId++;modal.innerHTML='<div class="line"><h3>'+title+'</h3><div class="spacer"></div>'+btn('close',icon('x'),'','닫기')+'</div>'+content;if(!modal.open)modal.showModal()}
function consent(){return '<p class="hint">'+(ai?'입력 내용과 파일은 분석을 위해 외부 AI 서비스로 전송돼요. 개인정보는 가려 주세요.':'AI 키가 없어 기본 분석만 해요. .env에 GEMINI_API_KEY를 넣으면 AI가 분석해요.')+'</p>'}
function editor(t={},port=t.portfolio){
 const f=(k,l,v,type='text',attr='')=>'<label>'+l+'<input name="'+k+'" type="'+type+'" value="'+esc(v)+'" '+attr+' required></label>'
 popup(port?'포트폴리오 편집':t.id?'일정 수정':'일정 추가','<form id="editor">'+(!port&&!t.id?btn('notice',icon('file-text',17)+'공지에서 자동 입력','light'):'')+f('title','제목',t.title,'text','maxlength="180"')+(port?'':f('course','과목',t.course||course||'기타','text','list="courses" maxlength="100"')+'<datalist id="courses">'+courses().map(c=>'<option value="'+esc(c)+'">').join('')+'</datalist><div class="fields">'+f('due','마감일',t.due??(selected||today),'date')+f('time','마감 시간',t.time||'23:59','time')+'</div><div class="fields">'+f('minutes','예상 소요 시간 (분)',t.minutes||60,'number','min="5" max="1440"')+'<label class="agree"><input type="checkbox" name="important" '+(t.important?'checked':'')+'>중요 일정</label></div>')+'<label>'+(port?'내용':'메모 · 제출 조건')+'<textarea maxlength="24000" name="note" rows="'+(port?12:3)+'">'+esc(t.note)+'</textarea></label><div class="line">'+(t.id?btn('remove'+t.id,'삭제','danger'):'')+'<div class="spacer"></div><button class="primary">저장하기</button></div></form>')
 $('#editor').onsubmit=async e=>{
 e.preventDefault();let data=Object.fromEntries(new FormData(e.target));if(!data.title.trim())return
 try{await api('items'+(t.id?'/'+t.id:''),t.id?'PUT':'POST',{...t,...data,due:port?today:data.due,portfolio:!!port,important:!!data.important,minutes:+data.minutes||60,demo:false})
 modal.close();filter=0;await load();if(port&&page!==4)go(4);toast('저장했어요.')}catch(err){alert(err.message)}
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
 '<form id="extract"><label>'+(port?'프로젝트 설명 또는 본인 역할':'공지 한 건')+'<textarea rows="6" placeholder="[웹 프로그래밍] 홈페이지 제작&#10;마감일 12월 24일 오후 6시&#10;ZIP 형식 제출">'+esc(value)+'</textarea></label><label>첨부파일 · 6MB 이하<input type="file" accept=".txt,.md,.py,.js,.pdf,.pptx,.docx,.jpg,.png,.jpeg,.webp"></label><small>TXT, MD, 코드, PDF(앞 25쪽), PPTX, DOCX · 이미지는 AI 연결 필요</small>'+consent()+'<button class="primary">분석 후 확인하기</button><p id="error"></p></form>')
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
 let v=await api('analyze','POST',{mode:port?'portfolio':'notice',text:f.querySelector('textarea').value,file:data,filename:file?.name,ai:!!ai})
 if(token===dialogId&&modal.open)editor({title:v.title,course:v.course,note:v.note,due:v.due||'',minutes:v.minutes,time:v.time,important:v.important},port)
 }catch(err){f.querySelector('#error').textContent=err.message}
 finally{button.disabled=false;button.textContent='분석 후 확인하기'}
 }
}
document.addEventListener('change',e=>{
 if(e.target.id!=='chatAI')return
 chatConsent=e.target.checked
 try{localStorage.setItem(chatConsentKey,String(chatConsent))}
 catch{toast('브라우저에 설정을 저장하지 못해 현재 탭에서만 적용돼요.')}
})
window.addEventListener('storage',e=>{
 if(e.key!==chatConsentKey&&e.key!==null)return
 chatConsent=e.newValue==='true'
 const checkbox=$('#chatAI')
 if(checkbox)checkbox.checked=chatConsent
})
document.addEventListener('keydown',e=>{
 if(e.target.closest('#question textarea')&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
  e.preventDefault()
  e.target.form.requestSubmit()
 }
})
async function ask(s){
 const current=room()
 if(pending.has(current.id))return
 try{await answer(s)}finally{
  pending.delete(current.id);current.updated=Date.now();refreshRoom(current)
  await saveChat(current)
  if(room()===current&&$('#history')){
   const last=$('#history').lastElementChild
   if(last&&last.getBoundingClientRect().bottom>$('.composer').getBoundingClientRect().top)
    last.scrollIntoView({block:'center'})
  }
 }
}
const weekDays='월화수목금토일'
const hm=m=>pad(Math.floor(m/60))+':'+pad(m%60)
function weekTimetable(){
 return [...lectures].sort((a,b)=>a.day-b.day||a.start.localeCompare(b.start)).map(l=>({day:weekDays[l.day],start:l.start,end:l.end,course:l.course,room:l.room||''}))
}
function freeWindows(days=7){
 const from=9*60,to=22*60,n=nowMin()
 return [...Array(days)].map((_,i)=>{
  const s=plus(today,i),list=lectures.filter(x=>x.day===wd(s)).sort((a,b)=>a.start.localeCompare(b.start))
  let cursor=i?from:Math.max(from,n),free=[]
  for(const x of list){
   if(mins(x.start)-cursor>=30)free.push([cursor,mins(x.start)])
   cursor=Math.max(cursor,mins(x.end))
  }
  if(to-cursor>=30)free.push([cursor,to])
  return {date:s.slice(5).replace('-','/'),day:day(s),free:free.map(([a,b])=>hm(a)+'–'+hm(b)+' ('+(b-a)+'분)')}
 })
}
async function answer(s){
 const r=room(),chatCourse=r.subject,chatLog=r.messages
 if(!s.trim()||pending.has(r.id))return
 r.updated=Date.now()
 const wide=/다른 과제|다른 과목|전체 과제|모든 과제|전체 일정|과제 전부|과제 다/.test(s),course=wide?'':chatCourse||tagOf(s),change=/미뤄|옮겨|바꿔|변경해|변경$/.test(s) && /마감|기한|일정|내일|모레|오늘|요일|일로/.test(s)
 let list=sort(tasks.filter(t=>!t.done&&(wide||!chatCourse||t.course===chatCourse))),reply='',kind=''
 const from=chatCourse?'course':'all'
 const useAI=!change && !!ai
 const docs=change?[]:pdfSelection(r,s)
 const wantsPdf=/pdf|첨부파일|강의자료|과제 양식/i.test(s)
 let sources=[]
 const history=useAI?chatLog.filter(m=>m.gemini && m.from===from && (from==='all'||m.course===course)).slice(-8).map(m=>({role:m.who,text:m.text.slice(0,1000)})):[]
 const replyId=crypto.randomUUID()
 const question={id:crypto.randomUUID(),who:'me',text:s,course,from,at:Date.now()}
 chatLog.push(question)
 if(!r.title)r.title=s.slice(0,55)
 const show=()=>refreshRoom(r)
 pending.add(r.id)
 show()
 await saveChat(r)
 if(!change&&(docs.length||wantsPdf)&&!useAI){
  reply='PDF를 읽으려면 Gemini 키가 필요해요. .env에 GEMINI_API_KEY를 넣고 서버를 재시작해 주세요.'
 }else if(!change&&wantsPdf&&!docs.length){
  reply='선택한 PDF가 없어요. 입력창 위에서 과목 자료를 선택하거나 컴퓨터에서 PDF를 추가해 주세요.'
 }else if(change){
 let matches=list.filter(t=>s.includes(t.title))
 if(!matches.length)matches=list.filter(t=>s.includes(t.course)||chatCourse===t.course)
 if(matches.length===1){
 let due=(await api('analyze','POST',{mode:'notice',text:s})).due
 if(due){pending.delete(r.id);chatLog.push({who:'ai',text:matches[0].title+' 마감을 '+due+'로 바꾸는 창을 열었어요. 저장을 눌러야 반영돼요.',course:matches[0].course,kind:'delay',from,at:Date.now()});show();if(room()===r&&$('#history'))editor({...matches[0],due});return}
 }
 reply='과제 제목과 변경할 날짜를 함께 알려 주세요. 예: 모델 배포 실험 보고서 내일로 변경'
 }else{
 if(course)list=list.filter(t=>t.course===course)
 // 규칙으로 계산할 수 있는 질문은 사실을 먼저 계산하고, Gemini가 있으면 그 사실로 문장을 쓰게 한다.
 const hit=list.find(t=>s.includes(t.title))||tasks.find(t=>s.includes(t.title))
 const explain=/뭐야|뭔가요|무엇|왜|설명|차이|개념|어떻게 해|의미|아냐|아닌가|아닐까|될까|돼\?|괜찮|어때|어떨까|해야 할까|가능할까|늦었|늦은|늦지/.test(s)
 const ruled=docs.length?'':(doForMe(s)?ruleAnswer(s,list,hit):explain?'':ruleAnswer(s,list,hit))
 if(ruled){
  reply=ruled;kind='rule'
  if(/계획 짜|일정 짜|배치|스케줄|언제 하|시간 짜/.test(s)&&!doForMe(s)){const blocks=weekPlan(true);if(blocks.length){const o=loadJSON(offerKey,{});o[replyId]={blocks,state:'',at:Date.now()};saveJSON(offerKey,o);kind='plan'}}
  let label=''
  if(useAI){
   const rel=(hit?[hit]:list.slice(0,5)).map(t=>({title:t.title,course:t.course,due:t.due,time:t.time,minutes:t.minutes,note:taskNote(t).slice(0,600)}))
   try{
    const v=await api('analyze','POST',{mode:'assist',ai:true,text:'질문: '+s+'\n\n계산 결과:\n'+ruled+'\n\n관련 과제:\n'+JSON.stringify(rel)})
    if(typeof v.answer==='string'&&v.answer.trim()){reply=v.answer.trim();label='';question.gemini=true}
    else label='AI 연결 실패 · 기본 답변'
   }catch(err){label='AI 연결 실패 · 기본 답변'}
  }
  pending.delete(r.id)
  chatLog.push({id:replyId,who:'ai',text:reply,sources,gemini:!!question.gemini,source:label,course,kind,from,at:Date.now()})
  show()
  if(room()===r)await stream([...document.querySelectorAll('#history .pre')].pop())
  return
 }
 if(useAI){
  const context={question:s,course,today,now:hm(nowMin()),history,timetable:weekTimetable(),freeWindows:freeWindows(),tasks:[]}
  for(const {title,course,due,time,important,minutes,note} of list){
   context.tasks.push({title,course,due,time,important,minutes,note:note?.slice(0,400)})
   if(JSON.stringify(context).length>29500){context.tasks.pop();context.truncated=true;break}
  }

  try{
   const result=await api('analyze','POST',{mode:'chat',ai:true,text:JSON.stringify(context),pdfs:await encodePdfs(docs),turn:{room:r.id,revision:r.revision,question:question.id,reply:replyId}})
   reply=result.answer
   sources=(result.sources||[]).map(ref=>{
    const d=docs[ref.document-1]
    return d&&{file:d.file,title:d.title,page:ref.page}
   }).filter(Boolean)
   if(!sources.length&&docs.length)sources=docs.map(d=>({file:d.file,title:d.title}))
   if(typeof reply!=='string'||!reply.trim())throw Error('AI 답변이 비어 있어요. 다시 질문해 주세요.')
   question.gemini=true
  }catch(err){
   chatLog.push({who:'ai',source:'요청 실패',text:err.message,course,from,at:Date.now()})
   show()
   return
  }
 }
 else if(/공강|빈 시간/.test(s))reply=freeWindows(2).map(d=>d.date+' '+d.day+' · '+(d.free.join(', ')||'공강 없음')).join('\n')
 else if(/오늘|계획|내일|이번 주|우선|과제|일정|마감/.test(s))reply=plan(list.filter(t=>s.includes('내일')?gap(t.due)===1:s.includes('오늘')?gap(t.due)<=0:s.includes('이번 주')?gap(t.due)<=6-(dt(today).getDay()+6)%7:true))
 else reply='AI 키가 설정되지 않아 이 질문에는 답하기 어려워요.\n\n이런 건 지금 바로 답할 수 있어요.\n'+suggestions(r).map(x=>'· '+x).join('\n')
 }
 chatLog.push({id:replyId,who:'ai',text:reply,sources,gemini:!!question.gemini,source:'',course,kind,from,at:Date.now()})
 pending.delete(r.id)
 show()
 if(room()===r)await stream([...document.querySelectorAll('#history .pre')].pop())
}

document.addEventListener('submit',e=>{if(e.target.id==='quickAsk'){e.preventDefault();const input=e.target.querySelector('input');const v=input.value;input.value='';quickAskSend(v).catch(err=>toast(err.message));return}})
document.addEventListener('submit',e=>{if(e.target.id==='question'){e.preventDefault();const input=e.target.querySelector('textarea');if(pending.has(room().id)||!input.value.trim())return;ask(input.value.trim()).catch(err=>toast(err.message));input.value=''}})
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-act]'),a=b?.dataset.act
 if(!a){
  if(!e.target.closest('#side'))$('#side').classList.remove('show')
  return
 }
 const id=Number(a.match(/\d+$/)?.[0]),t=[...tasks,...cards].find(x=>x.id===id)
 if(a!=='menu')$('#side').classList.remove('show')
 try{
 if(a==='menu')$('#side').classList.toggle('show')
 else if(a.startsWith('nav'))go(id)
 else if(a.startsWith('course'))go(3,{course:courses()[id]})
 else if(a==='backTasks'&&history.state?.fromList)history.back()
 else if(a==='allc'||a==='backTasks')go(3)
 else if(a==='scanSchedule')imageTimetable()
 else if(a==='lecture')lectureEditor()
 else if(a.startsWith('lecdel')&&confirm('이 수업을 시간표에서 삭제할까요?\n매주 반복되는 수업이라 모든 주에서 사라져요.')){await api('lectures/'+id,'DELETE');modal.close();await load()}
 else if(a.startsWith('lec')&&!a.startsWith('lecdel'))lectureEditor(lectures.find(l=>l.id===id))
 else if(a.startsWith('day'))go(1,{selected:a.slice(3)})
 else if(a==='prev'||a==='next'){month=new Date(month.getFullYear(),month.getMonth()+(a==='prev'?-1:1),1);render()}
 else if(a.startsWith('tab')){filter=id;render()}
 else if(a.startsWith('qa'))await quickAskSend(b.textContent)
 else if(a.startsWith('avail')){avail=avail===id?0:id;render()}
 else if(a.startsWith('heroDot'))heroGo(b.closest('.now').querySelector('.heroCarousel'),id)
 else if(a==='heroPrev'||a==='heroNext'){const h=b.closest('.now').querySelector('.heroCarousel');heroGo(h,slide+(a==='heroNext'?1:-1))}
 else if(a.startsWith('done')){
  if(!t.done){const row=b.closest('.row'),card=b.closest('.now');burst(b,color(t.course));row?.classList.add('completing');card?.classList.add('leaving');if(row||card)await sleep(row?420:320)}
  await api('items/'+id,'PUT',{...t,done:!t.done});if(modal.open)modal.close();nowEnter=!t.done;await load()
  if(!t.done){const left=tasks.filter(x=>!x.done&&gap(x.due)<=0).length;toast(left?'완료! 오늘 할 일이 '+left+'개 남았어요.':'오늘 할 일을 모두 끝냈어요! 🎉')}
 }
 else if(a.startsWith('go')){const c=classOf(t);if(c)window.open('/eclass/#'+c.id,'_blank','noopener');else detail(t)}
 else if(a.startsWith('view'))detail(t)
 else if(a.startsWith('edit'))editor(t)
 else if(a.startsWith('remove')&&confirm((t?'\''+t.title+'\' ':'')+'삭제할까요?')){await api('items/'+id,'DELETE');modal.close();await load()}
 else if(a==='close')modal.close()
 else if(a==='new')editor()
 else if(a==='lms')go(6)
 else if(a==='notice'||a==='portfolio'||a==='realLms')analyze(a==='portfolio','',a==='realLms')
 else if(a==='lmsReset')await resetLinked()
 else if(a==='clearTimetable')await clearTimetable()
 else if(a==='unlink'){localStorage.removeItem('demo-class-connected');render();toast('자동 연동을 해제했어요. 저장된 자료와 일정은 유지됩니다.')}
 else if(a==='plan')showPlan()
 else if(a.startsWith('plandel')){const [d,m,tid]=a.slice(7).split('_');saveJSON(planKey,loadJSON(planKey,[]).filter(b=>!(b.date===d&&String(b.a)===m&&String(b.taskId)===tid)));render();toast('AI 계획 1개를 지웠어요.')}
 else if(a.startsWith('planday')){const d=a.slice(7),left=loadJSON(planKey,[]),n=left.filter(b=>b.date===d).length;if(confirm('이 날의 AI 계획 '+n+'개를 지울까요?')){saveJSON(planKey,left.filter(b=>b.date!==d));render();toast('AI 계획 '+n+'개를 지웠어요.')}}
 else if(a.startsWith('planAdd')||a.startsWith('planSkip')){
  const r=room(),m=r.messages[id],o=loadJSON(offerKey,{})
  if(m&&o[m.id]){
   if(a.startsWith('planAdd')){saveJSON(planKey,[...loadJSON(planKey,[]).filter(b=>b.date<today),...o[m.id].blocks]);o[m.id].state='added';o[m.id].addedAt=Date.now();try{sessionStorage.setItem('plan-drop','1')}catch{};toast('이번 주 계획 '+o[m.id].blocks.length+'개를 일정에 추가했어요.')}
   else o[m.id].state='skip'
   saveJSON(offerKey,o);refreshRoom(r)
  }
 }
 else if(a==='askc')await openProject(course)
 else if(a.startsWith('askt')){modal.close();await openProject(t.course);await ask(t.title+' 어떻게 시작하면 좋을까?')}
 else if(a==='olderChats')await olderMessages()
 else if(a==='chatArchive')await showArchive()
 else if(a==='chatDocs')pickPdfs()
 else if(a==='projectCreate')chooseProject()
 else if(a==='addSubject'){modal.close();lectureEditor()}
 else if(a.startsWith('chooseProject'))await openProject(courses()[id])
 else if(a.startsWith('projectTab'))await openProject(projectNames()[id])
 else if(a==='generalChat')await openProject('')
 else if(a==='roomNew')await enterRoom(!room().messages.length?room():makeRoom(room().subject))
 else if(a.startsWith('roomPick'))await enterRoom(rooms[id])
 else if(a==='chatclear'){
  if(pending.has(room().id))toast('답변이 끝난 후 지울 수 있어요.')
  else if(confirm('현재 채팅의 메시지만 지울까요?')){
   const r=room()
   if(r.stored)r.revision=(await api('chats/'+r.id+'?revision='+r.revision,'DELETE')).revision
   r.messages=[];r.title='';r.before=0;r.updated=Date.now();render()
  }
 }
 else if(a.startsWith('ask'))await ask(b.textContent)
 else if(a==='settings')popup('설정','<p>이 PC의 SQLite에 저장되는 개인용 서비스입니다.</p><p>'+(ai?'AI 연결됨 · AI 비서와 공지 분석에 AI를 사용해요.':'AI 키 없음 · 기본 기능만 동작해요. .env에 GEMINI_API_KEY를 넣고 서버를 재시작하세요.')+'</p>'+btn('nav4',icon('folder-open',16)+'포트폴리오 열기','light')+btn('demo','예시 일정 삭제','light')+btn('seed','빈 목록에 예시 추가','light'))
 else if(a==='demo'||a==='seed'){await api('sample',a==='demo'?'DELETE':'POST');modal.close();course='';await load()}
 else if(a.startsWith('download')){let link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['# '+t.title+'\n\n'+t.note],{type:'text/markdown'}));link.download=t.title+'.md';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)}
 }catch(err){toast(err.message)}
})
async function init(){
 await initChats()
 if(location.hash==='#import-chats'&&location.origin==='http://127.0.0.1:8000'){
  location.replace('http://127.0.0.1:8001/#assistant')
  return
 }
 const hash=location.hash
 if(hash==='#demo-connect')page=6
 else if(!hash.startsWith('#eclass='))fromHash(hash)
 if(selected)month=dt(selected)
 history.replaceState(null,'',stateUrl())
 await load()
 await startLibrary().catch(()=>toast('이 브라우저의 자료 저장 권한을 확인하세요.'))
 if(hash.startsWith('#eclass='))analyze(false,decodeURIComponent(hash.slice(8)),true)
}
init().catch(err=>toast(err.message))
// 1분마다 시계와 시간 기준 화면(대시보드, 시간표)을 조용히 갱신한다.
let shownMinute=hhmm()
setInterval(()=>{
 const m=hhmm();if(m===shownMinute||!today)return
 shownMinute=m
 const c=$('#clock');if(c)c.textContent=m
 if((page===0||page===2)&&!modal.open&&!swipe&&!$('.confetti'))render()
},15000)
window.addEventListener('focus',async()=>{
 if(!today||modal.open||page>3)return
 try{
   const v=await api('items')
   if(!modal.open&&page<=3&&v.items.some(t=>t.eclass_id&&!tasks.some(old=>old.id===t.id))){
     await load()
     toast('E-Class에서 가져온 과제를 반영했어요.')
   }
 }catch{}
})

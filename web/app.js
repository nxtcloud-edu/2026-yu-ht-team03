const $=s=>document.querySelector(s), modal=$('#modal')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(n,w=19)=>'<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n].map(([tag,a])=>'<'+tag+' '+Object.entries(a).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
const btn=(a,label,cls='',hint='')=>'<button type="button" data-act="'+a+'" class="'+cls+'" '+(hint?'aria-label="'+hint+'" title="'+hint+'"':'')+'>'+label+'</button>'
let tasks=[],cards=[],lectures=[],today,ai,page=0,filter=0,month,selected='',course='',timer,dialogId=0
const pad=n=>String(n).padStart(2,'0'),iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),dt=s=>new Date(s+'T00:00:00'),plus=(s,n)=>{let d=dt(s);d.setDate(d.getDate()+n);return iso(d)}
const gap=s=>Math.round((dt(s)-dt(today))/86400000),day=s=>['일','월','화','수','목','금','토'][dt(s).getDay()]
const colors=['#6c5fc7','#d0803a','#3a9a6e','#c0587d','#3f8db3','#9c8a35']
let avail=0,nowEnter=false,lastPage=-1
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const hhmm=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())}
function burst(el,c){
 if(!el)return
 const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,palette=[c,'#c6f135','#2563eb','#ff8a76','#ffd166']
 for(let i=0;i<26;i++){
 const d=document.createElement('i'),a=Math.random()*Math.PI*2,v=60+Math.random()*90
 d.className='confetti';d.style.cssText='left:'+x+'px;top:'+y+'px;background:'+palette[i%palette.length]+';--dx:'+Math.cos(a)*v+'px;--dy:'+(Math.sin(a)*v-40)+'px;--r:'+(Math.random()*540-270)+'deg'
 document.body.appendChild(d);setTimeout(()=>d.remove(),900)
 }
}
async function stream(el,text){
 if(!el)return
 const step=Math.max(1,Math.ceil(text.length/70))
 for(let i=0;i<=text.length;i+=step){el.textContent=text.slice(0,i);const h=$('#history');if(h)h.scrollTop=h.scrollHeight;await sleep(16)}
 el.textContent=text
}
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
const nav=['대시보드','내 일정','시간표','과제 관리','포트폴리오','AI 비서','E-Class']
const routes=['home','calendar','timetable','tasks','portfolio','assistant','lms']
const stateUrl=()=>'#'+routes[page]+(page===3&&course?'/'+encodeURIComponent(course):'')+(page===1&&selected?'/'+selected:'')
function fromHash(h){
 const [r,arg='']=h.slice(1).split('/'),p=routes.indexOf(r)
 if(p<0)return false
 page=p;course=p===3&&arg?decodeURIComponent(arg):'';selected=p===1&&/^\d{4}-\d\d-\d\d$/.test(arg)?arg:''
 return true
}
function go(p,opt={}){
 page=p;course=opt.course||'';selected=opt.selected||'';filter=0;month=dt(selected||today)
 if(location.hash!==stateUrl())history.pushState(null,'',stateUrl())
 render();scrollTo(0,0)
}
window.addEventListener('popstate',()=>{
 if(modal.open)modal.close()
 if(!today)return
 if(!fromHash(location.hash)){page=0;course=selected=''}
 month=dt(selected||today);filter=0;render()
})
function render(){
 $('#side').innerHTML=btn('nav0','<span class="logo">'+icon('graduation-cap',26)+'</span>Campus <em>ON</em>','brand')+
 '<small>메뉴</small>'+nav.map((n,i)=>btn('nav'+i,icon(['layout-dashboard','calendar-days','book-open','list-checks','folder-open','sparkles','cloud-download'][i])+n,'nav '+(page===i?'active':''))).join('')+
 '<hr><small>내 과목</small><div class="subjects">'+courses().map((c,i)=>btn('course'+i,'<i style="background:'+color(c)+'"></i>'+esc(c),'nav '+(course===c?'active':''))).join('')+'</div><footer>'+
 btn('settings',icon('settings')+'설정','nav')+'</footer>'
 $('#top').innerHTML=btn('menu',icon('menu'),'mobile','메뉴')+'<div class="title"><small>'+Number(today.slice(5,7))+'월 '+Number(today.slice(8))+'일 '+day(today)+'요일 · <span id="clock">'+hhmm()+'</span></small><h1>'+nav[page]+'</h1></div><div class="spacer"></div>'+btn(page===4?'portfolio':page===2?'lecture':'new',icon('plus',18)+(page===4?'새 포트폴리오':page===2?'수업 추가':'일정 추가'),'primary')
 $('#view').innerHTML=[dashboard,calendarPage,timetable,allTasks,portfolio,chat,showLibrary][page]()
 if(page!==lastPage){const v=$('#view');v.classList.remove('enter');void v.offsetWidth;v.classList.add('enter');lastPage=page;clearTimeout(v.t);v.t=setTimeout(()=>v.classList.remove('enter'),900)}
 if(page===5){const h=$('#history');h.scrollTop=h.scrollHeight}
}

function sort(list){return [...list].sort((a,b)=>a.done-b.done||a.due.localeCompare(b.due)||b.important-a.important||a.time.localeCompare(b.time))}
function rows(list){
 return sort(list).map(t=>'<div class="row '+(t.done?'done':'')+'" style="--c:'+color(t.course)+'">'+btn('done'+t.id,t.done?icon('check',15):'','box',t.done?'완료 취소':'완료하기')+
 btn('edit'+t.id,'<span class="details"><b>'+esc(t.title)+'</b><span class="meta"><label>'+esc(t.course)+'</label>'+icon('clock-3',13)+t.due.slice(5).replace('-','/')+' '+t.time+' · '+t.minutes+'분'+(t.important?' · <span class="imp">중요</span>':'')+'</span></span><span class="badge '+tone(t)+'">'+dday(t)+'</span>','rowbtn')+'</div>').join('')||'<div class="empty">해당하는 일정이 없어요.</div>'
}
function pick(m){
 const p=sort(tasks.filter(t=>!t.done))
 return (m&&p.find(t=>t.minutes<=m&&gap(t.due)<=3))||p[0]
}
function why(t,m,auto){
 const g=gap(t.due)
 let s=g<0?'기한이 '+(-g)+'일 지났어요. 가장 먼저 정리하세요.':g===0?'오늘 '+t.time+' 마감이에요. 지금 시작해야 해요.':g===1?'내일 '+t.time+' 마감이라 오늘 끝내 두면 여유가 생겨요.':t.important?'중요 표시된 과제 중 마감이 가장 가까워요.':'남은 과제 중 마감이 가장 먼저 다가와요.'
 const span=auto?'다음 수업 전 '+fmt(m):fmt(m)
 if(m)s+=t.minutes<=m?' '+span+' 안에 끝낼 수 있어요.':' '+span+' 동안 일부를 먼저 진행해 두세요.'
 return s
}
function schedule(){
 const n=nowMin(),tl=todayLectures(),cur=tl.find(l=>mins(l.start)<=n&&n<mins(l.end)),next=tl.find(l=>mins(l.start)>n)
 const free=!cur&&next?mins(next.start)-n:0
 const text=cur?'지금 '+cur.course+' 수업 중 · '+cur.end+' 종료':next?'다음 수업 '+next.course+' '+next.start+(next.room?' · '+next.room:'')+' · '+fmt(free)+' 남음':tl.length?'오늘 수업이 모두 끝났어요':''
 return {free,text}
}
function now(){
 const sc=schedule(),auto=!avail&&sc.free>=15,m=avail||(auto?sc.free:0)
 const t=pick(m)
 const enter=nowEnter;nowEnter=false
 return '<section class="now'+(enter?' enter':'')+'"><div><div class="now-top"><span class="kicker">'+icon('alarm-clock',15)+'지금 할 일</span>'+(sc.text?'<span class="free">'+icon('book-open',14)+esc(sc.text)+'</span>':'')+'<div class="chips"><small>남은 시간</small>'+[30,60,120].map(m=>btn('avail'+m,fmt(m),avail===m?'on':'')).join('')+'</div></div>'+
 (t?'<h2>'+esc(t.title)+'</h2><div class="now-meta"><span class="dot" style="background:'+color(t.course)+'"></span>'+esc(t.course)+' · '+dday(t)+' · '+t.due.slice(5).replace('-','/')+' '+t.time+' 마감 · 예상 '+t.minutes+'분</div><p class="why">'+esc(why(t,m,auto))+'</p><div class="now-act">'+btn('go'+t.id,'과제하러 가기 '+icon('arrow-right',17),'accent')+btn('view'+t.id,'자세히 보기','ghost')+btn('done'+t.id,icon('check',16)+'완료','ghost')+btn('plan','오늘 계획 전체 '+icon('arrow-right',15),'ghost')+'</div>'
 :'<h2>남은 할 일이 없어요</h2><p class="why">공지를 붙여넣으면 마감과 중요도를 읽어 다음 할 일을 골라 드려요.</p><div class="now-act">'+btn('notice',icon('file-text',17)+'공지 붙여넣기','accent')+btn('lms',icon('cloud-download',17)+'E-Class 가져오기','ghost')+'</div>')+
 '</div></section>'
}
function steps(){
 const s=[[lectures.length>0,'book-open','시간표 등록','수업 시간을 넣으면 공강에 맞춰 할 일을 골라 드려요.','lecture','수업 추가'],
 [tasks.some(t=>t.eclass_id||/E-Class 공지/.test(t.note||''))||!!library,'cloud-download','E-Class 연동','강의실 공지와 과제를 한 번에 가져와요.','lms','연동하러 가기'],
 [tasks.length>0,'plus','과제 직접 추가','단톡방이나 수업 중에 들은 과제도 넣어 두세요.','new','과제 추가']]
 const done=s.filter(x=>x[0]).length
 if(done===3)return ''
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
 ...tasks.filter(t=>t.due===today).map(t=>({at:t.time,act:'edit'+t.id,c:t.course,title:t.title,sub:t.course+' · '+t.time+' 마감',kind:t.done?'완료':'마감',past:t.done||mins(t.time)<=n}))].sort((a,b)=>a.at.localeCompare(b.at))
 let html='',marked=false
 for(const e of ev){
 if(!marked&&mins(e.at)>n){html+='<div class="nowmark">지금 '+pad(Math.floor(n/60))+':'+pad(n%60)+'</div>';marked=true}
 html+=btn(e.act,'<span class="at">'+e.at+'</span><span class="what" style="--c:'+color(e.c)+'"><b>'+esc(e.title)+'</b><small>'+esc(e.sub)+'</small></span><span class="kind'+(e.kind==='마감'?' due':'')+'">'+(e.live?'수업 중':e.kind)+'</span>','ev'+(e.past&&!e.live?' past':'')+(e.live?' live':''))
 }
 if(ev.length&&!marked)html+='<div class="nowmark">지금 '+pad(Math.floor(n/60))+':'+pad(n%60)+'</div>'
 return '<section class="panel"><div class="line"><h3>오늘</h3><small>수업과 마감</small><div class="spacer"></div>'+btn('nav2','시간표 '+icon('chevron-right',15),'muted')+'</div>'+
 (late.length?'<div class="late">'+late.map(t=>btn('edit'+t.id,icon('alarm-clock',15)+'<span>'+esc(t.title)+'</span><small>'+(-gap(t.due))+'일 지남</small>')).join('')+'</div>':'')+
 (html?'<div class="tl">'+html+'</div>':'<p class="empty-s">오늘은 수업도 마감도 없어요.</p>')+'</section>'
}
function miniWeek(){
 const from=Math.min(9,...lectures.map(l=>Math.floor(mins(l.start)/60))),to=Math.max(18,...lectures.map(l=>Math.ceil(mins(l.end)/60))),H=30,td=wd(today),n=nowMin(),mon=plus(today,-td)
 const y=v=>(v-from*60)/60*H
 let html='<div class="tt mini" style="--days:7;--h:'+H+'px"><div></div>'
 for(let d=0;d<7;d++)html+='<b class="'+(d===td?'today':'')+(d<td?' gone':'')+'">'+'월화수목금토일'[d]+'</b>'
 html+='<div class="hours">'+[...Array(to-from)].map((_,i)=>'<span>'+(from+i)+'</span>').join('')+'</div>'
 for(let d=0;d<7;d++){
 html+='<div class="tcol'+(d===td?' today':'')+(d<td?' gone':'')+'" style="height:'+(to-from)*H+'px">'+lectures.filter(l=>l.day===d).map(l=>'<button type="button" data-act="lec'+l.id+'" class="lec" title="'+esc(l.course)+' '+l.start+'–'+l.end+(l.room?' '+esc(l.room):'')+'" style="top:'+y(mins(l.start))+'px;height:'+(y(mins(l.end))-y(mins(l.start)))+'px;--c:'+color(l.course)+'"><b>'+esc(l.course)+'</b></button>').join('')+
 (d===td&&n>=from*60&&n<to*60?'<i class="nowline" style="top:'+y(n)+'px"></i>':'')+'</div>'
 }
 html+='</div>'
 return '<section class="panel mini-week"><div class="line"><h3>이번 주 시간표</h3><div class="spacer"></div>'+btn('nav2','전체 시간표 '+icon('chevron-right',15),'muted')+'</div>'+
 (lectures.length?html:'<p class="empty-s">시간표를 등록하면 이번 주 수업과 마감이 여기에 보여요.</p>')+'</section>'
}
function dashboard(){
 return steps()+(tasks.length?now():'')+weekStrip()+'<div class="dash two">'+timeline()+miniWeek()+'</div>'+
 (tasks.some(t=>t.demo)?'<p class="hint">예시 데이터가 들어 있어요. 설정에서 한 번에 지울 수 있어요.</p>':'')
}
function calendar(){
 const y=month.getFullYear(),m=month.getMonth(),a=new Date(y,m,1).getDay(),num=new Date(y,m+1,0).getDate()
 let cells=[...'일월화수목금토'].map(v=>'<small>'+v+'</small>').join('')
 for(let i=0;i<Math.ceil((a+num)/7)*7;i++){
 let d=new Date(y,m,i-a+1),s=iso(d),list=sort(tasks.filter(t=>t.due===s&&!t.done))
 cells+=btn('day'+s,'<span>'+d.getDate()+'</span><div class="evs">'+list.slice(0,2).map(t=>'<em style="--c:'+color(t.course)+'">'+esc(t.title)+'</em>').join('')+(list.length>2?'<small>+'+(list.length-2)+'건</small>':'')+'</div>',(s===(selected||today)?'picked ':'')+(s===today?'is-today ':'')+(m!==d.getMonth()?'fade':''),s)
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
 return '<section class="panel"><div class="line"><h3>이번 학기 시간표</h3><small>수업 블록을 누르면 수정할 수 있어요</small></div>'+(lectures.length?'':'<p>아직 등록된 수업이 없어요. 오른쪽 위 수업 추가로 시간표를 만들어 보세요. 시간표가 있으면 다음 수업 전 빈 시간에 맞춰 할 일을 추천해 드려요.</p>')+html+'</div></section>'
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
 const s=selected||today,ls=lectures.filter(l=>l.day===wd(s)).sort((a,b)=>a.start.localeCompare(b.start)),ts=tasks.filter(t=>t.due===s)
 return '<div class="grid cal">'+calendar()+'<section class="panel"><small class="kick">선택한 날</small><h3>'+Number(s.slice(5,7))+'월 '+Number(s.slice(8))+'일 '+day(s)+'요일</h3>'+
 (ls.length?'<div class="group"><h4>수업 <span>'+ls.length+'</span></h4>'+ls.map(l=>btn('lec'+l.id,'<span class="at">'+l.start+'</span><span class="what" style="--c:'+color(l.course)+'"><b>'+esc(l.course)+'</b><small>'+esc(l.room||'')+' '+l.start+'–'+l.end+'</small></span>','ev')).join('')+'</div>':'')+
 '<div class="group"><h4>마감 <span>'+ts.length+'</span></h4>'+rows(ts)+'</div>'+btn('new',icon('plus',16)+'이 날짜에 추가','light')+'</section></div>'
}
function allTasks(){
 const list=tasks.filter(t=>!course||t.course===course)
 const groups=[['기한 지남',t=>!t.done&&gap(t.due)<0],['오늘',t=>!t.done&&gap(t.due)===0],['이번 주',t=>!t.done&&gap(t.due)>0&&gap(t.due)<7],['그 이후',t=>!t.done&&gap(t.due)>=7],['완료',t=>t.done]]
 return '<div class="chiprow">'+btn('allc','전체','chip'+(course?'':' on'))+courses().map((c,i)=>btn('course'+i,'<i style="background:'+color(c)+'"></i>'+esc(c),'chip'+(course===c?' on':''))).join('')+'</div>'+
 '<section class="panel"><div class="line"><h3>'+esc(course||'전체 과목')+'</h3><span class="count">'+list.filter(t=>!t.done).length+'개 남음</span><div class="spacer"></div>'+(course?btn('askc',icon('sparkles',16)+'이 과목 AI에게 묻기','light'):'')+btn('notice',icon('file-text',16)+'공지로 추가','light')+'</div>'+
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
let chatLog=[],chatCourse=''
try{chatLog=JSON.parse(localStorage.getItem('campus-chat')||'[]')}catch{}
function saveChat(){try{localStorage.setItem('campus-chat',JSON.stringify(chatLog.slice(-200)))}catch{}}
function tagOf(s){const t=tasks.find(t=>s.includes(t.title));return t?t.course:courses().find(c=>s.includes(c))||''}
function historyHtml(){
 const list=chatLog.filter(m=>chatCourse?m.course===chatCourse:m.from!=='course')
 return '<p class="pre">'+(chatCourse?esc(chatCourse)+' 과목 대화만 모아 보고 있어요.\n이 과목에 대해 물어보면 이 과목 과제만 보고 답해요.':'안녕하세요. 등록된 일정과 과제를 보고 계획을 도와드릴게요.\n오른쪽 예시를 누르거나 직접 물어보세요.')+'</p>'+
 list.map(m=>m.who==='me'?'<p class="bubble">'+esc(m.text)+'</p>':'<p class="pre">'+(m.course&&!chatCourse?'<small class="tag">'+esc(m.course)+'</small>':'')+'<span class="msg">'+esc(m.text)+'</span>'+(m.by==='gemini'?'<small class="by">Gemini</small>':m.by==='rule'?'<small class="by">기본 기능</small>':m.by==='fail'?'<small class="by">기본 기능 · Gemini 연결 실패</small>':'')+'</p>').join('')
}
function threads(){
 const list=courses().map(c=>[c,chatLog.filter(m=>m.course===c&&m.from==='course')]).filter(x=>x[1].length)
 if(!list.length)return ''
 return '<div class="threads"><small class="kick">과목별 대화</small>'+list.map(([c,ms])=>{const q=ms.filter(m=>m.who==='me').pop();return '<button type="button" data-act="chatc'+courses().indexOf(c)+'" class="thread" style="--c:'+color(c)+'"><b>'+esc(c)+'</b><small>'+ms.length+'개 · '+esc(q?q.text:'')+'</small></button>'}).join('')+'</div>'
}
function loads(){
 const p=tasks.filter(t=>!t.done)
 return [...Array(7)].map((_,i)=>{const s=plus(today,i),ts=p.filter(t=>i?t.due===s:t.due<=s);return {i,s,ts,m:ts.reduce((a,t)=>a+t.minutes,0)}})
}
const dayLabel=d=>d.i?day(d.s)+'요일('+Number(d.s.slice(8))+'일)':'오늘'
function suggestions(){
 if(chatCourse){
 const p=sort(tasks.filter(t=>!t.done&&t.course===chatCourse)).slice(0,2)
 return p.length?[p[0].title+' 어떻게 시작하면 좋을까?',p[0].title+' 제출 전 체크리스트 만들어줘',p[0].title+' 제출 조건 알려줘',...(p[1]?[p[1].title+' 어떻게 시작하면 좋을까?']:[])]:[chatCourse+' 이번 주 일정 알려줘']
 }
 const o=loads().find(d=>d.m>180)
 return ['지금 남은 시간에 뭐부터 할까?',o?dayLabel(o).replace(/\(.*\)/,'')+'에 과제 '+fmt(o.m)+' 몰렸는데 어떻게 나눌까?':'이번 주에 과제 몰리는 날 있어?','오늘 할 일 정리해줘','이번 주 마감 일정 알려줘']
}
function startPlan(t){
 const n=(t.note||'').split('\n').map(x=>x.trim()).filter(x=>x&&!/^E-Class 공지/.test(x))
 const k=/다이어그램|ER/.test(t.title)?'diagram':/발표|영상|시연/.test(t.title)?'present':/시험|퀴즈|쪽지/.test(t.title)?'exam':/실습|코드|구현|세팅|배포|페이지|환경/.test(t.title)&&!/보고서/.test(t.title)?'build':'doc'
 const steps={doc:['양식과 제출 조건 확인','소제목 3~4개만 먼저 적기','소제목별로 초안 채우기','파일명·형식 확인 후 제출'],diagram:['요구사항에서 개체(명사) 뽑기','개체별 주요 속성 적기','관계와 다대다 연결 테이블 그리기','양식에 옮겨 제출'],present:['전달할 핵심 한 문장 정하기','장면·슬라이드 순서 5개 적기','자료 만들기','리허설 한 번'],exam:['시험 범위 목록 만들기','범위별 예제 하나씩 직접 풀기','틀린 유형만 다시 보기'],build:['실행 환경부터 띄우기','가장 작은 동작 하나 완성','나머지 기능 붙이기','결과 화면 캡처']}[k]
 const first=Math.max(10,Math.round(t.minutes/steps.length/5)*5)
 return t.title+' · '+t.course+' · '+dday(t)+'\n\n'+(n[0]?'제출 조건: '+n.slice(0,2).join(' ')+'\n\n':'')+steps.map((x,i)=>(i+1)+'. '+x+(i?'':'  ← 지금 '+first+'분만 해 보세요')).join('\n')+'\n\n전체 예상 '+t.minutes+'분이에요. 첫 단계만 끝내도 다음이 훨씬 쉬워져요.'
}
function splitPlan(){
 const ds=loads(),o=ds.find(d=>d.m>180)
 if(!o)return '앞으로 7일 동안 하루 3시간을 넘는 날이 없어요. 지금 속도면 괜찮아요.'
 const moves=[]
 for(const t of [...o.ts].sort((a,b)=>b.minutes-a.minutes)){
 if(o.m<=180)break
 const to=ds.filter(d=>d.i<o.i&&d.m+t.minutes<=180).sort((a,b)=>a.m-b.m)[0]
 if(!to)continue
 to.m+=t.minutes;o.m-=t.minutes;moves.push('· '+t.title+' ('+t.minutes+'분) → '+dayLabel(to)+'에 미리')
 }
 return dayLabel(o)+'에 마감 과제가 몰려 있어요.\n\n'+(moves.length?moves.join('\n')+'\n\n이렇게 나누면 '+dayLabel(o)+'은 '+fmt(o.m)+'으로 줄어요. 수업 사이 빈 시간에 넣어 보세요.':'앞날에도 여유가 부족해요. 가장 큰 과제부터 오늘 30분씩 나눠 시작해 보세요.')
}
const doForMe=s=>/대신|(보고서|레포트|리포트|과제|답안|정답|코드|다이어그램|설계서|본문|에세이|발표 ?자료|문제|일지|계획서|제안서).{0,10}(써|작성해|풀어|짜|그려|만들어|완성해|알려)/.test(s)&&!/체크리스트|계획 짜|일정|시작/.test(s)
function guide(t){
 return '과제 결과물은 직접 작성해야 해요. 대신 스스로 끝낼 수 있게 길잡이를 드릴게요.\n\n'+(t?startPlan(t)+'\n\n':'')+'막히는 개념이 있으면 "○○가 뭐야?"처럼 구체적으로 물어보세요. 개념은 설명해 드릴게요.'
}
function checklist(t){
 const note=(t.note||'').replace(/\n*E-Class 공지[\s\S]*$/,''),items=[]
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
function nowPlan(){
 const sc=schedule(),auto=sc.free>=15,m=auto?sc.free:60,t=pick(m)
 if(!t)return '남은 할 일이 없어요. 쉬어도 괜찮아요.'
 return (sc.text?sc.text+'\n\n':'')+'지금 할 일: '+t.title+' ('+t.course+')\n'+why(t,m,auto)
}
function conditions(list,one){
 const l=(one?list:list.filter(t=>gap(t.due)<=6)).slice(0,5)
 if(!l.length)return '이번 주 마감 과제가 없어요.'
 return l.map(t=>{const n=(t.note||'').split('\n').map(x=>x.trim()).filter(x=>x&&!/^E-Class 공지/.test(x));return '· '+t.title+' ('+t.due.slice(5).replace('-','/')+' '+t.time+')\n  '+(n.length?n.slice(0,2).join(' '):'메모 없음')}).join('\n\n')
}
function chat(){
 const used=courses().filter(c=>chatLog.some(m=>m.course===c))
 const q=suggestions()
 return (used.length||chatCourse?'<div class="chiprow">'+btn('chatall','전체 대화','chip'+(chatCourse?'':' on'))+[...new Set([...used,...(chatCourse?[chatCourse]:[])])].map(c=>btn('chatc'+courses().indexOf(c),'<i style="background:'+color(c)+'"></i>'+esc(c),'chip'+(chatCourse===c?' on':''))).join('')+'</div>':'')+
 '<div class="chat"><section class="panel talk"><div id="history">'+historyHtml()+'</div>'+
 '<form id="question"><input required maxlength="300" placeholder="'+(chatCourse?esc(chatCourse)+'에 대해 물어보세요':'예: 웹 프로그래밍 마감 내일로 미뤄줘')+'"><button class="primary">'+icon('send',16)+'보내기</button></form>'+consent()+'</section>'+
 '<section class="panel tips"><p class="guide-note">'+icon('book-open',15)+'과제를 대신 써 주지 않아요. 스스로 끝낼 수 있게 길잡이를 드려요.</p><small class="kick">이렇게 물어보세요</small>'+q.map((v,i)=>btn('ask'+i,v,'suggest')).join('')+(chatCourse?'':threads())+(chatLog.length?btn('chatclear','대화 기록 지우기','muted'):'')+'</section></div>'
}

function plan(list=tasks.filter(t=>!t.done&&gap(t.due)<3)){
 let n=0
 return sort(list).map((t,i)=>{n+=t.minutes;return (i+1)+'. '+t.title+' ('+t.minutes+'분)\n'+t.due+' '+t.time+' 마감 · '+(t.note?t.note.replace(/\n*E-Class 공지[\s\S]*$/,'').slice(0,120):'요구사항 확인 → 작업 → 제출 확인')}).join('\n\n')+(n?'\n\n예상 작업 시간 '+n+'분':'예정된 작업이 없어요.')
}
function classOf(t){return /E-Class 공지/.test(t.note||'')||t.eclass_id?library?.classes.find(c=>c.name===t.course):null}
function detail(t){
 const c=classOf(t),g=gap(t.due)
 const docs=c?c.docs.map(d=>'<a class="material" href="'+docLinks.get(d.file)+'" target="_blank" rel="noopener"><span>PDF</span>'+esc(d.title)+'</a>').join(''):''
 popup(esc(t.title),'<p class="detail-meta"><span class="dot" style="background:'+color(t.course)+'"></span>'+esc(t.course)+' · '+t.due.slice(5).replace('-','/')+' '+t.time+' 마감 · <b class="'+(g<0?'late':'')+'">'+dday(t)+'</b> · 예상 '+t.minutes+'분</p>'+
 (t.note?'<h4 class="detail-h">제출 조건 · 메모</h4><p class="pre detail-note">'+esc(t.note)+'</p>':'')+
 (docs?'<h4 class="detail-h">강의 자료</h4>'+docs:'')+
 '<div class="line">'+(c?'<a class="light" href="/eclass/#'+c.id+'" target="_blank" rel="noopener">E-Class 강의실 열기 ↗</a>':'')+btn('askt'+t.id,icon('sparkles',16)+'AI에게 묻기','light')+btn('edit'+t.id,'수정','light')+'<div class="spacer"></div>'+btn('done'+t.id,icon('check',16)+(t.done?'완료 취소':'완료 처리'),'primary')+'</div>')
}
function popup(title,content){dialogId++;modal.innerHTML='<div class="line"><h3>'+title+'</h3><div class="spacer"></div>'+btn('close',icon('x'),'','닫기')+'</div>'+content;if(!modal.open)modal.showModal()}
function consent(){return '<p class="hint ai-note">'+(ai?'AI 답변은 Gemini(Google)로 처리돼요. 개인정보는 넣지 마세요.':'Gemini 키가 없어 기본 기능만 동작해요. .env에 GEMINI_API_KEY를 넣으면 AI가 답해요.')+'</p>'}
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
 let v=await api('analyze','POST',{mode:port?'portfolio':'notice',text:f.querySelector('textarea').value,file:data,filename:file?.name,ai:!!ai})
 if(token===dialogId&&modal.open)editor({title:v.title,course:v.course,note:v.note,due:v.due||'',minutes:v.minutes,time:v.time,important:v.important},port)
 }catch(err){f.querySelector('#error').textContent=err.message}
 finally{button.disabled=false;button.textContent='분석 후 확인하기'}
 }
}
async function ask(s){
 const course=chatCourse||tagOf(s),change=/미뤄|옮겨|바꿔|변경/.test(s)
 let list=sort(tasks.filter(t=>!t.done)),reply='',kind='',src='rule',hit=null
 const from=chatCourse?'course':'all'
 chatLog.push({who:'me',text:s,course,from,at:Date.now()})
 const show=()=>{saveChat();if(page===5){const h=$('#history');if(h){h.innerHTML=historyHtml();h.lastElementChild?.classList.add('pop');h.scrollTop=h.scrollHeight}}}
 show()
 const typing=()=>{const h=$('#history');if(h){h.insertAdjacentHTML('beforeend','<p class="typing" aria-label="답변 작성 중"><i></i><i></i><i></i></p>');h.scrollTop=h.scrollHeight}},started=Date.now()
 typing()
 if(change){
 let matches=list.filter(t=>s.includes(t.title)||s.includes(t.course))
 if(matches.length===1){
 let due=/하루/.test(s)?plus(matches[0].due,1):(await api('analyze','POST',{mode:'notice',text:s})).due
 if(due){chatLog.push({who:'ai',text:matches[0].title+' 마감을 '+due+'로 바꾸는 창을 열었어요. 저장을 눌러야 반영돼요.',course:matches[0].course,kind:'delay',from,at:Date.now()});show();editor({...matches[0],due});return}
 }
 reply='과제 제목과 변경할 날짜를 함께 알려 주세요. 예: 모델 배포 실험 보고서 내일로 변경'
 }else{
 if(course)list=list.filter(t=>t.course===course)
 hit=list.find(t=>s.includes(t.title))||tasks.find(t=>s.includes(t.title))
 const useAI=!!ai,explain=/뭐야|뭔가요|무엇|왜|설명|차이|개념|어떻게 해|의미|아냐|아닌가|아닐까|될까|돼\?|괜찮|어때|어떨까|해야 할까|가능할까|늦었|늦은|늦지/.test(s)
 const gemini=async()=>{try{return (await api('analyze','POST',{mode:'chat',ai:true,text:s+'\n'+JSON.stringify(list).slice(0,28000)})).answer||'답을 만들지 못했어요. 다시 물어봐 주세요.'}catch(err){src='fail';return 'Gemini 응답을 받지 못했어요. '+err.message}}
 if(doForMe(s))reply=guide(hit||list[0])
 else if(/체크리스트/.test(s)&&(hit||list[0]))reply=checklist(hit||list[0])
 else if(/어떻게 시작|시작하면|시작할까/.test(s)&&(hit||list[0]))reply=startPlan(hit||list[0])
 else if(/몰렸|몰리는|나눌|나눠|분산/.test(s))reply=splitPlan()
 else if(/뭐부터|남은 시간|빈 시간|지금 뭐/.test(s))reply=nowPlan()
 else if(/조건|제출 방법|제출 형식/.test(s))reply=conditions(hit?[hit]:list,!!hit)
 else if(useAI&&explain){src='gemini';reply=await gemini()}
 else if(/할 일|할일|계획|우선순위|과제|일정|마감/.test(s))reply=plan(list.filter(t=>s.includes('내일')?gap(t.due)===1:s.includes('오늘')?gap(t.due)<=0:s.includes('이번 주')?gap(t.due)<=6-(dt(today).getDay()+6)%7:true))
 else if(useAI){src='gemini';reply=await gemini()}
 else{src='none';const ex=list[0];reply='AI(Gemini) 키가 설정되지 않아 이 질문에는 답하기 어려워요.\n\n'+'이런 건 지금 바로 답할 수 있어요.\n· 지금 뭐부터 할까?\n· 이번 주에 과제 몰리는 날 있어?'+(ex?'\n· '+ex.title+' 어떻게 시작하면 좋을까?\n· '+ex.title+' 제출 전 체크리스트 만들어줘':'')}
 }
 if(ai&&src==='rule'&&reply){
 const rel=(hit?[hit]:list.slice(0,5)).map(t=>({title:t.title,course:t.course,due:t.due,time:t.time,minutes:t.minutes,note:String(t.note||'').replace(/\n*E-Class 공지[\s\S]*$/,'').slice(0,600)}))
 try{const v=await api('analyze','POST',{mode:'assist',ai:true,text:'질문: '+s+'\n\n계산 결과:\n'+reply+'\n\n관련 과제:\n'+JSON.stringify(rel)});if(typeof v.answer==='string'&&v.answer.trim()){reply=v.answer.trim();src='gemini'}else src='fail'}catch{src='fail'}
 }
 await sleep(Math.max(0,600-(Date.now()-started)))
 chatLog.push({who:'ai',text:reply,course,kind,from,by:src,at:Date.now()})
 show()
 if(page===5)await stream($('#history')?.lastElementChild?.querySelector('.msg'),reply)
}

document.addEventListener('submit',e=>{if(e.target.id==='question'){e.preventDefault();const input=e.target.querySelector('input');ask(input.value).catch(err=>toast(err.message));input.value=''}})
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-act]'),a=b?.dataset.act
 if(!a)return
 const id=Number(a.match(/\d+$/)?.[0]),t=[...tasks,...cards].find(x=>x.id===id)
 if(a!=='menu')$('#side').classList.remove('show')
 try{
 if(a==='menu')$('#side').classList.toggle('show')
 else if(a.startsWith('nav'))go(id)
 else if(a.startsWith('course'))go(3,{course:courses()[id]})
 else if(a==='allc')go(3)
 else if(a==='lecture')lectureEditor()
 else if(a.startsWith('lecdel')&&confirm('이 수업을 시간표에서 삭제할까요?')){await api('lectures/'+id,'DELETE');modal.close();await load()}
 else if(a.startsWith('lec')&&!a.startsWith('lecdel'))lectureEditor(lectures.find(l=>l.id===id))
 else if(a.startsWith('day'))go(1,{selected:a.slice(3)})
 else if(a==='prev'||a==='next'){month=new Date(month.getFullYear(),month.getMonth()+(a==='prev'?-1:1),1);render()}
 else if(a.startsWith('tab')){filter=id;render()}
 else if(a.startsWith('avail')){avail=avail===id?0:id;render()}
 else if(a.startsWith('done')){
 if(!t.done){const row=b.closest('.row'),card=b.closest('.now');burst(b,color(t.course));row?.classList.add('completing');card?.classList.add('leaving');if(row||card)await sleep(row?420:320)}
 await api('items/'+id,'PUT',{...t,done:!t.done});if(modal.open)modal.close();nowEnter=!t.done;await load();if(!t.done){const n=tasks.filter(x=>x.done&&x.due===today).length,left=tasks.filter(x=>!x.done&&gap(x.due)<=0).length;toast(left?'완료! 오늘 할 일이 '+left+'개 남았어요.':'오늘 할 일을 모두 끝냈어요! 🎉')}}
 else if(a.startsWith('go')){const c=classOf(t);if(c)window.open('/eclass/#'+c.id,'_blank','noopener');else detail(t)}
 else if(a.startsWith('view'))detail(t)
 else if(a.startsWith('edit'))editor(t)
 else if(a.startsWith('remove')&&confirm('삭제할까요?')){await api('items/'+id,'DELETE');modal.close();await load()}
 else if(a==='close')modal.close()
 else if(a==='new')editor()
 else if(a==='lms')go(6)
 else if(a==='notice'||a==='portfolio'||a==='realLms')analyze(a==='portfolio','',a==='realLms')
 else if(a==='unlink'){localStorage.removeItem('demo-class-connected');render();toast('자동 연동을 해제했어요. 저장된 자료와 일정은 유지됩니다.')}
 else if(a==='plan')popup('오늘의 추천 계획','<p>마감일이 빠른 순으로, 같은 날짜에는 중요 일정을 먼저 배치했어요.</p><p class="pre">'+esc(plan())+'</p>')
 else if(a==='askc'){chatCourse=course;go(5)}
 else if(a.startsWith('askt')){modal.close();chatCourse=t.course;go(5);await ask(t.title+' 어떻게 시작하면 좋을까?')}
 else if(a==='chatall'){chatCourse='';render()}
 else if(a==='chatclear'){if(confirm('AI 비서 대화 기록을 모두 지울까요?')){chatLog=[];saveChat();render()}}
 else if(a.startsWith('chatc')){chatCourse=courses()[id];render()}
 else if(a.startsWith('ask'))await ask(b.textContent)
 else if(a==='settings')popup('설정','<p>이 PC의 SQLite에 저장되는 개인용 서비스입니다.</p><p>'+(ai?'Gemini 키 설정됨 · AI 비서와 공지 분석이 Gemini로 답해요.':'Gemini 키 없음 · 기본 기능만 동작해요. .env에 GEMINI_API_KEY를 넣고 서버를 재시작하세요.')+'</p>'+btn('demo','예시 일정 삭제','light')+btn('seed','빈 목록에 예시 추가','light'))
 else if(a==='demo'||a==='seed'){await api('sample',a==='demo'?'DELETE':'POST');modal.close();course='';await load()}
 else if(a.startsWith('download')){let link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['# '+t.title+'\n\n'+t.note],{type:'text/markdown'}));link.download=t.title+'.md';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)}
 }catch(err){toast(err.message)}
})
async function init(){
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
let shownMinute=hhmm()
setInterval(()=>{
 const m=hhmm();if(m===shownMinute||!today)return
 shownMinute=m
 const c=$('#clock');if(c)c.textContent=m
 if((page===0||page===2)&&!modal.open&&!$('.confetti'))render()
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

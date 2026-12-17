// E-Class keeps the originals in IndexedDB. Personal attachments stay in this tab.
const personalPdfs=new Map()
function classPdfs(subject){
 return (library?.classes||[]).filter(c=>!subject||c.name===subject)
  .flatMap(c=>c.docs.map(d=>({file:d.file,title:d.title,subject:c.name,blob:library.files[d.file]})))
}
function pdfChoices(r){
 return [...classPdfs(r.subject),...(personalPdfs.get(r.id)||[])]
}
function pdfSelection(r,s){
 const docs=pdfChoices(r)
 if(r.pdfSelection)return docs.filter(d=>r.pdfSelection.includes(d.file))
 const subject=r.subject||tagOf(s)
 const named=docs.filter(d=>s.includes(d.title))
 if(named.length)return named
 if(!subject)return []
 const same=docs.filter(d=>d.subject===subject)
 if(/pdf|강의\s*자료|수업\s*자료|자료실|과제\s*양식|첨부|교안|강의안|파일|문서|양식|슬라이드/i.test(s))return same
 const previous=r.messages.at(-1)
 if(previous?.sources?.length&&!/마감|남은 과제|일정|우선순위/.test(s))
  return same.filter(d=>previous.sources.some(ref=>ref.file===d.file))
 return []
}
function pdfBar(r){
 const docs=pdfChoices(r),manual=Array.isArray(r.pdfSelection)
 const chosen=manual?docs.filter(d=>r.pdfSelection.includes(d.file)):[]
 const label=manual?'PDF '+chosen.length+'개 선택':r.subject?'과목 PDF '+docs.length+'개':'PDF 가져오기'
 return btn('chatDocs',icon('file-text',15)+label,'chip'+(chosen.length?' on':''))+
 '<small>'+esc(manual?(chosen.map(d=>d.title).join(' · ')||'PDF 사용 안 함'):'PDF를 질문하면 해당 과목 자료를 Gemini로 전송해요.')+'</small>'
}
function pickPdfs(){
 const r=room(),docs=pdfChoices(r)
 const selected=new Set(r.pdfSelection||[])
 popup('PDF 가져오기','<p>이 채팅에서 Gemini가 읽을 자료를 선택하세요. 선택한 PDF 원본이 질문과 함께 Google에 전송돼요.</p>'+
 '<div id="docChoices">'+docs.map((d,i)=>'<label><input type="checkbox" value="'+i+'" '+(selected.has(d.file)?'checked':'')+'><span>'+esc(d.title)+'<small>'+esc(d.subject||'내 컴퓨터')+'</small></span></label>').join('')+'</div>'+
 (!docs.length?'<p class="hint">연결된 자료가 없어요. E-Class에서 동기화하거나 아래에서 PDF를 첨부하세요.</p>':'')+
 '<label class="pdfUpload">내 컴퓨터에서 PDF 추가<input type="file" multiple accept=".pdf,application/pdf"></label><small>개당 6MB · 합계 12MB, 6개, 150쪽 이내. 직접 추가한 파일은 이 탭에서만 유지돼요.</small>'+
 '<p id="docError" role="alert"></p><div class="line">'+btn('pdfAuto','과목 자동 선택','light')+'<div class="spacer"></div>'+btn('pdfApply','선택 적용','primary')+'</div>')
 const token=dialogId
 const update=()=>{
  if(!modal.open||dialogId!==token)return
  modal.close()
  $('#pdfBar').innerHTML=pdfBar(r)
  $('#question textarea').focus({preventScroll:true})
 }
 $('[data-act=pdfAuto]').onclick=()=>{delete r.pdfSelection;update()}
 $('[data-act=pdfApply]').onclick=async e=>{
  const picked=[...document.querySelectorAll('#docChoices input:checked')].map(el=>docs[+el.value])
  const added=[...$('.pdfUpload input').files]
  const submit=e.currentTarget
  submit.disabled=true
  try{
   for(const f of added){
    if(f.size>6291456||await f.slice(0,5).text()!=='%PDF-')throw Error('6MB 이하의 PDF만 선택하세요.')
    picked.push({file:crypto.randomUUID(),title:f.name.slice(0,240),blob:f,personal:true})
   }
   checkPdfs(picked)
   if(!modal.open||dialogId!==token)return
   const previous=personalPdfs.get(r.id)||[]
   for(const d of picked.filter(d=>d.personal&&!d.url)){
    d.url=URL.createObjectURL(d.blob)
    previous.push(d)
   }
   personalPdfs.set(r.id,previous)
   r.pdfSelection=picked.map(d=>d.file)
   update()
  }catch(err){if(dialogId===token)$('#docError').textContent=err.message}
  finally{submit.disabled=false}
 }
}
function checkPdfs(docs){
 if(docs.some(d=>!d.blob))throw Error('PDF 원본을 찾지 못했어요. E-Class를 다시 동기화하세요.')
 if(docs.length>6||docs.reduce((n,d)=>n+d.blob.size,0)>12582912)
  throw Error('PDF 가져오기에서 합계 12MB 이내로 최대 6개까지 선택해 주세요.')
}
async function encodePdfs(docs){
 checkPdfs(docs)
 return Promise.all(docs.map(async d=>{
  const src=await new Promise((ok,no)=>{
   const reader=new FileReader()
   reader.onload=()=>ok(reader.result)
   reader.onerror=()=>no(Error('PDF를 열지 못했어요. 다시 첨부하세요.'))
   reader.readAsDataURL(d.blob)
  })
  return {file:d.file,title:d.title,data:src.split(',')[1]}
 }))
}
function pdfLinks(m,r){
 if(!m.sources?.length)return ''
 return '<div class="pdfSources">'+m.sources.map(ref=>{
  const url=docLinks.get(ref.file)||personalPdfs.get(r.id)?.find(d=>d.file===ref.file)?.url
  const label=icon('file-text',14)+esc(ref.title)+(ref.page?' · '+Number(ref.page)+'쪽':'')
  return url?'<a target="_blank" rel="noopener" href="'+esc(url)+'#page='+(Number(ref.page)||1)+'">'+label+'</a>':'<small>'+label+' · 다시 첨부 필요</small>'
 }).join('')+'</div>'
}

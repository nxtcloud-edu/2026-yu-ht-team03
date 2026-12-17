const info=document.querySelector('#info')
chrome.storage.local.get(['auto','ai','status']).then(state=>{
 for(const name of ['auto','ai']){
   const input=document.getElementById(name)
   input.checked=!!state[name]
   input.onchange=()=>chrome.storage.local.set({[name]:input.checked})
 }
 if(state.status)info.textContent=state.status
})
chrome.storage.onChanged.addListener(change=>{
 if(change.status)info.textContent=change.status.newValue
})
document.querySelector('#sync').onclick=async()=>{
 try{
   const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
   info.textContent='확인 중…'
   await chrome.tabs.sendMessage(tab.id,{type:'scan'})
 }catch{info.textContent='연성대 E-Class를 열고 새로고침한 뒤 다시 시도하세요.'}
}
document.querySelector('#manual').onclick=async()=>{
 const info=document.querySelector('#info')
 try{
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
 if(new URL(tab.url).origin!=='https://eclass.yeonsung.ac.kr') throw Error()
 const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>window.getSelection().toString().trim()})
 if(!result || result.length>8000){info.textContent='본문에서 1~8,000자를 선택하세요. 선택이 안 되면 직접 복사해서 붙여넣으세요.';return}
 await chrome.tabs.create({url:'http://127.0.0.1:8000/#eclass='+encodeURIComponent(result)})
 }catch{info.textContent='연성대학교 E-Class 본문에서 다시 시도하세요.'}
}

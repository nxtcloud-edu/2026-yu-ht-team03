document.querySelector('button').onclick=async()=>{
 const info=document.querySelector('#info')
 try{
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
 if(new URL(tab.url).origin!=='https://eclass.yeonsung.ac.kr') throw Error()
 const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>window.getSelection().toString().trim()})
 if(!result || result.length>8000){info.textContent='본문에서 1~8,000자를 선택하세요. 선택이 안 되면 직접 복사해서 붙여넣으세요.';return}
 await chrome.tabs.create({url:'http://127.0.0.1:8000/#eclass='+encodeURIComponent(result)})
 }catch{info.textContent='연성대학교 E-Class 본문에서 다시 시도하세요.'}
}

chrome.storage.local.get({blocked:[]},({blocked})=>{
 const count=document.querySelector('#count'); count.textContent=blocked.length;
 const last=document.querySelector('#last');
 if(blocked.length){const item=blocked[0];try{last.textContent=`Last blocked: ${new URL(item.url).hostname} · ${item.risk}% risk`;}catch{}}
});

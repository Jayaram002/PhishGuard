import { inspectUrl } from './detector.js';
import { renderReasons } from './render-result.js';

chrome.storage.local.get({blocked:[]},({blocked})=>{
 const count=document.querySelector('#count'); count.textContent=blocked.length;
 const last=document.querySelector('#last');
 if(blocked.length){const item=blocked[0];try{last.textContent=`Last blocked: ${new URL(item.url).hostname} · ${item.risk}% risk`;}catch{}}
});

document.querySelector('#scanner').addEventListener('submit', event => {
  event.preventDefault();
  const result = inspectUrl(document.querySelector('#scan-url').value);
  document.querySelector('#scan-summary').textContent = result.valid
    ? `${result.verdict} · ${result.score} / 100`
    : 'Please enter a valid URL';
  renderReasons(document.querySelector('#scan-reasons'), result.factors);
  document.querySelector('#scan-result').hidden = false;
});

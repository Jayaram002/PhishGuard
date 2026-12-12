// Compact client-side detector for the extension service worker.
function scoreUrl(raw) {
  let u; try { u = new URL(raw); } catch { return 0; }
  const h = u.hostname.toLowerCase(); let score = 0;
  if (u.protocol !== 'https:') score += 12;
  if (h.split('.').some(s => s.startsWith('xn--'))) score += 24;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) score += 22;
  if ((h.match(/-/g)||[]).length >= 3) score += 9;
  if (h.split('.').length >= 5) score += 8;
  if (/\.(zip|top|xyz|click|work|country|gq|tk|ml)$/.test(h)) score += 10;
  if (/(login|signin|verify|account|secure|wallet|password|banking)/i.test(u.pathname+u.search)) score += 10;
  if (/@/.test(raw)) score += 20;
  const brands=['paypal','microsoft','google','apple','amazon','netflix','instagram','facebook','bank'];
  if (brands.some(b=>h.includes(b)&&h!==`${b}.com`&&!h.endsWith(`.${b}.com`))) score += 17;
  const linear=-2.5+score*.105;
  return Math.max(2,Math.min(99,Math.round(100/(1+Math.exp(-linear)))));
}
const warningPage = chrome.runtime.getURL('warning.html');
chrome.webNavigation.onBeforeNavigate.addListener(async ({tabId,url}) => {
  if (tabId < 0 || url.startsWith(warningPage) || !/^https?:/i.test(url)) return;
  const risk=scoreUrl(url);
  if (risk < 70) return;
  try {
    const {blocked = []} = await chrome.storage.local.get({blocked:[]});
    blocked.unshift({url, risk, at:Date.now()});
    await chrome.storage.local.set({blocked:blocked.slice(0,100)});
    await chrome.tabs.update(tabId,{url:`${warningPage}?url=${encodeURIComponent(url)}&risk=${risk}`});
  } catch (e) { console.warn('PhishGuard navigation warning failed',e); }
});

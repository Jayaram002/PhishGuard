import { inspectUrl } from './detector.js';

const warningPage = chrome.runtime.getURL('warning.html');
chrome.webNavigation.onBeforeNavigate.addListener(async ({tabId, frameId, url}) => {
  if (tabId < 0 || frameId !== 0 || !/^https?:/i.test(url)) return;
  const result = inspectUrl(url);
  if (!result.valid || result.verdict !== 'Likely phishing') return;
  const risk = result.score;
  try {
    const {blocked = []} = await chrome.storage.local.get({blocked:[]});
    blocked.unshift({url, risk, at:Date.now()});
    await chrome.storage.local.set({blocked:blocked.slice(0,100)});
    await chrome.tabs.update(tabId,{url:`${warningPage}?url=${encodeURIComponent(url)}`});
  } catch (e) { console.warn('PhishGuard navigation warning failed',e); }
});

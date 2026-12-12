const SHORTENERS = ['bit.ly','t.co','tinyurl.com','goo.gl','ow.ly','is.gd','buff.ly','cutt.ly','rebrand.ly'];
const SUSPICIOUS_TLDS = ['.zip','.top','.xyz','.click','.work','.country','.gq','.tk','.ml'];
const BRAND_WORDS = ['paypal','microsoft','google','apple','amazon','netflix','instagram','facebook','bank'];

export function inspectUrl(input) {
  input = typeof input === 'string' ? input.trim() : '';
  let url; try { url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`); } catch { return { valid:false, score:0, verdict:'Invalid URL', factors:[] }; }
  const host = url.hostname.toLowerCase().replace(/^www\./,'');
  let risk = 0; const signals = [];
  const add = (weight, title, detail) => { risk += weight; signals.push({ weight, title, detail }); };
  if (url.protocol !== 'https:') add(12,'No HTTPS encryption','The connection does not use HTTPS.');
  if (host.startsWith('xn--') || host.split('.').some(x=>x.startsWith('xn--'))) add(24,'Internationalized domain','Punycode can hide lookalike characters in a domain.');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) add(22,'IP address used as host','A raw IP address is unusual for a public login page.');
  if (host.includes('..') || host.length > 45) add(10,'Unusual domain structure','The hostname is unusually long or formatted.');
  if ((host.match(/-/g)||[]).length >= 3) add(9,'Many hyphens in domain','Multiple hyphens can be used to imitate trusted domains.');
  if (host.split('.').length >= 5) add(8,'Many subdomains','Several nested subdomains can obscure the registered domain.');
  if (SHORTENERS.includes(host)) add(15,'URL shortener','The final destination is hidden behind a redirect.');
  if (SUSPICIOUS_TLDS.some(t=>host.endsWith(t))) add(10,'Higher-risk domain ending','This ending appears often in disposable or deceptive links.');
  if (/@/.test(input)) add(20,'Misleading @ character','Text before @ can disguise the actual destination host.');
  if (/(login|signin|verify|account|secure|wallet|password|update|banking)/i.test(url.pathname+url.search)) add(10,'Sensitive action in URL','The path or query asks for a login or account action.');
  if (/[?&](token|session|auth|redirect|url)=/i.test(url.search)) add(8,'Redirect or session parameter','A URL parameter may route users through another destination.');
  if (BRAND_WORDS.some(b=>host.includes(b) && host !== `${b}.com` && !host.endsWith(`.${b}.com`))) add(17,'Brand name in unusual domain','A known brand appears in a hostname that may not belong to it.');
  // A small, transparent logistic model combines the extracted URL features.
  const linear = -2.5 + signals.reduce((sum,s)=>sum + s.weight * 0.105, 0);
  const model = Math.round(100 / (1 + Math.exp(-linear)));
  const score = Math.min(99, Math.max(2, model));
  const verdict = score >= 70 ? 'Likely phishing' : score >= 38 ? 'Suspicious' : 'Likely safe';
  if (!signals.length) signals.push({weight:0,title:'No obvious URL patterns found',detail:'This quick check cannot guarantee that a site is safe.'});
  return { valid:true, normalized:url.href, host, score, verdict, factors:signals };
}

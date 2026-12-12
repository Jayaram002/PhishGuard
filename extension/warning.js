import { inspectUrl } from './detector.js';
import { renderReasons } from './render-result.js';

const target = new URLSearchParams(location.search).get('url') || '';
const result = /^https?:\/\//i.test(target) ? inspectUrl(target) : null;
document.querySelector('#target').textContent = target;
document.querySelector('#back').onclick = () => history.back();
const proceed = document.querySelector('#continue');
proceed.disabled = !result?.valid;
if (result?.valid) {
  document.querySelector('#risk').textContent = `${result.score} / 100`;
  renderReasons(document.querySelector('#reasons'), result.factors);
  proceed.onclick = () => location.replace(result.normalized);
}

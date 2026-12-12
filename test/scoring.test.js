import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectUrl as dashboardScan } from '../src/detector.js';
import { inspectUrl as extensionScan } from '../extension/detector.js';

const low = 'https://example.com';
const medium = 'https://example.invalid/account?redirect=next&auth=1';
const high = 'http://demo-microsoft-login.invalid/verify';
const testWarningPage = 'chrome-extension://test-id/warning.html';

test('dashboard and extension share one detector', () => {
  assert.equal(dashboardScan, extensionScan);
  for (const url of [low, medium, high, '', ' https://example.com ']) {
    assert.deepEqual(dashboardScan(url), extensionScan(url));
  }
  assert.equal(dashboardScan(low).score, 8);
  assert.equal(dashboardScan('https://microsoft-demo.invalid/verify').verdict, 'Suspicious');
  assert.equal(dashboardScan(high).verdict, 'Likely phishing');
  assert.equal(dashboardScan('').valid, false);
  assert.deepEqual(dashboardScan(' https://example.com '), dashboardScan(low));
});

test('extension warns only on high-risk top-level navigation, using the dashboard score', async () => {
  const warnings = [];
  let listener;
  let stored;
  globalThis.chrome = {
    runtime: { getURL: () => testWarningPage },
    webNavigation: { onBeforeNavigate: { addListener: fn => { listener = fn; } } },
    storage: { local: { get: async () => ({blocked: []}), set: async value => { stored = value; } } },
    tabs: { update: async (...args) => { warnings.push(args); } }
  };
  try {
    await import('../extension/service-worker.js');
    for (const url of [low, medium, 'https://microsoft-demo.invalid/verify', testWarningPage]) {
      await listener({tabId: 1, frameId: 0, url});
    }
    await listener({tabId: 1, frameId: 1, url: high});
    assert.deepEqual(warnings, []);
    await listener({tabId: 1, frameId: 0, url: high});
    assert.equal(warnings.length, 1);
    assert.equal(new URL(warnings[0][1].url).searchParams.get('url'), high);
    assert.equal(stored.blocked[0].risk, dashboardScan(high).score);
  } finally { delete globalThis.chrome; }
});

function mockDocument() {
  const ids = new Map();
  const el = () => ({
    textContent: '', hidden: true, children: [],
    append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; },
    addEventListener(_, callback) { this.submit = callback; }
  });
  return {
    createElement: el,
    querySelector(id) { if (!ids.has(id)) ids.set(id, el()); return ids.get(id); }
  };
}

function reasons(id) {
  return document.querySelector(id).children.map(li => li.children[0].textContent);
}

test('warning and extension popup show the same score and reasons as the dashboard', async () => {
  globalThis.document = mockDocument();
  globalThis.location = {search: `?url=${encodeURIComponent(high)}&risk=1`};
  globalThis.chrome = {storage: {local: {get: (_, callback) => callback({blocked: []})}}};
  try {
    await import('../extension/warning.js');
    const expected = dashboardScan(high);
    assert.equal(document.querySelector('#risk').textContent, `${expected.score} / 100`);
    assert.deepEqual(reasons('#reasons'), expected.factors.map(f => f.title));
    await import('../extension/popup.js');
    for (const url of [low, medium, high]) {
      document.querySelector('#scan-url').value = url;
      document.querySelector('#scanner').submit({preventDefault() {}});
      const result = dashboardScan(url);
      assert.equal(document.querySelector('#scan-summary').textContent, `${result.verdict} · ${result.score} / 100`);
      assert.deepEqual(reasons('#scan-reasons'), result.factors.map(f => f.title));
      assert.equal(document.querySelector('#scan-result').hidden, false);
    }
  } finally {
    delete globalThis.chrome;
    delete globalThis.document;
    delete globalThis.location;
  }
});

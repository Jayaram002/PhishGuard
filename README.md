# PhishGuard

PhishGuard is a student project prototype for client-side detection of suspicious web links. It includes a responsive React dashboard and an optional Chrome extension that warns before opening links with high heuristic risk scores.

## Stack

- React 19.3 and Vite 8.4 for the dashboard
- Plain CSS and Lucide icons
- Chrome Extension Manifest V3 for navigation protection
- Browser localStorage / chrome.storage.local for local scan history
- Explainable URL feature extraction with a lightweight logistic scoring layer

## Run the dashboard

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Use **URL scanner** or the quick scan on Overview. Example links you can try:

- `https://example.com` — should have a low score
- `http://demo-microsoft-login.invalid/verify` — should have a high score
- `https://microsoft-demo.invalid/verify` — should be flagged for suspicious patterns

## Load the Chrome extension

1. Open `chrome://extensions` in Chrome and enable **Developer mode**.
2. Choose **Load unpacked** and select this repository's `extension` folder.
3. Open the extension popup and use **Check a link**. It uses the same detector as the dashboard and shows the same score and reasons.
4. To demo the automatic warning, visit `http://demo-microsoft-login.invalid/verify`. The `.invalid` address is reserved for testing. Reload PhishGuard in `chrome://extensions` after updating the files.

Run `node --test` to check the shared detector and extension behavior with simulated Chrome APIs.

The extension requests access to HTTP and HTTPS pages so it can inspect navigation before a site loads. Its history is kept in Chrome local storage. Remove the extension to revoke that access.

## Scope and limitations

This is a working educational prototype, not a production anti-phishing product. The score is a transparent heuristic model over URL features; it has no trained corpus, reputation feed, DNS certificate checks, or page-content analysis. Benign URLs can be flagged and harmful pages can pass. HTTPS alone does not mean a site is trustworthy. Do not enter real credentials on unfamiliar pages.

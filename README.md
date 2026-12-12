# PhishGuard 1.3.1

A Chrome extension and private dashboard for checking phishing risk. The extension runs the trained URL classifier locally. The hosted dashboard adds DNS checks and streams Gemini replies through a private server.

[Open the hosted dashboard](https://phishguard-jayaram-26.futurebarracuda16.chatgpt.site) · [Privacy and limitations](PRIVACY.md)

## Install in Chrome

1. Download the repository ZIP and extract it.
2. Open `chrome://extensions`, enable Developer mode and disable any older copy.
3. Choose **Load unpacked** and select the **extension** directory containing manifest.json.
4. Click PhishGuard and choose **Open Dashboard**. The right-click menu also opens this tab.

Scan history, verdict filters, breakdowns, rescans and domain rules work in the extension. The extension dashboard and hosted dashboard have separate histories.

## Ask Gemini

Sign in to the private dashboard with an authorized account. Refresh its tab after installing the extension and keep it open in the same Chrome profile. Select **Ask AI** on a scan or warning. Only a submitted question sends chat context. If the connection breaks, text already received remains visible. Local guidance appears when no answer arrives.

## Run checks and build

Use Node.js 22 or later and Bash. No npm dependencies are required.

```sh
npm test
npm run build
npm run validate
```

The build copies the self-contained dashboard Worker to `dist/server/index.js`. For your own deployment, use a private, authenticated Worker host with Web Crypto and streaming support. Configure secret values outside Git. Set PG_SESSION_KEY to 32 cryptographically random bytes encoded in base64. GEMINI_API_KEY is optional when using a personal key through Connect Gemini. Access to a shared server key must be restricted to authorized users to prevent unwanted charges. Update the origin in extension/scan.js and both site match patterns in extension/manifest.json if hosting elsewhere.

## Source guide

- `extension/` contains the unpacked extension and trained URL model.
- `worker/index.js` contains the deployed web client, model, DNS lookup and Gemini proxy.
- `tests/` and `scripts/` cover scan scoring, chat transport, encrypted sessions, reply preservation and build validation.
- `training/` contains the optional Python training and Flask prediction code from the original project. It requires a separate dataset and generated phishing_model.pkl. Neither is needed to install or run this extension.

Based on [Itsjust-dan/Phishguard](https://github.com/Itsjust-dan/Phishguard), distributed under the [MIT license](LICENSE).

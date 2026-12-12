# PhishGuard privacy and limitations

The extension uses tabs for address checks and warning redirects, storage for preferences and up to 500 recent records, and context menus to open the dashboard. It removes URL fragments before processing. Query strings can remain in local history. Use Settings to clear history. Automatic scans run locally after page load and cannot prevent initial page contact. Exact domain overrides bypass scoring.

The separate hosted dashboard sends manual scans to the private Worker and hostnames to Google DNS. The URL classifier does not inspect page contents or perform a VirusTotal lookup. A low score cannot guarantee safety.

An extension content script runs only on the configured dashboard origin. Submitting chat sends the URL without its query or fragment, scan evidence, the question and recent chat turns through the signed-in dashboard to Google Gemini. Avoid sensitive paths and private data. The extension contains no API key.

When a browser key is used, the server encrypts it in a secure HttpOnly cookie lasting up to eight hours. Removing the browser key restores the deployment key if configured. Disconnect before leaving a shared computer. The hosting and API providers may process requests and operational logs under their policies.

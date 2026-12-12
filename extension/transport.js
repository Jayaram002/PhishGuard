import { SITE } from "./scan.js";

// Keep session cookies in the signed-in dashboard tab. Never copy credentials.
export async function streamChat(payload, signal, onText) {
  const [tab] = await chrome.tabs.query({url:SITE+"/*",discarded:false});
  const login = "Open the live dashboard, sign in and refresh it, then retry.";
  if (!tab) throw Error(login);
  signal.throwIfAborted();
  return new Promise((resolve,reject) => {
    const port = chrome.tabs.connect(tab.id,{name:"phishguard-chat",frameId:0});
    let finished = false;
    const cancel = () => finish("Chat timed out or closed.");
    function finish(message) {
      if (finished) return;
      finished = true;
      signal.removeEventListener("abort",cancel);
      port.disconnect();
      if (message) reject(Error(message));
      else resolve();
    }
    port.onMessage.addListener(event => {
      if (event.done) return finish();
      if (typeof event.text === "string") return onText(event.text);
      if (event.issue === "not_connected") return finish("Select Connect Gemini in the live dashboard, then retry here.");
      if (event.issue === "invalid_api_key") return finish("Reconnect Gemini in the live dashboard and verify your key.");
      if (event.quota) return finish("Gemini API quota exhausted. Check API billing and usage limits.");
      if (event.error === 503) return finish("Gemini is not configured or the provider is unavailable.");
      if (event.error === 429) return finish("API usage limit reached.");
      finish(login);
    });
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      finish(login);
    });
    signal.addEventListener("abort",cancel,{once:true});
    port.postMessage(payload);
  });
}

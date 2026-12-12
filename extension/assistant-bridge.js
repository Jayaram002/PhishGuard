// Only the extension can initiate a request. Never accept messages from page JavaScript.
chrome.runtime.onConnect.addListener(port => {
  if (port.name !== "phishguard-chat" || port.sender?.id !== chrome.runtime.id) return;
  const abort = new AbortController();
  port.onDisconnect.addListener(() => abort.abort());
  let used = false;
  port.onMessage.addListener(async payload => {
    if (used) return;
    used = true;
    try {
      const response = await fetch("/api/chat", {
        method: "POST", credentials: "same-origin", redirect: "error",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify(payload), signal: abort.signal
      });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/x-ndjson")) {
        const body = await response.json().catch(() => ({}));
        port.postMessage({error:response.status, issue:body.error, quota:body.error === "insufficient_quota"});
        return;
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "", received = false;
      while (true) {
        const {done,value} = await reader.read();
        buffer += done ? "\n" : value;
        const lines = buffer.split("\n");
        buffer = lines.pop();
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line);
          if (typeof event.text === "string" && event.text.trim()) received = true;
          port.postMessage(event);
          if (event.done || event.error) return;
        }
        if (done) break;
      }
      port.postMessage(received ? {done:true} : {error:502});
    } catch {
      if (!abort.signal.aborted) port.postMessage({error:502});
    }
  });
});

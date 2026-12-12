import { main, empty, details, send, read, button, el } from "./ui.js";
import { parse, restricted } from "./scan.js";
async function load(force = false) {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    const u = parse(tab.url);
    let r;
    if (tab.url.startsWith(chrome.runtime.getURL("warning.html"))) {
      r = (await read()).history.find(
        (x) => x.id === new URL(tab.url).searchParams.get("id"),
      );
    }
    if (!r && restricted(u))
      return main.replaceChildren(
        empty(
          "Browser-protected page",
          "Open a regular HTTP or HTTPS website to scan it. Browser settings and extension stores are restricted.",
        ),
      );
    main.replaceChildren(el("p", "pulse", "Checking the address…"));
    if (!r || force) r = await send("scan", { url: r?.url || u.href, force });
    const a = el("a", "", "♥ Support PhishGuard");
    a.href = "https://github.com/sponsors/Itsjust-dan";
    a.target = "_blank";
    a.rel = "noreferrer";
    main.replaceChildren(
      details(r, () => load(true)),
      a,
    );
  } catch (e) {
    main.replaceChildren(
      empty("Scan unavailable", e.message),
      button("Retry Scan", () => load(true)),
    );
  }
}
load();

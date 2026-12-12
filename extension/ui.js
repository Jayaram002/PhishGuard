import { defaults, states } from "./scan.js";
import { chat } from "./chat.js";
export const main = document.querySelector("main"),
  nav = document.querySelector("nav");
export const read = () =>
  chrome.storage.local.get({ history: [], settings: defaults });
export const pct = (n) =>
  Number.isFinite(n) ? (100 * n).toFixed(1) + "%" : "—";
export const date = (t) =>
  new Date(t).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
// Treat URLs, API messages and assistant responses as untrusted text.
export function el(tag, cls = "", ...children) {
  const n = document.createElement(tag);
  n.className = cls;
  n.append(...children);
  return n;
}
let timer;
export function notice(message) {
  const n = document.querySelector("#notice");
  (
    Array.from(document.querySelectorAll("dialog[open]")).at(-1) ||
    document.body
  ).append(n);
  n.textContent = message;
  n.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (n.hidden = true), 5000);
}
window.addEventListener("unhandledrejection", (e) => {
  e.preventDefault();
  notice(e.reason?.message || "Action failed. Please retry.");
});
export async function send(type, extra = {}) {
  const result = await chrome.runtime.sendMessage({ type, ...extra });
  if (result.error) throw Error(result.error);
  return result.data;
}
export function button(label, fn, cls = "") {
  const b = el("button", cls, label);
  b.onclick = async (e) => {
    e.stopPropagation();
    b.disabled = true;
    try {
      await fn();
    } catch (err) {
      notice(err.message);
    } finally {
      b.disabled = false;
    }
  };
  return b;
}
export function input(placeholder) {
  const i = el("input");
  i.placeholder = placeholder;
  i.ariaLabel = placeholder;
  return i;
}
const theme = button("☼", () => send("theme"));
theme.title = "Toggle light or dark mode";
function apply(s) {
  document.documentElement.dataset.theme = s.theme;
  theme.textContent = s.theme === "dark" ? "☼" : "☾";
}
read().then(({ settings }) => apply(settings));
chrome.storage.onChanged.addListener((c) => {
  if (c.settings) apply(c.settings.newValue);
});
nav.append(theme);
if (!document.body.matches(".dashboard"))
  nav.append(
    button(
      "Open Dashboard",
      () =>
        chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") }),
      "primary",
    ),
  );
export function badge(v) {
  return el("span", "badge " + v, states[v][0] + " " + v);
}
export function empty(title, msg) {
  return el(
    "section",
    "card empty",
    el("div", "symbol", "◎"),
    el("h2", "", title),
    el("p", "", msg),
  );
}
export function panel(title) {
  const d = el("dialog"),
    body = el("div", "inside");
  d.append(
    el(
      "div",
      "row",
      el("h2", "space", title),
      button("Close ×", () => d.close()),
    ),
    body,
  );
  document.body.append(d);
  d.onclose = () => {
    const n = d.querySelector("#notice");
    if (n) document.body.append(n);
    d.remove();
  };
  d.showModal();
  return { d, body };
}
export const ask = (r, label = "Ask AI") =>
  button(label, () => chat(r), "primary");
export function details(r, retry) {
  const box = el(
    "section",
    "card " + r.verdict,
    badge(r.verdict),
    el("h2", "mono", r.domain),
    el("code", "url", r.url),
  );
  if (r.mode === "policy")
    box.append(
      el("p", "alert", r.source + " decision. No server scan was performed."),
    );
  if (r.reason) {
    box.append(
      el(
        "p",
        "alert",
        r.reason +
          ". Local rules only. " +
          (r.previous
            ? "Last server result • " +
              date(r.previous.ts) +
              " · " +
              r.previous.verdict +
              " · " +
              pct(r.previous.risk)
            : "No cached result."),
      ),
    );
  }
  const pair = (k, v) =>
    box.append(el("div", "pair", el("span", "muted", k), el("code", "", v)));
  pair("Risk score", pct(r.risk));
  pair("ML probability", pct(r.ml));
  if (r.mlPage != null)
    pair("URL / page ML", pct(r.mlUrl) + " / " + pct(r.mlPage));
  pair("Source", r.source);
  const vt = r.vt;
  if (vt.vt_available) {
    pair(
      "VirusTotal",
      vt.vt_malicious +
        " / " +
        vt.vt_engines +
        " malicious · " +
        (vt.vt_suspicious || 0) +
        " suspicious",
    );
    if (/^[a-f0-9]{64}$/.test(vt.vt_id)) {
      const a = el("a", "", "View VirusTotal report ↗");
      a.target = "_blank";
      a.rel = "noreferrer";
      a.href = "https://www.virustotal.com/gui/url/" + vt.vt_id;
      box.append(a);
    } else
      box.append(
        button("View VirusTotal report ↗", async () => {
          const bytes = await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(r.url),
          );
          await chrome.tabs.create({
            url:
              "https://www.virustotal.com/gui/url/" +
              Array.from(new Uint8Array(bytes), (b) =>
                b.toString(16).padStart(2, "0"),
              ).join(""),
          });
        }),
      );
  } else if (["pending", "skipped", "not_configured"].includes(vt.vt_verdict))
    pair("VirusTotal", vt.vt_verdict.replace("_", " "));
  else
    box.append(
      el(
        "p",
        "alert",
        "VirusTotal lookup temporarily unavailable (API limit or timeout)",
      ),
    );
  box.append(el("h3", "", "Detection notes"));
  for (const flag of r.flags.length ? r.flags : ["No rule matches reported."])
    box.append(el("p", "note", flag));
  if (r.mode !== "local" && r.structure.length)
    box.append(
      el("p", "muted", "Local URL observations · " + r.structure.join(" · ")),
    );
  box.append(
    el(
      "div",
      "row",
      button(r.reason ? "Retry Scan" : "Re-scan", retry),
      ask(
        r,
        r.verdict === "suspicious"
          ? "Why is this suspicious?"
          : "Ask PhishGuard AI",
      ),
    ),
  );
  return box;
}

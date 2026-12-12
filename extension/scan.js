import {classify} from "./model.js";
export const SITE="https://phishguard-jayaram-26.futurebarracuda16.chatgpt.site";
export const defaults = { auto: true, theme: "dark", allow: [], block: [] };
export const states = {
  safe: ["✓", "#10B981"],
  suspicious: ["?", "#F59E0B"],
  phishing: ["!", "#EF4444"],
};
export function parse(raw) {
  if (
    typeof raw !== "string" ||
    raw.length > 4096 ||
    !/^https?:\/\/[^/\s]/i.test(raw) ||
    /[\s\\]/.test(raw)
  )
    return;
  try {
    let u = new URL(raw);
    u.hash = "";
    if (u.hostname.endsWith(".")) u.hostname = u.hostname.slice(0, -1);
    if (
      !u.hostname.startsWith("[") &&
      !u.hostname
        .split(".")
        .every((part) => /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(part))
    )
      return;
    if (!u.hostname.includes(".") && !u.hostname.startsWith("[")) return;
    if (
      u.username ||
      u.password ||
      u.href.length > 4096 ||
      u.hostname.split(".").some((p) => !p || p.length > 63)
    )
      return;
    return u;
  } catch {
    return;
  }
}
export function restricted(u) {
  return (
    !u ||
    u.hostname === "chromewebstore.google.com" ||
    (u.hostname === "chrome.google.com" && u.pathname.startsWith("/webstore"))
  );
}
export function signs(u) {
  const h = u.hostname;
  return [
    [u.protocol === "http:", "Unencrypted HTTP connection"],
    [/^\d+(\.\d+){3}$|^\[/.test(h), "IP address instead of a domain"],
    [
      /\.(zip|click|top|xyz)$/.test(h),
      "Higher-risk domain ending: " + h.split(".").pop(),
    ],
    [h.split(".").length > 4, "Many subdomains can obscure the site owner"],
    [
      h.includes("xn--"),
      "Internationalized name • check for lookalike letters",
    ],
    [/(paypa1|g00gle|micros0ft)/.test(h), "Possible brand misspelling"],
    [
      /\b(login|verify|secure|account)\b/.test(h),
      "Sign-in or verification wording in host",
    ],
  ]
    .filter(([yes]) => yes)
    .map(([, label]) => label);
}
export async function detect(u, settings, previous) {
  const base = {
    id: crypto.randomUUID(),
    ts: Date.now(),
    url: u.href,
    domain: u.hostname,
    ageDays: null,
    blocked: false,
    risk: null,
    ml: null,
    flags: [],
    structure: signs(u),
    vt: { vt_verdict: "skipped" },
    mode: "policy",
  };
  if (settings.block.includes(u.hostname))
    return {
      ...base,
      source: "Blocklist",
      verdict: "phishing",
      action: "BLOCK",
    };
  if (settings.allow.includes(u.hostname))
    return { ...base, source: "Allowlist", verdict: "safe", action: "ALLOW" };
  const reason = "Local model unavailable";
  try {
    const response = await classify(u, "Not checked");
    const d = await response.json();
    const verdict = {
      ALLOW: "safe",
      BLOCK: "phishing",
      ADVISORY_BADGE: "suspicious",
    }[d.action];
    if (
      !Object.hasOwn(states, verdict) ||
      !Number.isFinite(d.risk_score) ||
      d.risk_score < 0 ||
      d.risk_score > 1 ||
      !Array.isArray(d.heuristic_flags)
    )
      throw Error();
    const vt = d.virustotal || { vt_verdict: "unknown" };
    const source =
      d.mode === "whitelist"
        ? "Established domain"
        : ["ML Model", "Heuristic Rules", vt.vt_available && "VirusTotal"]
            .filter(Boolean)
            .join(" · ");
    return {
      ...base,
      source,
      verdict,
      action: d.action,
      risk: d.risk_score,
      confidence: d.confidence,
      mode: d.mode || "url_only",
      ml: d.ml_proba,
      mlUrl: d.ml_url,
      mlPage: d.ml_page,
      flags: d.heuristic_flags,
      ruleScore: d.heuristic_score,
      vt,
    };
  } catch {
    // No local rule can certify a site. Preserve known blocks when inference fails.
    const blocked = previous?.action === "BLOCK";
    return {
      ...base,
      mode: "local",
      source: "Heuristic Rules",
      reason,
      flags: base.structure,
      verdict: blocked ? "phishing" : "suspicious",
      action: blocked ? "BLOCK" : "ADVISORY_BADGE",
      previous: previous && {
        ts: previous.ts,
        verdict: previous.verdict,
        risk: previous.risk,
      },
    };
  }
}

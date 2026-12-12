import {
  main,
  nav,
  el,
  input,
  empty,
  details,
  send,
  read,
  button,
  panel,
  badge,
  ask,
  date,
  pct,
  notice,
} from "./ui.js";
import { parse, restricted } from "./scan.js";
let records = [],
  settings,
  status = "all",
  page = 0;
const cards = el("div", "cards"),
  rows = el("tbody"),
  filters = el("div", "row"),
  pager = el("div", "row");
const search = input("Search domain or URL"),
  target = input("https://example.org");
const table = el(
  "table",
  "",
  el(
    "thead",
    "",
    el(
      "tr",
      "",
      ...[
        "Timestamp",
        "Domain / URL",
        "Verdict",
        "Detection source",
        "Risk",
        "Actions",
      ].map((t) => el("th", "", t)),
    ),
  ),
  rows,
);
const check = button(
  "Scan URL",
  async () => {
    const u = parse(target.value.trim());
    if (restricted(u)) {
      feedback.replaceChildren(
        empty(
          "Check the address",
          "Use a public URL starting with https:// or http://. Browser stores are restricted.",
        ),
      );
      return;
    }
    feedback.replaceChildren();
    inspect(await rescan(u.href));
  },
  "primary",
);
const feedback = el("div");
async function rescan(url) {
  notice("Checking address…");
  try {
    return await send("scan", { url, force: true });
  } finally {
    document.querySelector("#notice").hidden = true;
  }
}
target.onkeydown = (e) => {
  if (e.key === "Enter") check.click();
};
nav.append(button("Settings", manage));
main.replaceChildren(
  el(
    "div",
    "row",
    el(
      "div",
      "space",
      el("small", "", "PROTECTION OVERVIEW"),
      el("h1", "", "Security dashboard"),
    ),
    target,
    check,
  ),
  feedback,
  cards,
  el(
    "section",
    "card log",
    el("div", "row", el("h2", "space", "Scan history"), search),
    filters,
    el("div", "scroll", table),
    pager,
  ),
);
function metrics() {
  const now = Date.now(),
    week = 604800000;
  cards.replaceChildren(
    ...[
      ["Total scans", "all", () => true],
      ["Threats blocked", "phishing", (r) => r.blocked],
      ["Suspicious", "suspicious", (r) => r.verdict === "suspicious"],
      ["Safe", "safe", (r) => r.verdict === "safe" && r.mode !== "policy"],
    ].map(([title, v, test]) => {
      const list = records.filter(test);
      const count = (i) =>
        list.filter(
          (r) => now - r.ts >= week * i && now - r.ts < week * (i + 1),
        ).length;
      const prev = count(1),
        delta = prev ? Math.round(((count(0) - prev) * 100) / prev) : null;
      return el(
        "div",
        "card metric " + v,
        el(
          "div",
          "row",
          el("span", "space", title),
          el(
            "b",
            "symbol",
            { all: "◎", phishing: "!", suspicious: "?", safe: "✓" }[v],
          ),
        ),
        el("strong", "mono", String(list.length)),
        el(
          "small",
          "muted",
          (delta === null ? "—" : (delta > 0 ? "+" : "") + delta + "%") +
            " · 7d vs prior 7d",
        ),
      );
    }),
  );
}
function inspect(r) {
  const { body } = panel("Scan breakdown");
  function show(x) {
    body.replaceChildren(
      el("p", "muted", date(x.ts)),
      details(x, async () => show(await rescan(x.url))),
      rules(x.domain),
    );
  }
  show(r);
}
function rules(domain) {
  return el(
    "div",
    "row",
    ...["allow", "block"].map((type) =>
      button(type === "allow" ? "Allowlist" : "Blocklist", async () => {
        if (confirm("Move " + domain + " to your " + type + "list?")) {
          await send(type, { domain });
          notice("Domain settings updated");
        }
      }),
    ),
  );
}
function render() {
  filters.replaceChildren(
    ...["all", "phishing", "suspicious", "safe"].map((v) =>
      button(
        v,
        () => {
          status = v;
          page = 0;
          render();
        },
        status === v ? "selected" : "pill",
      ),
    ),
  );
  const list = records.filter(
    (r) =>
      (status === "all" || r.verdict === status) &&
      r.url.toLowerCase().includes(search.value.trim().toLowerCase()),
  );
  page = Math.min(page, Math.max(0, Math.ceil(list.length / 20) - 1));
  rows.replaceChildren();
  pager.replaceChildren();
  table.hidden = !list.length;
  if (!list.length)
    return pager.append(
      empty(
        records.length ? "No matching scans" : "No scans yet",
        records.length
          ? "Try another address or filter."
          : "Visit a site or scan an address above to begin.",
      ),
    );
  for (const r of list.slice(20 * page, 20 * page + 20)) {
    const url = el("code", "truncate", r.url);
    url.title = r.url;
    const actions = el(
      "div",
      "row",
      button("Re-scan", async () => inspect(await rescan(r.url))),
      button("View breakdown", () => inspect(r)),
      ask(r),
      button("Lists", () => {
        const { body } = panel("Domain rules");
        body.append(el("h3", "mono", r.domain), rules(r.domain));
      }),
    );
    const tr = el(
      "tr",
      "",
      ...[
        date(r.ts),
        el(
          "div",
          "row",
          el("div", "", el("strong", "truncate", r.domain), url),
          button("Copy", async () => {
            await navigator.clipboard.writeText(r.url);
            notice("URL copied");
          }),
        ),
        badge(r.verdict),
        r.reason ? "Local only · " + r.source : r.source,
        el("code", "", pct(r.risk)),
        actions,
      ].map((x) => el("td", "", x)),
    );
    tr.onclick = () => inspect(r);
    rows.append(tr);
  }
  pager.append(
    el("span", "space muted", list.length + " records · Page " + (page + 1)),
  );
  if (page)
    pager.append(
      button("Previous", () => {
        page--;
        render();
      }),
    );
  if ((page + 1) * 20 < list.length)
    pager.append(
      button("Next", () => {
        page++;
        render();
      }),
    );
}
search.oninput = () => {
  page = 0;
  render();
};
function manage() {
  const { body, d } = panel("Protection settings");
  async function draw() {
    const s = (await read()).settings;
    const domain = input("example.org");
    async function update(type, h) {
      await send(type, { domain: h });
      await draw();
    }
    body.replaceChildren(
      button("Automatic scanning · " + (s.auto ? "On" : "Off"), () =>
        update("auto"),
      ),
      el(
        "p",
        "muted",
        "Exact domains only. Allowlisted sites bypass detection. Manual blocks remain active when auto-scan is off.",
      ),
      domain,
      el(
        "div",
        "row",
        button("Trust domain", () => update("allow", domain.value.trim())),
        button("Block domain", () => update("block", domain.value.trim())),
      ),
    );
    for (const key of ["allow", "block"]) {
      body.append(el("h3", "", key + "list (" + s[key].length + ")"));
      for (const h of s[key])
        body.append(
          el(
            "div",
            "pair",
            el("code", "", h),
            button("Remove", () => update("remove", h)),
          ),
        );
    }
    body.append(
      button(
        "Clear scan history",
        async () => {
          if (
            confirm("Permanently clear all local scans and cached results?")
          ) {
            await send("clear");
            d.close();
          }
        },
        "danger",
      ),
    );
  }
  return draw();
}
async function refresh() {
  try {
    ({ history: records, settings } = await read());
    metrics();
    render();
  } catch (e) {
    feedback.replaceChildren(
      empty("History unavailable", e.message),
      button("Retry", refresh),
    );
  }
}
chrome.storage.onChanged.addListener((c, area) => {
  if (area === "local") refresh();
});
refresh();

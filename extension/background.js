import { defaults, parse, restricted, detect, states } from "./scan.js";
const db = chrome.storage.local;
const read = () => db.get({ history: [], settings: defaults });
// Serialize read/modify/write operations, without holding a lock during inference.
let queue = Promise.resolve(),
  generation = 0;
function write(fn) {
  const result = queue.then(read).then(fn);
  queue = result.catch(console.error);
  return result;
}
const pending = new Map();
async function scan(raw, force = false) {
  const u = parse(raw);
  if (restricted(u))
    throw Error("Enter a public HTTP or HTTPS address without credentials.");
  const { settings, history } = await read();
  const key = JSON.stringify([
    generation,
    u.href,
    settings.allow,
    settings.block,
  ]);
  if (pending.has(key)) return pending.get(key);
  const last = history.find((r) => r.url === u.href);
  const policy =
    settings.allow.includes(u.hostname) || settings.block.includes(u.hostname);
  if (
    !force &&
    last &&
    Date.now() - last.ts < 600000 &&
    last.mode !== "local" &&
    !policy &&
    last.mode !== "policy"
  )
    return last;
  const epoch = generation;
  const task = detect(
    u,
    settings,
    history.find(
      (r) => r.url === u.href && !["local", "policy"].includes(r.mode),
    ),
  )
    .then(async (r) => {
      await write(async ({ history }) => {
        if (epoch !== generation)
          throw Error("Settings or history changed. Please retry.");
        await db.set({ history: [r, ...history].slice(0, 500) });
      });
      return r;
    })
    .finally(() => pending.delete(key));
  pending.set(key, task);
  return task;
}
const warning = chrome.runtime.getURL("warning.html");
async function navigate(id, raw) {
  const u = parse(raw);
  const badge = (text) => chrome.action.setBadgeText({ tabId: id, text });
  if (restricted(u)) return badge(raw?.startsWith(warning) ? "!" : "");
  const { settings } = await read();
  if (!settings.auto && !settings.block.includes(u.hostname)) return badge("");
  const once = "once" + id;
  const pass = (await chrome.storage.session.get(once))[once];
  if (pass) await chrome.storage.session.remove(once);
  if (
    pass?.url === u.href &&
    pass.until > Date.now() &&
    !settings.block.includes(u.hostname)
  )
    return badge("!");
  await badge("…");
  const r = await scan(u.href);
  if (parse((await chrome.tabs.get(id)).url)?.href !== u.href) return;
  const [text, color] = states[r.verdict];
  await chrome.action.setBadgeBackgroundColor({ tabId: id, color });
  await badge(text);
  if (r.action === "BLOCK") {
    await chrome.tabs.update(id, { url: warning + "?id=" + r.id });
    await write(({ history }) =>
      db.set({
        history: history.map((x) =>
          x.id === r.id ? { ...x, blocked: true } : x,
        ),
      }),
    );
  }
}
chrome.tabs.onUpdated.addListener((id, change, tab) => {
  if (change.status === "complete")
    navigate(id, tab.url).catch(() =>
      chrome.action.setBadgeText({ tabId: id, text: "?" }).catch(() => {}),
    );
});
chrome.runtime.onInstalled.addListener(() =>
  chrome.contextMenus.removeAll(() =>
    chrome.contextMenus.create({
      id: "dashboard",
      title: "Open PhishGuard Dashboard",
      contexts: ["all"],
    }),
  ),
);
chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId === "dashboard")
    chrome.tabs
      .create({ url: chrome.runtime.getURL("dashboard.html") })
      .catch(console.error);
});
async function handle(m, sender) {
  if (m.type === "scan") return scan(m.url, m.force);
  if (
    m.type === "proceed" &&
    sender.tab &&
    sender.url === warning + "?id=" + m.id
  ) {
    const { history, settings } = await read();
    const r = history.find((x) => x.id === m.id);
    if (!r || settings.block.includes(r.domain))
      throw Error("Remove this domain from your blocklist first.");
    await chrome.storage.session.set({
      ["once" + sender.tab.id]: { url: r.url, until: Date.now() + 60000 },
    });
    return r.url;
  }
  return write(async ({ settings }) => {
    if (m.type === "clear") {
      generation++;
      return db.set({ history: [] });
    }
    if (m.type === "theme")
      settings.theme = settings.theme === "dark" ? "light" : "dark";
    else if (m.type === "auto") settings.auto = !settings.auto;
    else if (["allow", "block", "remove"].includes(m.type)) {
      const u = parse("https://" + m.domain);
      if (
        !u ||
        u.host !== u.hostname ||
        u.hostname !== m.domain.toLowerCase() ||
        restricted(u)
      )
        throw Error("Enter only a domain, such as example.org.");
      for (const list of ["allow", "block"])
        settings[list] = settings[list].filter((h) => h !== u.hostname);
      if (m.type !== "remove") settings[m.type].push(u.hostname);
      generation++;
    } else throw Error("Unknown request");
    await db.set({ settings });
  });
}
chrome.runtime.onMessage.addListener((m, s, reply) => {
  handle(m, s).then(
    (data) => reply({ data }),
    (e) => reply({ error: e.message }),
  );
  return true;
});

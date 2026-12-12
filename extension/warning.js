import { main, empty, details, send, read, button, el } from "./ui.js";
const id = new URL(location.href).searchParams.get("id");
async function load() {
  const { history, settings } = await read();
  const r = history.find((x) => x.id === id);
  if (!r)
    return main.replaceChildren(
      empty(
        "Warning record expired",
        "Close this tab. The scan may have been cleared.",
      ),
    );
  const actions = el(
    "div",
    "row",
    button(
      "Close tab",
      async () => chrome.tabs.remove((await chrome.tabs.getCurrent()).id),
      "primary",
    ),
  );
  if (!settings.block.includes(r.domain))
    actions.append(
      button("Proceed once anyway", async () =>
        location.replace(await send("proceed", { id })),
      ),
    );
  function show(record) {
    main.replaceChildren(
      el(
        "h1",
        "",
        r.mode === "policy"
          ? "Blocked by your rules"
          : "Potential phishing blocked",
      ),
      el(
        "p",
        "",
        "Avoid entering passwords or downloading files. The original page may already have loaded.",
      ),
      actions,
      details(record, async () =>
        show(await send("scan", { url: r.url, force: true })),
      ),
    );
  }
  show(r);
}
load().catch((e) =>
  main.replaceChildren(empty("Unable to read scan", e.message)),
);

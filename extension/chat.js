import { SITE } from "./scan.js";
import { streamChat } from "./transport.js";
import { el, panel, button, input, pct } from "./ui.js";
function advice(r, q) {
  if (/password|credentials|entered|download|clicked/i.test(q))
    return "Close the tab. If you shared a password, change it on the official site from a trusted device, including anywhere you reused it. Enable MFA. Contact your bank directly if you shared payment details. Do not open downloads. Update security software and run a full scan.";
  const notes = [...new Set([...r.flags, ...r.structure])];
  return (
    r.domain +
    " • " +
    r.verdict +
    " · ML probability " +
    pct(r.ml) +
    ". " +
    (notes.length
      ? notes.join(". ") + ". "
      : "No specific warning signs reported. ") +
    "A scan cannot guarantee safety. Avoid revisiting a flagged page, even just to view it. Use the organization's official app or a trusted bookmark."
  );
}
export function chat(r) {
  const { body, d } = panel("Ask PhishGuard AI");
  const log = el("div", "messages"),
    field = input("Ask about this site…"),
    turns = [];
  log.ariaLive = "polite";
  field.maxLength = 1200;
  const prompts = el("div", "prompts");
  const context = {
    ...r,
    url: r.url.split("?")[0],
    hostnameParts: r.domain.split("."),
  };
  delete context.id;
  let busy = false,
    controller;
  d.addEventListener("close", () => controller?.abort());
  async function submit(value) {
    const question = value.trim();
    if (!question || busy) return;
    busy = true;
    field.value = "";
    field.disabled = true;
    const answer = el("p", "pulse", "Reviewing this scan…");
    log.append(el("p", "mine", question), answer);
    answer.scrollIntoView({ block: "nearest" });
    controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    let output = "";
    try {
      await streamChat({
        context,
        messages: [...turns.slice(-4), {role:"user", content:question}]
      }, controller.signal, text => {
        output += text;
        answer.className = "note";
        answer.textContent = output;
        answer.scrollIntoView({block:"nearest"});
      });
      if (!output.trim()) throw Error();
      turns.push(
        { role: "user", content: question },
        { role: "assistant", content: output.slice(0, 2000) },
      );
    } catch (error) {
        // Never overwrite provider text when the connection fails after delivery.
        if (output.trim()) {
          answer.className = "note";
          answer.textContent = output;
          log.append(el("p", "muted", "Connection interrupted. This answer may be incomplete."),
                     button("Retry answer", () => submit(question)));
          return;
        }
        answer.className = "alert";
      answer.textContent =
        error.message + "\nLocal guidance\n" + advice(r, question);
      log.append(button("Open live dashboard", () => chrome.tabs.create({url:SITE})), button("Retry answer", () => submit(question)));
    } finally {
      clearTimeout(timer);
      busy = false;
      field.disabled = false;
      field.focus();
    }
  }
  for (const q of [
    "Break down the red flags",
    "Is it safe to just view this page?",
    "What if I already clicked a link?",
  ])
    prompts.append(button(q, () => submit(q)));
  field.onkeydown = (e) => {
    if (e.key === "Enter") submit(field.value);
  };
  body.append(
    el("code", "url", context.url),
    el(
      "p",
      "muted",
      "Select Connect Gemini on your signed-in dashboard and keep that tab open. Sending a question shares this address without query or fragment, scan details and recent chat with Google Gemini via PhishGuard. Never include passwords or private details.",
    ),
    prompts,
    log,
    el(
      "div",
      "composer row",
      field,
      button("Send", () => submit(field.value), "primary"),
    ),
  );
  field.focus();
}

import assert from "node:assert/strict";
import { detect, defaults, parse, restricted } from "../extension/scan.js";
for (const input of [
  "about:blank",
  "edge://settings",
  "chrome://extensions",
  "https://chromewebstore.google.com/detail/a",
  "https://user:pass@example.org",
  "not a url",
])
  assert(restricted(parse(input)));
const u = parse("http://verify.a.b.example.xyz/#secret");
assert(!u.hash);
global.fetch = async () => {
  throw Error();
};
const local = await detect(u, defaults);
assert.equal(local.verdict, "suspicious");
assert.equal(local.structure.length, 4);
assert.equal(
  (await detect(u, { ...defaults, block: [u.hostname] })).action,
  "BLOCK",
);
assert.equal(
  (await detect(u, { ...defaults, allow: [u.hostname] })).action,
  "ALLOW",
);
const safe = await detect(parse("https://example.org"), defaults);
assert.equal(safe.verdict, "safe");
assert.ok(Math.abs(safe.ml - 0.2646514125)<0.00001);
const flagged = await detect(parse("https://secure-login-verify-account.xyz/?email="),defaults);
assert.equal(flagged.action,"BLOCK");
assert.equal((flagged.ml*100).toFixed(1),"73.1");
console.log("Local model and policy checks passed");

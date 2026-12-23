const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("cloudflare/groq-host-worker/worker.js", "utf8");
const start = source.indexOf("const RATE_LIMIT_WINDOW_MS");
const end = source.indexOf("function corsHeaders", start);
assert.ok(start >= 0 && end > start, "lightweight rate limiter must exist");
assert.match(source,/Misi tetap: menarik penonton baru[\s\S]*membuat penonton ingin kembali/,"Qwen system prompt must retain the DudiFamily mission");
assert.match(source,/const strategy = payload\?\.strategy[\s\S]*const goal = String\(strategy\.goal/,"Worker must parse bounded strategy fields");
assert.match(source,/const nextStep = String\(strategy\.cta[\s\S]*Gunakan goal dan CTA yang diberikan sebagai arah utama/,"Qwen must be instructed to follow the Brain goal and CTA");
assert.match(source,/JSON\.stringify\(\{event,viewer,comment,goal,nextStep\}\)/,"Worker must pass the Brain strategy into the Qwen user context");

const sandbox = new Map();
vm.createContext(sandbox);
new vm.Script(source.slice(start, end) + "\nthis.allowRequest = allowRequest;").runInContext(sandbox);

assert.equal(sandbox.allowRequest("192.0.2.1", 1000), true);
for (let i = 1; i < 30; i++) assert.equal(sandbox.allowRequest("192.0.2.1", 1000 + i), true);
assert.equal(sandbox.allowRequest("192.0.2.1", 1031), false,
  "the 31st request in one minute should be gently throttled");
assert.equal(sandbox.allowRequest("192.0.2.2", 1031), true,
  "one client must not throttle another client");
assert.equal(sandbox.allowRequest("192.0.2.1", 61000), true,
  "the client should recover after the one-minute window");
assert.equal(sandbox.allowRequest("", 61001), true,
  "missing client IP should fail open to preserve availability");
console.log("Groq Worker lightweight rate-limit tests: OK");

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("cloudflare/groq-host-worker/worker.js", "utf8");
const start = source.indexOf("const RATE_LIMIT_WINDOW_MS");
const end = source.indexOf("function corsHeaders", start);
assert.ok(start >= 0 && end > start, "lightweight rate limiter must exist");
assert.match(source, /HOST_RATE_LIMITER\\.limit\\(\\{key: clientIp \\|\\| "unknown"\\}\\)/,
  "deployed Worker should prefer the native Cloudflare rate-limit binding");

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

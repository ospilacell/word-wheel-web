const fs = require("node:fs");
const vm = require("node:vm");
const {spawnSync} = require("node:child_process");

const html = fs.readFileSync("index.html", "utf8");
const smartBrain = fs.readFileSync("smart-host-brain.js", "utf8");
new vm.Script(smartBrain, {filename:"smart-host-brain.js"});

const inlineScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1])
  .filter(source => source.trim());

if (!inlineScripts.length) throw new Error("Inline game script not found");
new vm.Script(inlineScripts.at(-1), {filename:"index.inline.js"});

const bridgeCheck = spawnSync(process.execPath, ["--check", "bridge/server.js"], {encoding:"utf8"});
if (bridgeCheck.status !== 0) {
  throw new Error(bridgeCheck.stderr || bridgeCheck.stdout || "Bridge syntax check failed");
}

const brainTests = spawnSync(process.execPath, ["scripts/test-smart-host-brain.cjs"], {encoding:"utf8"});
if (brainTests.status !== 0) {
  throw new Error(brainTests.stderr || brainTests.stdout || "Smart Host Brain tests failed");
}
console.log(brainTests.stdout.trim());
console.log("LIVE game handler, Smart Host Brain, and bridge JavaScript syntax: OK");

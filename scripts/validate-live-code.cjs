const fs = require("node:fs");
const vm = require("node:vm");
const {spawnSync} = require("node:child_process");

const html = fs.readFileSync("index.html", "utf8");
const inlineScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1])
  .filter(source => source.trim());

if (!inlineScripts.length) throw new Error("Inline game script not found");
new vm.Script(inlineScripts.at(-1), {filename:"index.inline.js"});

const bridgeCheck = spawnSync(process.execPath, ["--check", "bridge/server.js"], {encoding:"utf8"});
if (bridgeCheck.status !== 0) {
  throw new Error(bridgeCheck.stderr || bridgeCheck.stdout || "Bridge syntax check failed");
}

console.log("LIVE game handler and bridge JavaScript syntax: OK");

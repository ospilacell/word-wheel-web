const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("index.html", "utf8");
const inlineScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1])
  .filter(source => source.trim());

if (!inlineScripts.length) throw new Error("Inline game script not found");
new vm.Script(inlineScripts.at(-1), {filename:"index.inline.js"});
new vm.Script(fs.readFileSync("bridge/server.js", "utf8"), {filename:"bridge/server.js"});

console.log("LIVE game handler and bridge JavaScript syntax: OK");

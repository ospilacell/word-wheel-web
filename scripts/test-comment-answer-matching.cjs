const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("index.html", "utf8");
const start = html.indexOf("function wwNormalizeAnswerToken(");
const end = html.indexOf("function receiveLiveComment", start);
assert.ok(start >= 0 && end > start, "comment answer matcher must exist");

const sandbox = {
  current: () => ({ words: [{w:"RUMAH"}, {w:"KELUARGA"}, {w:"KATA"}, {w:"APEL"}] }),
  found: new Set([0])
};
vm.createContext(sandbox);
new vm.Script(html.slice(start, end) + String.fromCharCode(10) + "this.matchAnswer = wwCommentAnswerWord;").runInContext(sandbox);

assert.equal(sandbox.matchAnswer("RUMAH KELUARGA"), "KELUARGA",
  "a solved word earlier in a comment must not hide a later unsolved answer");
assert.equal(sandbox.matchAnswer("RUMAH"), "",
  "solved answers must not be awarded again by the fast path");
assert.equal(sandbox.matchAnswer("RUMAH", true), "RUMAH",
  "the repeat-answer path must still recognize an already-solved answer");
assert.equal(sandbox.matchAnswer("K A T A"), "KATA",
  "spaced single-letter answers must remain supported");
assert.equal(sandbox.matchAnswer("halo semuanya"), "",
  "ordinary comments must not match a bank answer");
assert.equal(sandbox.matchAnswer("apel!!! 🍎"), "APEL",
  "punctuation and emoji around an exact answer must be ignored");
assert.equal(sandbox.matchAnswer("rumah kelUARGA!"), "KELUARGA",
  "matching must be case-insensitive and skip previously solved answers");
assert.match(html, /wwApplySolvedAnswer\\(idx,word,'comment',msg,who\\)/,
  "TikTok comments must use the shared answer-completion path");
assert.match(html, /wwApplySolvedAnswer\\(idx,word,'manual'\\)/,
  "manual wheel answers must use the same answer-completion path");
console.log("Comment answer matcher tests: OK");

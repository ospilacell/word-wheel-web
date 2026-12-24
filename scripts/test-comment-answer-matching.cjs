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
assert.match(html, /wwApplySolvedAnswer\(idx,word,'comment',msg,who\)/,
  "TikTok comments must use the shared answer-completion path");
assert.match(html, /wwApplySolvedAnswer\(idx,word,'manual'\)/,
  "manual wheel answers must use the same answer-completion path");

const applyStart = html.indexOf("function wwApplySolvedAnswer(");
const applyEnd = html.indexOf("function receiveLiveComment", applyStart);
assert.ok(applyStart >= 0 && applyEnd > applyStart, "shared answer completion function must exist");
const applySandbox = {
  current: () => ({words:[{w:"RUMAH"},{w:"KELUARGA"}]}),
  found:new Set(),
  xp:0, coins:0,
  awardCount:0, boardDraws:0, statUpdates:0,
  awardEventPoints:() => {applySandbox.awardCount++;},
  $:() => ({textContent:"",style:{}}),
  drawBoard:() => {applySandbox.boardDraws++;},
  updateLiveStats:() => {applySandbox.statUpdates++;}
};
vm.createContext(applySandbox);
new vm.Script("let xp=0,coins=0; " + html.slice(applyStart,applyEnd) +
  String.fromCharCode(10) +
  "this.applySolved=wwApplySolvedAnswer; this.found=found;").runInContext(applySandbox);
assert.equal(applySandbox.applySolved(0,"RUMAH","comment",{},"D-Fan"), true,
  "the first correct comment must be accepted");
assert.equal(applySandbox.applySolved(0,"RUMAH","comment",{},"Penonton lain"), false,
  "a later duplicate comment must not overwrite the first accepted answer");
assert.equal(applySandbox.found.size, 1, "the solved answer must be locked exactly once");
assert.equal(applySandbox.awardCount, 1, "comment points must only be awarded once");
assert.equal(applySandbox.boardDraws, 1, "the board must redraw once for the accepted answer");
assert.match(html, /if\(idx>=0&&wwApplySolvedAnswer\(idx,word,'comment',msg,who\)\)/,
  "only a newly accepted correct comment may trigger the correct-answer branch");
assert.doesNotMatch(html, /wwFunny\('wrong'\)[^\n]*source==='comment'/,
  "comment answer matching must not play the wrong-answer effect for a valid accepted answer");

console.log("Comment answer matcher and duplicate-lock tests: OK");

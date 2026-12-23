const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const source=fs.readFileSync("smart-host-brain.js","utf8");
const context={window:{}};
vm.runInNewContext(source,context);
const brain=context.window.WWSmartHostBrain;
assert.ok(brain,"Smart Host Brain exports its API");
brain.reset();
assert.equal(brain.decide("comment",10000).speak,true);
brain.commit("comment",10000);
assert.equal(brain.decide("comment",11000).speak,false,"comment cooldown suppresses bursts");
assert.equal(brain.decide("gift",11000).speak,false,"global HOST LIVE cooldown remains in force");
assert.equal(brain.decide("gift",14500).speak,true,"gift becomes eligible after global cooldown");
assert.ok(brain.rank("gift")>brain.rank("comment"));
brain.commit("gift",14500);
assert.equal(brain.decide("follow",15000).speak,false,"all HOST LIVE events respect the 4.5 second global cooldown");
assert.equal(brain.decide("follow",19000).speak,true,"another event is eligible after the global cooldown");
assert.ok(brain.queuePriority({profile:"host",eventKind:"gift",priority:brain.rank("gift")})>
 brain.queuePriority({profile:"host",eventKind:"comment",priority:brain.rank("comment")}));
assert.ok(brain.queuePriority({profile:"test"})>
 brain.queuePriority({profile:"host",eventKind:"gift",priority:brain.rank("gift")}));
console.log("Smart Host Brain arbitration tests: OK");

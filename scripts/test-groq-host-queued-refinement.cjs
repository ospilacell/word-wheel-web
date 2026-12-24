const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('index.html', 'utf8');
const worker = fs.readFileSync('cloudflare/groq-host-worker/worker.js', 'utf8');
const applyStart = html.indexOf('function wwApplyHostAIReply(');
const applyEnd = html.indexOf('\nfunction wwFunny(', applyStart);
assert.ok(applyStart >= 0 && applyEnd > applyStart, 'HOST AI reply application function must exist');
const applySource = html.slice(applyStart, applyEnd);

const queue = [{jobId:'host-1',profile:'host',text:'Ucapan lokal',awaitingAI:true}];
let playCalls = 0;
const context = {wwSpeechQueue:queue,wwPlayNextSpeech(){playCalls++;}};
vm.createContext(context);
new vm.Script(applySource + '\nthis.applyReply=wwApplyHostAIReply;').runInContext(context);

assert.equal(context.applyReply('host-1','Ucapan Qwen sesuai misi'),true,
  'Qwen must be able to refine a HOST utterance while it is still queued');
assert.equal(queue[0].text,'Ucapan Qwen sesuai misi');
assert.equal(queue[0].awaitingAI,false);
assert.equal(playCalls,1,'successful refinement should resume queue playback');

const alreadyPlaying=queue.shift();
assert.equal(context.applyReply('host-1','Terlambat'),false,
  'late Qwen response must not create a second utterance after local playback starts');
assert.equal(alreadyPlaying.text,'Ucapan Qwen sesuai misi',
  'late response must not interrupt or overwrite an utterance already removed for playback');

assert.match(html,/wwHostAIRequest\(kind,who,comment,strategy\)/,
  'HOST must send Brain strategy to Groq in parallel with local-first queueing');
assert.match(html,/const strategy=brain\?brain\.plan\(kind,\{viewer:name,comment,returning\}\):null/,
  'HOST strategy must come from Smart Host Brain');
assert.match(worker,/JSON\.stringify\(\{event,viewer,comment,goal,nextStep\}\)/,
  'Worker must forward Brain goal and CTA into Qwen context');
assert.match(worker,/Gunakan goal dan CTA yang diberikan sebagai arah utama/,
  'Qwen system prompt must prioritize Brain strategy');
console.log('Groq HOST queued refinement, Brain context, and no-double-speech tests: PASS');

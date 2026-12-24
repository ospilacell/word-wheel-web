const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const brain = fs.readFileSync(path.join(root, 'smart-host-brain.js'), 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
assert.ok(scripts.length, 'index.html must contain an inline script');
for (const [i, match] of scripts.entries()) {
  new vm.Script(match[1], { filename: 'index.html:inline-script-' + i });
}

const start = html.indexOf('const wwHumanSfxFiles=');
const end = html.indexOf('\nfunction wwSound(kind)', start);
assert.ok(start >= 0 && end > start, 'human SFX map and shared queue must exist');
const queueSource = html.slice(start, end);
const refs = [...queueSource.matchAll(/['"](\.\/assets\/audio\/human\/[^'"]+\.mp3)['"]/g)].map(m => m[1]);
assert.equal(refs.length, 4, 'expected four user-provided human MP3 references');
assert.match(queueSource, /correct:\s*\['\.\/assets\/audio\/human\/sound_effect_benar\.mp3'\]/, 'correct answers must use the supplied correct MP3');
assert.match(queueSource, /wrong:\s*\['\.\/assets\/audio\/human\/sound_effect_salah\.mp3'\]/, 'wrong answers must use the supplied wrong MP3');
assert.match(queueSource, /levelComplete:\s*\['\.\/assets\/audio\/human\/transisi_level\.mp3','\.\/assets\/audio\/human\/efek_suara_kemenangan\.mp3'\]/, 'level completion must play transition then victory in order');
for (const ref of refs) {
  const file = path.join(root, ref.replace(/^\.\//, ''));
  assert.ok(fs.existsSync(file), 'missing referenced audio file: ' + ref);
  const bytes = fs.readFileSync(file);
  assert.ok(bytes.length > 1024, 'audio file unexpectedly small: ' + ref);
  assert.equal(bytes.subarray(0, 3).toString('ascii'), 'ID3', 'expected MP3 ID3 header: ' + ref);
}

assert.match(html, /kind==='correct'\|\|kind==='wrong'/, 'correct and wrong answers must use the short bell cue');
assert.match(html, /f:1318\.5,t:0.*f:1760,t:\.105/s, 'correct answer must use a short double notification chime');
assert.match(html, /f:659\.3,t:0/, 'wrong answer must use a distinct lower notification chime');
assert.match(html, /duration=kind==='correct'\?\.34:\.30/, 'answer chime must remain short');
assert.match(brain, /Math\.max\(4500,cooldowns\[kind\]\?\?5000\)/, 'HOST LIVE must retain a minimum 4.5 second global cooldown');
assert.match(html, /now-wwSpeechLast<1800/, 'funny voice cooldown must remain 1.8 seconds');
assert.match(html, /},25000\)/, 'TTS watchdog must remain 25 seconds');
assert.match(brain, /job\.profile==='test'\)return 1000/, 'voice test must remain the highest speech priority');
assert.match(brain, /job\.profile==='host'\)return 100\+/, 'HOST LIVE must remain above hype and game speech');
assert.match(brain, /job\.profile==='hype'\)return 50/, 'game hype must remain above ordinary game speech');
assert.match(html, /window\.WWSmartHostBrain\.queuePriority/, 'shared speech queue must use Smart Host Brain priority decisions');
assert.match(html, /\['correct','wrong','levelComplete','categoryChange','gift','bonus'\]\.includes\(kind\)/, 'offline gift and bonus cues must be admitted by the shared audio queue');
assert.match(html, /wwSound\('gift'\);if\(total>=1000\)wwSound\('bonus'\)/, 'offline gift simulation must request gift and high-value bonus cues');
assert.match(html, /function wwUnlockAudio\(\)[\s\S]*?wwAudio\.resume\(\)/, 'audio context must be resumed from a user gesture');
assert.match(html, /wwUnlockAudio\(\);wwSound\('gift'\)/, 'offline gift simulation must unlock Web Audio before queueing cues');
assert.match(html, /wwVisual\('gift',detail,total,simulatedEvent\);wwHostSpeak\('gift',sample\.who\)/, 'offline gift simulation must invoke HOST LIVE TTS');
const giftSamplesStart = html.indexOf('const samples=[', html.indexOf('wwLocalGiftSimCount'));
const giftSamplesEnd = html.indexOf('];', giftSamplesStart);
assert.ok(giftSamplesStart >= 0 && giftSamplesEnd > giftSamplesStart, 'offline gift sample names must be present');
const giftSamplesSource = html.slice(giftSamplesStart, giftSamplesEnd);
assert.doesNotMatch(giftSamplesSource, /who:\s*'[^']*DEMO/i, 'offline gift HOST display names must not contain the word DEMO');
assert.match(giftSamplesSource, /who:'PENONTON'/, 'first offline gift should use a clean viewer name');
assert.match(giftSamplesSource, /who:'BOS BESAR'/, 'high-value offline gift should use a clean viewer name');
assert.match(html, /const hostJobId='host-'\+\(\+\+wwHostSpeechJobSequence\)/, 'each HOST utterance must have a stable pending-queue identity');
assert.match(html, /wwQueueSpeech\(phrase,'host',kind,hostJobId,false\)/, 'HOST local fallback must be playable immediately without awaiting Groq');
assert.doesNotMatch(html, /if\(wwSpeechQueue\[0\]\.awaitingAI\)return/, 'local HOST speech must never wait for Groq at the queue head');
assert.match(html, /setTimeout\(\(\)=>controller\.abort\(\),10000\)/, 'Groq network request must have a bounded timeout without blocking local TTS');
assert.match(html, /if\(queued\)\{[\s\S]*wwHostAIRequest\(kind,who,comment,strategy\)/, 'HOST must request Qwen even when local TTS starts immediately');
assert.match(html, /wwApplyHostAIReply\(hostJobId,''\)/, 'failed Groq requests must release the local HOST fallback');
assert.match(html, /function wwApplyHostAIReply\(jobId,aiText\)/, 'late AI response must update only an existing pending HOST job');
const replyStart = html.indexOf('function wwApplyHostAIReply(');
const replyEnd = html.indexOf('\nfunction wwFunny', replyStart);
assert.ok(replyStart >= 0 && replyEnd > replyStart, 'pending HOST reply helper must be extractable for behavior testing');
const replyContext = {wwSpeechQueue:[{jobId:'host-1',profile:'host',text:'local fallback',awaitingAI:true}],wwPlayNextSpeech(){this.playCalls=(this.playCalls||0)+1;}};
vm.createContext(replyContext);
new vm.Script(html.slice(replyStart, replyEnd) + '\nthis.applyHostAIReply=wwApplyHostAIReply;').runInContext(replyContext);
assert.equal(replyContext.applyHostAIReply('host-1','Respons Qwen'), true, 'Qwen should replace a HOST line still waiting in the shared queue');
assert.equal(replyContext.wwSpeechQueue[0].text, 'Respons Qwen', 'pending HOST line should contain the AI response');
assert.equal(replyContext.applyHostAIReply('host-1','   '), true, 'empty AI response must release the local fallback');
assert.equal(replyContext.wwSpeechQueue[0].text, 'Respons Qwen', 'empty response must preserve the existing text');
assert.equal(replyContext.wwSpeechQueue[0].awaitingAI, false, 'empty response must release the HOST queue slot');
assert.equal(replyContext.wwSpeechQueue[0].awaitingAI, false, 'both successful and fallback responses must release the queue wait');
assert.equal(replyContext.applyHostAIReply('host-2','Late response'), false, 'late AI response must not create or replay a second utterance');
assert.equal(replyContext.wwSpeechQueue.length, 1, 'AI refinement must never enqueue a duplicate HOST utterance');

function makeQueueHarness() {
 const calls=[],audioInstances=[];let nextTimer=1;const timers=new Map();
 class FakeAudio {constructor(){this.src='';this.onended=null;this.onerror=null;this.currentTime=0;this.volume=1;audioInstances.push(this);}play(){calls.push('human:'+this.src);return Promise.resolve();}pause(){}}
 const context={wwSfxBusy:false,wwSpeechBusy:false,wwSpeechQueue:[],wwSfxQueue:['levelComplete'],wwAudioEnabled:true,
  wwPlaySfxNow(kind){calls.push('synth:'+kind);return .1;},Audio:FakeAudio,
  setTimeout(fn,ms){const id=nextTimer++;timers.set(id,{fn,ms});return id;},clearTimeout(id){timers.delete(id);},
  wwPlayNextSpeech(){calls.push('speech-check');if(context.wwSfxBusy||context.wwSpeechBusy)return;if(context.wwSpeechQueue.length){context.wwSpeechQueue.shift();context.wwSpeechBusy=true;calls.push('host-start');}}
 };
 vm.createContext(context);new vm.Script(queueSource+'\nthis.playNextSfx=wwPlayNextSfx;').runInContext(context);
 return {context,calls,audioInstances,timers};
}
const hostCase=makeQueueHarness();
hostCase.context.playNextSfx();
assert.equal(hostCase.context.wwSfxBusy,true,'human SFX should occupy the shared SFX slot');
hostCase.context.wwSpeechQueue.push({profile:'host',text:'HOST LIVE'});
hostCase.context.wwPlayNextSpeech();
assert.equal(hostCase.context.wwSpeechBusy,false,'HOST LIVE must wait while human SFX is playing');
assert.ok(hostCase.audioInstances[0].src.endsWith('/transisi_level.mp3'),'transition clip must play first');
hostCase.audioInstances[0].onended();
assert.equal(hostCase.audioInstances.length,1,'both clips reuse the same audio player');
assert.ok(hostCase.audioInstances[0].src.endsWith('/efek_suara_kemenangan.mp3'),'victory clip must play second');
assert.equal(hostCase.context.wwSfxBusy,true,'shared SFX slot stays occupied between clips');
hostCase.audioInstances[0].onended();
assert.equal(hostCase.context.wwSfxBusy,false,'shared SFX slot is released after both clips');
assert.ok(hostCase.calls.includes('host-start'),'HOST LIVE starts immediately after the full two-clip sequence');
assert.equal(hostCase.calls.filter(x=>x.startsWith('synth:')).length,0,'successful MP3 playback must not add a synthesized tail');
console.log('PASS: inline JavaScript syntax, MP3 references/headers, preserved priority/cooldowns/watchdog, and offline audio-queue handoff simulation.');

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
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
assert.ok(refs.length >= 3, 'expected level-completion human MP3 references');
assert.match(queueSource, /levelComplete:\s*\[/, 'human crowd clips must be reserved for level completion');
assert.doesNotMatch(queueSource, /(?:correct|wrong|gift|bonus):\s*\[/, 'answer, gift, and bonus events must not use human crowd clips');
for (const ref of refs) {
  const file = path.join(root, ref.replace(/^\.\//, ''));
  assert.ok(fs.existsSync(file), 'missing referenced audio file: ' + ref);
  const bytes = fs.readFileSync(file);
  assert.ok(bytes.length > 1024, 'audio file unexpectedly small: ' + ref);
  assert.equal(bytes.subarray(0, 3).toString('ascii'), 'ID3', 'expected MP3 ID3 header: ' + ref);
}

assert.match(html, /kind==='correct'\|\|kind==='wrong'/, 'correct and wrong answers must use the short bell cue');
assert.match(html, /frequency=kind==='correct'\?880:440/, 'correct/wrong bell pitches must be distinct');
assert.match(html, /\[\[1,\.16\],\[2\.01,\.052\],\[3\.02,\.018\]\]/, 'answer bell harmonics must be loud enough for mobile speakers');
assert.match(html, /duration=kind==='correct'\?\.28:\.30/, 'answer bell must have a clearly audible short decay');
assert.match(html, /now-wwHostSpeechLast<4500/, 'HOST LIVE cooldown must remain 4.5 seconds');
assert.match(html, /now-wwSpeechLast<1800/, 'funny voice cooldown must remain 1.8 seconds');
assert.match(html, /},25000\)/, 'TTS watchdog must remain 25 seconds');
assert.match(html, /p==='test'\?4:p==='host'\?3:p==='hype'\?2:1/, 'speech priority order must remain unchanged');

function makeQueueHarness(withHost) {
  const calls = [];
  const audioInstances = [];
  let nextTimer = 1;
  const timers = new Map();
  class FakeAudio {
    constructor() { this.src = ''; this.onended = null; this.onerror = null; this.currentTime = 0; this.volume = 1; audioInstances.push(this); }
    play() { calls.push('human:' + this.src); return Promise.resolve(); }
    pause() {}
  }
  let context;
  context = {
    wwSfxBusy: false, wwSpeechBusy: false,
    wwSpeechQueue: [],
    wwSfxQueue: ['levelComplete'], wwAudioEnabled: true,
    wwPlaySfxNow(kind) { calls.push('synth:' + kind); return 0.1; },
    Audio: FakeAudio,
    setTimeout(fn, ms) { const id = nextTimer++; timers.set(id, { fn, ms }); return id; },
    clearTimeout(id) { timers.delete(id); },
    wwPlayNextSpeech() {
      calls.push('speech-check');
      if (context.wwSfxBusy || context.wwSpeechBusy) return;
      if (context.wwSpeechQueue.length) {
        context.wwSpeechQueue.shift();
        context.wwSpeechBusy = true;
        calls.push('host-start');
      }
    }
  };
  vm.createContext(context);
  new vm.Script(queueSource + '\nthis.playNextSfx = wwPlayNextSfx;').runInContext(context);
  function runTimer(ms) {
    const entry = [...timers.entries()].find(([, timer]) => timer.ms === ms);
    assert.ok(entry, 'expected timer with delay ' + ms);
    timers.delete(entry[0]);
    entry[1].fn();
  }
  return { context, calls, audioInstances, runTimer };
}

const hostCase = makeQueueHarness(true);
hostCase.context.playNextSfx();
assert.equal(hostCase.context.wwSfxBusy, true, 'human SFX should occupy the shared SFX slot');
hostCase.context.wwSpeechQueue.push({ profile: 'host', text: 'HOST LIVE' });
hostCase.context.wwPlayNextSpeech();
assert.equal(hostCase.context.wwSpeechBusy, false, 'HOST LIVE must wait while human SFX is playing');
hostCase.audioInstances[0].onended();
hostCase.runTimer(100);
assert.ok(hostCase.calls.includes('host-start'), 'HOST LIVE should start immediately after the human clip and synth tail');
hostCase.runTimer(0);
assert.equal(hostCase.audioInstances.length, 1, 'queued next SFX must not start over HOST LIVE');
assert.equal(hostCase.context.wwSfxQueue.length, 0, 'level-completion SFX queue should be empty after the single human clip');

const idleCase = makeQueueHarness(false);
idleCase.context.playNextSfx();
assert.equal(idleCase.audioInstances.length, 1, 'level-completion human SFX should start when the speech queue is idle');
assert.equal(idleCase.context.wwSfxBusy, true, 'level-completion SFX playback should hold the shared audio slot');

console.log('PASS: inline JavaScript syntax, MP3 references/headers, preserved priority/cooldowns/watchdog, and offline audio-queue handoff simulation.');

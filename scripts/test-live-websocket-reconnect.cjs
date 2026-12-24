const fs = require('node:fs');
const assert = require('node:assert/strict');

const html = fs.readFileSync('index.html', 'utf8');
assert.match(html, /const LIVE_RECONNECT_MAX_DELAY=30000/, 'reconnect delay must be bounded');
assert.match(html, /token Bridge dari pengaturan server Enzonic/, 'bridge instructions must match the Enzonic deployment');
assert.doesNotMatch(html, /token dari Render|onrender\.com/, 'stale Render setup instructions must be removed');
assert.match(html, /Math\.pow\(2,Math\.min\(liveReconnectAttempts,5\)\)/, 'reconnect must use capped exponential backoff');
assert.match(html, /liveOpenSocket\(false\)/, 'reconnect must reopen only the WebSocket client');
assert.match(html, /if\(connectBridge\)[\s\S]*fetch\(context\.base\+'\/connect'/, 'TikTok bridge connect request must run only for the initial connection');
assert.match(html, /message\?\.type==='pong'[\s\S]*liveLastPong=Date\.now\(\)/, 'pong must refresh the heartbeat timestamp');
assert.match(html, /Date\.now\(\)-liveLastPong>55000/, 'stale heartbeat must close a dead socket');
assert.match(html, /liveManualDisconnect=true[\s\S]*liveConnectionContext=null[\s\S]*clearTimeout\(liveReconnectTimer\)/, 'manual disconnect must cancel reconnect and clear credentials from memory');
assert.match(html, /if\(liveBridgeConnected&&!liveManualDisconnect\)liveScheduleReconnect\(\)/, 'only established, non-manual sessions may reconnect');
console.log('LIVE WebSocket reconnect guardrails: PASS');
